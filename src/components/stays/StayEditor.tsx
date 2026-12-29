"use client";

import { reportPhotoError, useListingFunnel } from "@/lib/listingFunnel";
import { NumberInput } from "@/components/ui/number-input";
import { stageUpload } from "@/lib/deferredUpload";
import { IMAGE_ACCEPT, imagesOnly } from "@/lib/media/imageOnly";
import React, { createContext, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TimePicker } from "@/components/common/TimePicker";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bath, BedDouble, Copy, ExternalLink, HeartHandshake, ImagePlus, IndianRupee, PhoneCall, Link2, Loader2, Plus, ShieldCheck, Snowflake, Sparkles, Star, Trash2, Wind, X } from "lucide-react";
import { toast } from "sonner";
import { PropertyListingCitySelector } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { COUNTRY_LIST, getCountry } from "@/config/countries";
import { useGetPresignedUploadUrlMutation } from "@/features/propertyListing/api";
import { stayErrorMessage, useSaveStay } from "@/features/stays/api";
import { BED_TYPES, BOOKING_PLATFORMS, DHARAMSHALA_COUNTRIES, FACILITIES, LOCAL_FACILITIES, ROOM_FEATURES, STAY_TYPES, bookingUrlError, stayPath } from "@/features/stays/options";
import type { Stay, StayInput, StayRoom } from "@/features/stays/types";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { gateImageForUpload } from "@/lib/utils/imageCompression";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { isCreditGateError, needsAccountToPost, requestListingSignup } from "@/lib/quickSignup";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { accountMobile } from "@/lib/auth/storedUser";
import { listingPosted, signUpToPost, useWaitingListing } from "@/lib/waitingListing";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";
import { missingRing } from "@/components/propertyListing/showMissing";
import { cn } from "@/components/ui/utils";

const emptyRoom = (): StayRoom => ({
  name: "",
  bedType: "DOUBLE",
  maxAdults: 2,
  maxChildren: 0,
  roomCount: 1,
  pricePerNight: null,
  weekendPrice: null,
  monthlyPrice: null,
  isFree: false,
  donationBased: false,
  ac: false,
  attachedBath: true,
  features: [],
  photos: [],
  bookUrl: null,
  isAvailable: true,
});

const fromStay = (s?: Stay | null): StayInput => ({
  type: s?.type ?? "HOTEL",
  name: s?.name ?? "",
  tagline: s?.tagline ?? "",
  description: s?.description ?? "",
  starRating: s?.starRating ?? null,
  countryCode: s?.countryCode ?? "IN",
  stateName: s?.stateName ?? "",
  cityName: s?.cityName ?? "",
  locality: s?.locality ?? "",
  address: s?.address ?? "",
  pincode: s?.pincode ?? "",
  latitude: s?.latitude ?? null,
  longitude: s?.longitude ?? null,
  checkInTime: s?.checkInTime ?? "12:00",
  checkOutTime: s?.checkOutTime ?? "11:00",
  coupleFriendly: s?.coupleFriendly ?? false,
  familyOnly: s?.familyOnly ?? false,
  idRequired: s?.idRequired ?? true,
  petsAllowed: s?.petsAllowed ?? false,
  alcoholAllowed: s?.alcoholAllowed ?? false,
  curfewTime: s?.curfewTime ?? "",
  houseRules: s?.houseRules ?? "",
  facilities: s?.facilities ?? [],
  coverImage: s?.coverImage ?? null,
  photos: s?.photos ?? [],
  phone: s?.phone ?? "",
  whatsapp: s?.whatsapp ?? "",
  email: s?.email ?? "",
  bookingLinks: (s?.bookingLinks as StayInput["bookingLinks"])?.length ? (s!.bookingLinks as StayInput["bookingLinks"]) : [{ platform: "WEBSITE", url: "" }],
  rooms: s?.rooms?.length
    ? s.rooms.map((r) => ({ ...r, priceOnRequest: !r.isFree && !r.donationBased && r.pricePerNight == null }))
    : [{ ...emptyRoom(), name: "Standard Room" }],
});

