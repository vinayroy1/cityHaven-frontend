"use client";

import { useState } from "react";
import { PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { getCountry } from "@/config/countries";
import { trackContactTap } from "@/lib/contactTracking";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";

/**
 * Sales numbers come from many sources: "9876543210", "+91 98765 43210", "+9779801234567", and some
 * imported with a "+" but no country code ("+9799499575" for a Nepal desk). Show each with the
 * project's country code once; a number that already carries another country's code is kept as is.
 */
export function salesPhone(raw: string, countryCode?: string | null): { display: string; tel: string } {
  const c = getCountry(countryCode);
  const code = c.phoneCode.replace("+", "");
  let d = raw.replace(/[^\d+]/g, "").replace(/^00/, "+");
  const hadPlus = d.startsWith("+");
  d = d.replace(/\+/g, "");
  if (d.startsWith(code) && d.length > c.phoneDigits) d = d.slice(code.length);
  else if (hadPlus && d.length > c.phoneDigits + 1) return { display: `+${d}`, tel: `+${d}` };
  d = d.replace(/^0+/, "");
  return { display: `${c.phoneCode} ${d}`, tel: `${c.phoneCode}${d}` };
}

/** wa.me link to a sales number, with a short opening message naming the project. */
export function salesWhatsAppHref(raw: string, countryCode?: string | null, projectName?: string) {
  const digits = salesPhone(raw, countryCode).tel.replace(/\D/g, "");
  const msg = `Hi, I found ${projectName ? `${projectName} ` : "your project "}on Awasio and would like price details and availability.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/** Every sales desk number of a project: the primary as a big card, the rest as compact rows (Copy + Call). */
export function SalesPhoneList({
  phones,
  countryCode,
  projectId,
  projectName,
}: {
  phones: string[];
  countryCode?: string | null;
  projectId?: number | string;
  projectName?: string;
}) {
  const [copied, setCopied] = useState<number | null>(null);
  if (!phones.length) return null;

  const copy = (display: string, i: number) => {
    void navigator.clipboard.writeText(display);
    setCopied(i);
    toast.success("Phone number copied!");
    setTimeout(() => setCopied((c) => (c === i ? null : c)), 2000);
  };
  const copyBtn = (display: string, i: number) => (
    <button
      type="button"
      onClick={() => copy(display, i)}
      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200"
    >
      {copied === i ? "Copied!" : "Copy"}
    </button>
  );

  const primary = salesPhone(phones[0], countryCode);
  const others = phones.slice(1);

  return (
    <div className="mt-4 space-y-2.5">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Official Sales Desk Phone</span>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-lg font-black text-slate-950 dark:text-white">{primary.display}</span>
          {copyBtn(primary.display, 0)}
        </div>
        <a
          href={`tel:${primary.tel}`}
          onClick={() => trackContactTap("PROJECT", projectId, "CALL_CLICK")}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 active:scale-95 dark:shadow-none"
        >
          <PhoneCall className="h-4 w-4" />
          <span>Call Sales Desk Now</span>
        </a>
        <a
          href={salesWhatsAppHref(phones[0], countryCode, projectName)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackContactTap("PROJECT", projectId, "WHATSAPP_CLICK")}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#1fb75c] to-[#13924a] py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-200 transition hover:from-[#1aa653] hover:to-[#0f7f3f] active:scale-95 dark:shadow-none"
        >
          <WhatsAppIcon className="h-4 w-4" />
          <span>Chat on WhatsApp</span>
        </a>
      </div>

      {others.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1 dark:border-slate-800 dark:bg-slate-800/60">
          <p className="px-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            More sales numbers ({others.length})
          </p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {others.map((phone, j) => {
              const i = j + 1;
              const { display, tel } = salesPhone(phone, countryCode);
              return (
                <li key={`${phone}-${i}`} className="flex items-center gap-2 px-1 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 dark:text-white">{display}</span>
                  {copyBtn(display, i)}
                  <a
                    href={`tel:${tel}`}
                    onClick={() => trackContactTap("PROJECT", projectId, "CALL_CLICK")}
                    aria-label={`Call ${display}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 active:scale-95 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"
                  >
                    <PhoneCall className="h-4 w-4" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