/** Strip empty strings to null and drop client-only fields before sending. */
function toPayload(v: StayInput, publish?: boolean): Partial<StayInput> {
  const blank = (x?: string | null) => (x && x.trim() ? x.trim() : null);
  return {
    ...v,
    tagline: blank(v.tagline),
    description: blank(v.description),
    stateName: blank(v.stateName),
    locality: blank(v.locality),
    address: blank(v.address),
    pincode: blank(v.pincode),
    checkInTime: blank(v.checkInTime),
    checkOutTime: blank(v.checkOutTime),
    curfewTime: blank(v.curfewTime),
    houseRules: blank(v.houseRules),
    phone: blank(v.phone),
    whatsapp: blank(v.whatsapp),
    email: blank(v.email) ?? "",
    bookingLinks: v.bookingLinks.filter((l) => l.url.trim()),
    rooms: v.rooms.map(({ priceOnRequest: _por, ...r }) => ({ ...r, bookUrl: blank(r.bookUrl), bedType: blank(r.bedType) })),
    ...(publish !== undefined ? { publish } : {}),
  };
}

const input =
  "h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition text-ellipsis placeholder:font-normal placeholder:text-slate-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const label = "text-sm font-bold text-slate-700 dark:text-slate-300";

/** Red * after a required field's name (same as the property listing form). */
const Req = () => (
  <span className="ml-0.5 text-rose-500" aria-label="required">
    *
  </span>
);

/** After Publish is pressed with gaps: the ids of the fields still missing (red outline + note until fixed). */
const MissingCtx = createContext<Record<string, string>>({});

/** Wraps one field: red outline and its message while it is missing, after a Publish attempt. */
function Missing({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const msg = useContext(MissingCtx)[id];
  return (
    <div id={`stay-field-${id}`} className={cn("rounded-xl", msg && missingRing, className)}>
      {children}
      {msg && (
        <p className="mt-1.5 flex items-center gap-1 px-1 text-sm font-semibold text-rose-600 dark:text-rose-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {msg}
        </p>
      )}
    </div>
  );
}

function Card({ n, title, hint, children, highlight, badge }: { n: number; title: string; hint?: string; children: React.ReactNode; highlight?: boolean; badge?: React.ReactNode }) {
  return (
    <section className={highlight ? "rounded-3xl border-2 border-rose-200 bg-linear-to-br from-rose-50 via-white to-amber-50 p-4 shadow-md shadow-rose-100 sm:p-5 dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 dark:shadow-none" : "rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"}>
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black text-white ${highlight ? "bg-rose-600" : "bg-slate-900 dark:bg-white dark:text-slate-900"}`}>{n}</span>
        <div className="min-w-0 flex-1">
          {badge}
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
        on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

function usePhotoUpload() {
  const [getUrl] = useGetPresignedUploadUrlMutation();
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | null, sub: string): Promise<string[]> => {
    if (!files?.length) return [];
    setBusy(true);
    const out: string[] = [];
    try {
      for (const file of imagesOnly(files).slice(0, 8)) {
        if (!file.type.startsWith("image/")) continue;
        // Kept in the browser and uploaded when the stay is saved (lib/deferredUpload).
        out.push(
          stageUpload(file, async () => {
            const up = await gateImageForUpload(file);
            const p = await getUrl({ fileName: up.name, contentType: up.type, category: "stays", subFolder: sub }).unwrap();
            const r = await fetch(p.uploadUrl, { method: "PUT", headers: { "Content-Type": up.type }, body: up });
            if (!r.ok) throw new Error("Upload failed");
            return p.publicUrl;
          }, { fileName: file.name, contentType: file.type, category: "stays", subFolder: sub, shrink: true }),
        );
      }
      if (!out.length) toast.error("Couldn't upload photos. Try JPG or PNG.");
    } catch {
      reportPhotoError("Photo upload failed. Check your connection and try again.");
      toast.error("Photo upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
    return out;
  };
  return { upload, busy };
}

function PhotoStrip({ photos, onChange, sub, max = 12 }: { photos: string[]; onChange: (p: string[]) => void; sub: string; max?: number }) {
  const { upload, busy } = usePhotoUpload();
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((p, i) => (
        <div key={p} className="group relative h-24 w-28 overflow-hidden rounded-xl bg-slate-100 shadow-xs sm:h-28 sm:w-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p} alt="" className="h-full w-full object-cover" />
          {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[11px] font-bold text-white">Cover</span>}
          <button
            type="button"
            onClick={() => onChange(photos.filter((x) => x !== p))}
            aria-label="Remove photo"
            className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {photos.length < max && (
        <label className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-rose-300 bg-rose-50/60 text-sm font-bold text-rose-600 transition hover:border-rose-500 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950/20 ${photos.length ? "h-24 w-28 sm:h-28 sm:w-36" : "h-36 w-full"}`}>
          {busy ? <Loader2 className="h-7 w-7 animate-spin" /> : <ImagePlus className="h-7 w-7" />}
          {busy ? "Uploading" : "Add photos"}
          {!photos.length && !busy && <span className="text-xs font-medium text-slate-500">JPG or PNG, up to {max} photos</span>}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            className="hidden"
            disabled={busy}
            onChange={async (e) => {
              const urls = await upload(e.target.files, sub);
              if (urls.length) onChange([...photos, ...urls].slice(0, max));
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

function RoomEditor({ room, index, cc, onChange, onRemove, onDuplicate }: { room: StayRoom; index: number; cc: string; onChange: (r: StayRoom) => void; onRemove: () => void; onDuplicate: () => void }) {
  const set = <K extends keyof StayRoom>(k: K, v: StayRoom[K]) => onChange({ ...room, [k]: v });
  const sym = getCountry(cc).currencySymbol;
  const num = (v: string) => (v === "" ? null : Math.max(0, Number(v)));
  const urlErr = room.bookUrl ? bookingUrlError("WEBSITE", room.bookUrl) : null;
  return (
    <div className="-mx-1 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:mx-0 sm:p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black uppercase tracking-wider text-slate-500">Room type {index + 1}</p>
        <div className="flex gap-1">
          <button type="button" onClick={onDuplicate} title="Duplicate room type" className="rounded-lg p-1.5 text-slate-500 hover:bg-white dark:hover:bg-slate-700">
            <Copy className="h-4 w-4" />
          </button>
          <button type="button" onClick={onRemove} title="Remove room type" className="rounded-lg p-1.5 text-rose-600 hover:bg-white dark:hover:bg-slate-700">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Missing id={`room-${index}-name`} className="sm:col-span-2">
          <label className={`${label} block`}>
            Room name<Req />
            <input className={`${input} mt-1`} value={room.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Deluxe AC Double" />
          </label>
        </Missing>
        <div className={label}>
          Bed
          <SearchableSelect
            className="mt-1"
            value={room.bedType ?? ""}
            onChange={(b) => b && set("bedType", b)}
            options={BED_TYPES.map((b) => ({ value: b.value, label: b.label }))}
            placeholder="Bed type"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className={label}>
            Adults
            <NumberInput min={1} max={20} emptyValue={1} className={`${input} mt-1`} value={room.maxAdults} onValueChange={(n) => n != null && set("maxAdults", n)} />
          </label>
          <label className={label}>
            Kids
            <NumberInput min={0} max={10} emptyValue={0} className={`${input} mt-1`} value={room.maxChildren} onValueChange={(n) => n != null && set("maxChildren", n)} />
          </label>
          <label className={label}>
            Rooms
            <NumberInput min={1} max={500} emptyValue={1} className={`${input} mt-1`} value={room.roomCount} onValueChange={(n) => n != null && set("roomCount", n)} />
          </label>
        </div>
        {/* Comfort & Climate */}
        <div className="space-y-1 sm:col-span-2">
          <p className={label}>Room climate & bathroom</p>
          <div className="flex flex-wrap gap-2 pt-0.5">
            <Toggle on={room.ac} onChange={(v) => set("ac", v)}>
              <Snowflake className="mr-1.5 inline h-3.5 w-3.5 text-sky-500" />
              {room.ac ? "AC Room" : "Non-AC (Fan / Cooler)"}
            </Toggle>
            <Toggle on={room.attachedBath} onChange={(v) => set("attachedBath", v)}>
              <Bath className="mr-1.5 inline h-3.5 w-3.5" />
              {room.attachedBath ? "Attached Bathroom" : "Shared / Common Bath"}
            </Toggle>
            <Toggle on={room.isAvailable} onChange={(v) => set("isAvailable", v)}>
              {room.isAvailable ? "✓ Active (Accepting Guests)" : "✕ Full / Inactive"}
            </Toggle>
          </div>
        </div>

        {/* Pricing Model Selection */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3 sm:col-span-2 dark:border-slate-750 dark:bg-slate-900/60">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">How do guests pay?</p>
          <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 lg:grid-cols-4 dark:bg-slate-800">
            {(
              [
                { key: "fixed", label: "Fixed rate", Icon: IndianRupee, on: !room.isFree && !room.donationBased && !room.priceOnRequest, tone: "text-rose-600", patch: { isFree: false, donationBased: false, priceOnRequest: false } },
                { key: "request", label: "On request", Icon: PhoneCall, on: room.priceOnRequest && !room.isFree && !room.donationBased, tone: "text-sky-600", patch: { isFree: false, donationBased: false, priceOnRequest: true } },
                { key: "donation", label: "Donation", Icon: HeartHandshake, on: room.donationBased && !room.isFree, tone: "text-amber-600", patch: { isFree: false, donationBased: true, priceOnRequest: false } },
                { key: "free", label: "Free stay", Icon: Sparkles, on: room.isFree, tone: "text-emerald-600", patch: { isFree: true, donationBased: false, priceOnRequest: false, pricePerNight: null } },
              ] as const
            ).map(({ key, label: text, Icon, on, tone, patch }) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={!!on}
                onClick={() => onChange({ ...room, ...patch })}
                className={`flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold transition ${
                  on ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200 dark:bg-slate-950 dark:text-white dark:ring-slate-700" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${on ? tone : ""}`} />
                <span className="truncate">{text}</span>
              </button>
            ))}
          </div>

          {/* Pricing input fields if not 100% free */}
          {!room.isFree && (
            <div className="mt-2 grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
              <Missing id={`room-${index}-price`} className="col-span-2 sm:col-span-1">
              <label className={`${label} block`}>
                {room.donationBased ? `Suggested donation (${sym})` : room.priceOnRequest ? `Starting from (${sym})` : <>Per night rate ({sym})<Req /></>}
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className={`${input} mt-1`}
                  value={room.pricePerNight ?? ""}
                  onChange={(e) => set("pricePerNight", num(e.target.value))}
                  placeholder={room.donationBased ? "Optional (e.g. 500)" : room.priceOnRequest ? "Optional (e.g. 800)" : "1200"}
                />
                {room.priceOnRequest && <span className="mt-1 block text-[13px] font-normal text-slate-500">Optional. Shows as &quot;From {sym}X&quot; and keeps you in price filters.</span>}
              </label>
              </Missing>
              <label className={label}>
                Weekend rate ({sym})
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className={`${input} mt-1`}
                  value={room.weekendPrice ?? ""}
                  onChange={(e) => set("weekendPrice", num(e.target.value))}
                  placeholder="Optional"
                />
              </label>
              <label className={label}>
                Monthly rate ({sym})
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className={`${input} mt-1`}
                  value={room.monthlyPrice ?? ""}
                  onChange={(e) => set("monthlyPrice", num(e.target.value))}
                  placeholder="Optional"
                />
              </label>
            </div>
          )}
        </div>
        <div className="sm:col-span-2">
          <p className={label}>Room features</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ROOM_FEATURES.map((f) => (
              <Toggle key={f} on={room.features.includes(f)} onChange={(v) => set("features", v ? [...room.features, f] : room.features.filter((x) => x !== f))}>
                {f}
              </Toggle>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <p className={label}>Room photos</p>
          <div className="mt-1.5">
            <PhotoStrip photos={room.photos} onChange={(p) => set("photos", p)} sub="rooms" max={8} />
          </div>
        </div>
        <label className={`${label} sm:col-span-2`}>
          Booking link for this room (optional)
          <input className={`${input} mt-1`} value={room.bookUrl ?? ""} onChange={(e) => set("bookUrl", e.target.value)} placeholder="https://…" />
          {urlErr && <span className="mt-1 block text-[13px] font-semibold text-rose-600">{urlErr}</span>}
        </label>
      </div>
    </div>
  );
}

const noopSubscribe = () => () => {};

export function StayEditor({
  stay,
  onSaved,
  prefill,
}: {
  stay?: Stay | null;
  /** City / locality page: where a new stay starts (owner can change it). */
  prefill?: ListingPlacePrefill;
  /** When set (staff-assisted mode), called after a save instead of navigating away. */
  onSaved?: (saved: Stay, published: boolean) => void;
}) {
  const router = useRouter();
  const save = useSaveStay();
  const [endRef, endInView] = useInView();
  // Single-page form: funnel tracks open / blockers / publish for new public listings only.
  const funnel = useListingFunnel("stay", { disabled: Boolean(stay) || Boolean(onSaved) });
  // New stays start in the portal country (header switcher); editing keeps the stay's own country.
  const [v, setV] = useState<StayInput>(() => ({
    ...fromStay(stay),
    ...(stay ? {} : { countryCode: typeof document !== "undefined" ? getSelectedCountry() : "IN" }),
    ...(!stay && prefill
      ? {
          countryCode: prefillCountryCode(prefill),
          stateName: prefill.state,
          cityName: prefill.city,
          locality: prefill.locality ?? "",
          pincode: prefill.pincode ?? "",
          latitude: prefill.lat ?? null,
          longitude: prefill.lng ?? null,
        }
      : {}),
  }));
  const set = <K extends keyof StayInput>(k: K, val: StayInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const country = getCountry(v.countryCode);
  // The server renders India's words; the visitor's country applies once the page is live in the browser.
  const live = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const dharamshala = !live || DHARAMSHALA_COUNTRIES.has(country.code);

  // Each problem names the field it belongs to, so a failed Publish can mark every one on the page.
  const issues = useMemo(() => {
    const p: Array<{ id: string; msg: string; note?: string }> = [];
    if (v.name.trim().length < 3) p.push({ id: "name", msg: "Add the property name", note: "Required (at least 3 letters)" });
    if (!v.cityName) p.push({ id: "city", msg: "Pick the city", note: "Required" });
    if (!v.rooms.length) p.push({ id: "rooms", msg: "Add at least one room type" });
    v.rooms.forEach((r, i) => {
      if (r.name.trim().length < 2) p.push({ id: `room-${i}-name`, msg: `Name room type ${i + 1}`, note: "Required" });
      if (!r.isFree && !r.donationBased && !r.priceOnRequest && r.pricePerNight == null)
        p.push({ id: `room-${i}-price`, msg: `Set a nightly price for "${r.name || `room ${i + 1}`}"`, note: "Required" });
      if (r.bookUrl && bookingUrlError("WEBSITE", r.bookUrl)) p.push({ id: `room-${i}-url`, msg: `Fix the booking link of "${r.name || `room ${i + 1}`}"` });
    });
    // Empty = the account's own number (logged out: the one given in the signup popup). Staff always type the owner's.
    if (!v.phone && !v.whatsapp && (onSaved || (getAuthToken() && !accountMobile()))) p.push({ id: "phone", msg: "Add a phone or WhatsApp number", note: "Required (or add WhatsApp)" });
    v.bookingLinks.forEach((l, i) => {
      const e = bookingUrlError(l.platform, l.url);
      if (e) p.push({ id: `link-${i}`, msg: e });
    });
    return p;
  }, [v]);
  const problems = useMemo(() => issues.map((x) => x.msg), [issues]);
  // Set by a Publish with gaps; from then on every missing field stays marked until it is fixed.
  const [tried, setTried] = useState(false);
  const missing = useMemo(
    () => (tried ? Object.fromEntries(issues.filter((x) => x.note || x.id === "rooms").map((x) => [x.id, x.note ?? x.msg])) : {}),
    [tried, issues],
  );

  const createdId = useRef<number | null>(null);
  const submit = async (publish: boolean) => {
    if (publish && issues.length) {
      setTried(true);
      toast.error(issues.length === 1 ? issues[0].msg : `${issues.length} things to fix before publishing: ${issues[0].msg}…`);
      requestAnimationFrame(() =>
        document.getElementById(`stay-field-${issues[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      return;
    }
    const isNew = !stay?.id && !createdId.current;
    if (!getAuthToken() || (publish && isNew && needsAccountToPost())) {
      // Sign up in the popup here, then publish (a draft keeps the plain sign-up wording).
      const prefillContact = { mobile: v.whatsapp || v.phone || undefined, email: v.email || undefined, country: country.code };
      const ok = publish
        ? await signUpToPost("stay", v, { fallbackHref: loginUrlForCurrentPage(), prefill: prefillContact })
        : await requestListingSignup("your listing", loginUrlForCurrentPage(), prefillContact);
      if (!ok) return;
    }
    const phone = v.phone || (v.whatsapp || onSaved ? "" : accountMobile());
    if (publish && !phone && !v.whatsapp) {
      setTried(true);
      toast.error("Add a phone or WhatsApp number");
      return;
    }
    try {
      const saved = await save.mutateAsync({ id: stay?.id ?? createdId.current ?? undefined, body: toPayload({ ...v, phone }, publish ? true : undefined) });
      // The editor can stay open after a save (admin-assisted "Save draft"): later saves must update this stay, not create another.
      if (!stay?.id && saved?.id) createdId.current = saved.id;
      toast.success(publish ? "Your stay is live 🎉" : "Draft saved");
      if (!stay) listingPosted();
      if (publish) funnel.published(saved?.id);
      else funnel.draftSaved();
      if (onSaved) onSaved(saved, publish);
      else router.push(publish ? stayPath(saved) : `/dashboard/stays`);
    } catch (e) {
      funnel.publishError(stayErrorMessage(e));
      if (isCreditGateError((e as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      toast.error(stayErrorMessage(e));
    }
  };

  // Signed up but left before entering the email code: the form comes back and is posted.
  useWaitingListing("stay", { enabled: !stay && !onSaved, values: v, restore: setV, post: () => void submit(true) });

  const typeInfo = STAY_TYPES.find((t) => t.value === v.type)!;

  return (
    <MissingCtx.Provider value={missing}>
    <div data-listing-form className="mx-auto max-w-3xl space-y-4 overflow-x-clip px-3 pb-40 pt-4 sm:px-4">
      <div className="rounded-3xl bg-gradient-to-br from-rose-600 to-amber-500 p-5 text-white">
        <p className="text-[13px] font-bold uppercase tracking-wider text-white/80">{stay ? "Edit stay" : "List a stay — free"}</p>
        <h1 className="mt-1 text-2xl font-black">{v.name || (dharamshala ? "Your hotel, guest house or dharamshala" : "Your hotel or guest house")}</h1>
        <p className="mt-1 text-sm text-white/90">Add room types with nightly prices. Guests call, WhatsApp or book on your own links.</p>
      </div>

      <Card n={1} title="What kind of stay is it?">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STAY_TYPES.filter((t) => t.value !== "DHARAMSHALA" || dharamshala || v.type === t.value).map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => set("type", t.value)}
              className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                v.type === t.value ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/20 dark:bg-emerald-950/40" : "border-slate-200 hover:border-emerald-300 dark:border-slate-700"
              }`}
            >
              <t.icon className={`h-5 w-5 ${v.type === t.value ? "text-emerald-600" : "text-slate-500"}`} />
              <span className="text-sm font-bold text-slate-900 dark:text-white">{t.label}</span>
              <span className="text-[13px] leading-tight text-slate-500">{t.blurb}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3">
          <Missing id="name">
            <label className={`${label} block`}>
              {typeInfo.label} name<Req />
              <input className={`${input} mt-1`} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder={v.type === "DHARAMSHALA" ? "e.g. Shri Ram Dharamshala" : dharamshala ? "e.g. Hotel Ganga View" : "e.g. Harbour View Hotel"} />
            </label>
          </Missing>
          <label className={label}>
            One-line highlight
            <input className={`${input} mt-1`} value={v.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} maxLength={140} placeholder={dharamshala ? "e.g. Near the ghat, river view" : "e.g. Near the beach, sea view"} />
          </label>
          {(v.type === "HOTEL" || v.type === "RESORT") && (
            <div>
              <p className={label}>Star rating</p>
              <div className="mt-1.5 flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} type="button" onClick={() => set("starRating", v.starRating === s ? null : s)} aria-label={`${s} star`}>
                    <Star className={`h-7 w-7 ${v.starRating && s <= v.starRating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className={label}>
            About the property
            <textarea rows={4} className={`${input} mt-1 h-auto py-2`} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="What guests love, nearby places, food, parking…" />
          </label>
        </div>
      </Card>

      <Card n={2} title="Where is it?" hint="Guests search by city and area.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className={label}>Country</p>
            <div className="mt-1">
              <SearchableSelect
                value={v.countryCode}
                onChange={(c) => c && setV((x) => ({ ...x, countryCode: c, cityName: "", locality: "", stateName: "" }))}
                options={COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` }))}
                placeholder="Country"
              />
            </div>
          </div>
          <Missing id="city">
            <p className={label}>City<Req /></p>
            <div className="mt-1">
              <PropertyListingCitySelector
                value={v.cityName}
                countryCode={v.countryCode}
                hasError={Boolean(missing.city)}
                onChange={(c) => setV((x) => ({ ...x, cityName: c.name, stateName: c.state ?? "", locality: "", latitude: c.lat ?? null, longitude: c.lng ?? null }))}
              />
            </div>
          </Missing>
          <div>
            <p className={label}>Area / locality</p>
            <div className="mt-1">
              <PropertyListingLocalitySelector
                forListing
                value={v.locality ?? ""}
                cityName={v.cityName}
                countryCode={v.countryCode}
                onChange={(l) => setV((x) => ({ ...x, locality: l.name, latitude: l.lat ?? x.latitude, longitude: l.lng ?? x.longitude, pincode: l.pincode ? String(l.pincode) : x.pincode }))}
              />
            </div>
          </div>
          <label className={`${label} sm:col-span-2`}>
            Full address (shown to guests)
            <input className={`${input} mt-1`} value={v.address ?? ""} onChange={(e) => set("address", e.target.value)} placeholder="Street, landmark" />
          </label>
        </div>
      </Card>

      <Card n={3} title="Rooms & nightly prices" hint="Add each room type once — set how many rooms of that type you have.">
        <Missing id="rooms" className="space-y-3">
          {v.rooms.map((r, i) => (
            <RoomEditor
              key={i}
              room={r}
              index={i}
              cc={v.countryCode}
              onChange={(nr) => set("rooms", v.rooms.map((x, j) => (j === i ? nr : x)))}
              onRemove={() => set("rooms", v.rooms.filter((_, j) => j !== i))}
              onDuplicate={() => set("rooms", [...v.rooms.slice(0, i + 1), { ...r, id: undefined, name: `${r.name} (copy)`, photos: [...r.photos] }, ...v.rooms.slice(i + 1)])}
            />
          ))}
          <button
            type="button"
            onClick={() => set("rooms", [...v.rooms, emptyRoom()])}
            className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 text-sm font-bold text-slate-600 hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
          >
            <Plus className="h-4 w-4" /> Add another room type
          </button>
        </Missing>
      </Card>

      <Card
        n={4}
        highlight
        title="Property photos"
        hint="Front, reception, lobby, dining, view. The first photo is the cover."
        badge={<span className="mb-1 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Most important · {v.photos.length}/20 added</span>}
      >
        <p className="mb-3 rounded-xl bg-amber-100/70 px-3 py-2 text-[13px] font-medium text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">Stays with 5+ clear photos get far more enquiries.</p>
        <PhotoStrip photos={v.photos} onChange={(p) => setV((x) => ({ ...x, photos: p, coverImage: p[0] ?? null }))} sub="property" max={20} />
      </Card>

      <Card n={5} title="Facilities & house rules">
        <div className="flex flex-wrap gap-1.5">
          {FACILITIES.filter((f) => dharamshala || !LOCAL_FACILITIES.has(f.value) || v.facilities.includes(f.value)).map((f) => (
            <Toggle key={f.value} on={v.facilities.includes(f.value)} onChange={(on) => set("facilities", on ? [...v.facilities, f.value] : v.facilities.filter((x) => x !== f.value))}>
              {f.label}
            </Toggle>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {/* div, not label: a label re-clicks the picker's button on every click inside it, so the picker never closed. */}
          <div className={label}>
            <span id="stay-checkin">Check-in</span>
            <TimePicker className="mt-1" aria-describedby="stay-checkin" value={v.checkInTime ?? ""} onChange={(t) => set("checkInTime", t)} />
          </div>
          <div className={label}>
            <span id="stay-checkout">Check-out</span>
            <TimePicker className="mt-1" aria-describedby="stay-checkout" value={v.checkOutTime ?? ""} onChange={(t) => set("checkOutTime", t)} />
          </div>
          <div className={`${label} col-span-2 sm:col-span-1`}>
            <span id="stay-curfew">Gate closes</span>
            <TimePicker className="mt-1" aria-describedby="stay-curfew" value={v.curfewTime ?? ""} onChange={(t) => set("curfewTime", t)} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Toggle on={v.idRequired} onChange={(x) => set("idRequired", x)}>
            ID required
          </Toggle>
          <Toggle on={v.coupleFriendly} onChange={(x) => set("coupleFriendly", x)}>
            Couple friendly
          </Toggle>
          <Toggle on={v.familyOnly} onChange={(x) => set("familyOnly", x)}>
            Families only
          </Toggle>
          <Toggle on={v.petsAllowed} onChange={(x) => set("petsAllowed", x)}>
            Pets allowed
          </Toggle>
          <Toggle on={v.alcoholAllowed} onChange={(x) => set("alcoholAllowed", x)}>
            Alcohol allowed
          </Toggle>
        </div>
        <label className={`${label} mt-3 block`}>
          Other rules
          <textarea rows={3} className={`${input} mt-1 h-auto py-2`} value={v.houseRules ?? ""} onChange={(e) => set("houseRules", e.target.value)} placeholder="e.g. Max 3 nights, veg only" />
        </label>
      </Card>

      <Card n={6} title="Contact & booking links" hint={`Guests reach you directly. ${onSaved ? "" : "Leave the phone empty to use your own number. "}Add your Booking.com, Agoda or website links so they can book there.`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Missing id="phone">
            <label className={`${label} block`}>
              Phone{onSaved ? <Req /> : null}
              <input type="tel" className={`${input} mt-1`} value={v.phone ?? ""} onChange={(e) => set("phone", e.target.value)} placeholder={`${country.phoneCode} ${country.phoneExample}`} />
            </label>
          </Missing>
          <label className={label}>
            WhatsApp
            <input type="tel" className={`${input} mt-1`} value={v.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="Same as phone" />
          </label>
        </div>
        <div className="mt-4 space-y-2">
          <p className={`${label} flex items-center gap-1`}>
            <Link2 className="h-3.5 w-3.5" /> Booking links
          </p>
          {v.bookingLinks.map((l, i) => {
            const err = bookingUrlError(l.platform, l.url);
            return (
              <div key={i} className="rounded-2xl border border-slate-200 p-2 dark:border-slate-700">
                <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex">
                  <SearchableSelect
                    className="min-w-0 sm:w-48 sm:shrink-0"
                    value={l.platform}
                    onChange={(pf) => pf && set("bookingLinks", v.bookingLinks.map((x, j) => (j === i ? { ...x, platform: pf } : x)))}
                    options={BOOKING_PLATFORMS.map((p) => ({ value: p.value, label: p.label }))}
                    placeholder="Platform"
                  />
                  <input
                    type="url"
                    inputMode="url"
                    className={`${input} col-span-2 row-start-2 sm:col-auto sm:row-auto`}
                    value={l.url}
                    onChange={(e) => set("bookingLinks", v.bookingLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                    placeholder="https://…"
                  />
                  <button type="button" onClick={() => set("bookingLinks", v.bookingLinks.filter((_, j) => j !== i))} aria-label="Remove link" className="col-start-2 row-start-1 flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 sm:order-last">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {err && <p className="mt-1 px-1 text-[13px] font-semibold text-rose-600">{err}</p>}
              </div>
            );
          })}
          {v.bookingLinks.length < 8 && (
            <button
              type="button"
              onClick={() => set("bookingLinks", [...v.bookingLinks, { platform: v.bookingLinks.length ? "BOOKING_COM" : "WEBSITE", url: "" }])}
              className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add booking link
            </button>
          )}
          <p className="text-[13px] text-slate-500">Links must be your own listing on that site. We check the website matches the platform you choose.</p>
        </div>
      </Card>

      {/* End of the form: the sticky bar steps aside while this is on screen. */}
      <StepEndCard
        innerRef={endRef}
        step={1}
        total={1}
        isLast
        title={stay?.status === "PUBLISHED" ? "Done editing?" : "All set? Publish your stay"}
        hint={problems.length ? `To publish: ${problems[0]}` : "Ready to publish ✓"}
        secondary={{ label: "Save draft", onClick: () => submit(false), disabled: save.isPending }}
        primary={{ label: stay?.status === "PUBLISHED" ? "Save changes" : "Publish", onClick: () => submit(true), busy: save.isPending }}
      />

      {/* Sticky actions */}
      <div className={`${endInView ? "pointer-events-none translate-y-full " : ""}transition-transform duration-200 fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95`}>
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <p className="hidden min-w-0 flex-1 truncate text-xs text-slate-500 sm:block">
            {problems.length ? `To publish: ${problems[0]}` : "Ready to publish ✓"}
          </p>
          {stay?.slug && (
            <Link href={stayPath(stay)} target="_blank" className="inline-flex h-11 items-center gap-1 rounded-2xl px-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
              <ExternalLink className="h-4 w-4" /> Preview
            </Link>
          )}
          <button type="button" disabled={save.isPending} onClick={() => submit(false)} className="h-11 flex-1 rounded-2xl border border-slate-300 px-4 text-sm font-bold text-slate-800 sm:flex-none dark:border-slate-700 dark:text-white">
            Save draft
          </button>
          <button type="button" disabled={save.isPending} onClick={() => submit(true)} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-rose-600 px-5 text-sm font-bold text-white disabled:opacity-60 sm:flex-none">
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <BedDouble className="h-4 w-4" />}
            {stay?.status === "PUBLISHED" ? "Save changes" : "Publish"}
          </button>
        </div>
      </div>
    </div>
    </MissingCtx.Provider>
  );
}
