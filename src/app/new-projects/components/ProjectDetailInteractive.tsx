"use client";
import { usePhoneExample } from "@/lib/country/useCountry";
import { CARD_ACTION, CARD_CONTACT_BUTTON, CARD_CONTACT_LABEL, CARD_WHATSAPP_LABEL } from "@/components/common/cardContactStyle";
import { useEnquiryActionsEnabled } from "@/lib/featureFlags";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { allSalesPhones, projectHasContact, useProjectCallback, useProjectContact, type ProjectContact } from "@/features/projects/useProjectContact";
import { useAutoRevealOnReturn } from "@/lib/signupRedirect";
import { SalesPhoneList, salesWhatsAppHref } from "./SalesPhoneList";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { openContactLink } from "@/lib/hooks/useGatedContact";
import { trackContactTap } from "@/lib/contactTracking";

import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Calendar, Check, CheckCircle2, Copy, Download, Eye, FileCheck2, Heart, HelpCircle, IndianRupee, Layers, Mail, MapPin, MessageSquare, Navigation, PhoneCall, Share2, ShieldCheck, Sparkles, X, Phone } from "lucide-react";
import { toast } from "sonner";
import { CDN_ASSETS, cdnImageUrl } from "@/config/cdn";
import type { ProjectConfiguration, ProjectListing } from "@/types/project.types";
import { isPlotType, plotAreaText, projectKind } from "@/lib/projects/plots";
import { useCreateProjectInquiryMutation } from "@/features/projects/api";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { homeType, indoorAreaLabel, projectHasRera } from "../lib/projectWords";
import ClaimProjectCard from "./ClaimProjectCard";
import { GalleryStrip } from "@/components/common/GalleryStrip";

function formatPrice(value?: number, countryCode?: string | null) {
  if (!value) return "Price on request";
  return formatMoneyShort(value, countryCode || "IN");
}

const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};


export function ProjectDetailInteractive({ project }: { project: ProjectListing }) {
  // Enquiry form: most projects have no builder on Awasio to answer yet, so it follows the
  // ENQUIRY_ACTIONS_ENABLED platform flag (off by default); visitors call the sales desk instead.
  const phoneExample = usePhoneExample();
  const PROJECT_ENQUIRY_ENABLED = useEnquiryActionsEnabled();
  const [createInquiry, { isLoading: isSubmittingInquiry }] = useCreateProjectInquiryMutation();
  const [selectedBhkTab, setSelectedBhkTab] = useState<string>("ALL");
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [selectedConfigForInquiry, setSelectedConfigForInquiry] = useState<ProjectConfiguration | null>(null);

  // Inquiry Form State
  const [inquiryName, setInquiryName] = useState("");
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [inquiryEmail, setInquiryEmail] = useState("");
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  // Sales contact comes from the login-gated reveal endpoint, not the public project payload.
  const { reveal: revealContact, loading: contactLoading } = useProjectContact();
  const [revealed, setRevealed] = useState<ProjectContact | null>(null);
  const { request: requestCallback, loading: callbackLoading } = useProjectCallback();
  const [callbackDone, setCallbackDone] = useState(false);
  const showContact = async () => {
    const contact = revealed ?? (await revealContact(project));
    if (!contact) return;
    setRevealed(contact);
    setContactModalOpen(true);
  };
  const openWhatsApp = async () => {
    const contact = revealed ?? (await revealContact(project));
    if (!contact) return;
    setRevealed(contact);
    const n = allSalesPhones({ salesPhone: contact.salesPhone || "", salesPhones: contact.salesPhones || [] })[0];
    if (!n) return;
    trackContactTap("PROJECT", project.id, "WHATSAPP_CLICK");
    openContactLink(salesWhatsAppHref(n, project.countryCode, project.name), true);
  };
  // Back from signup / login: open the sales contact without another tap.
  useAutoRevealOnReturn(showContact, { enabled: projectHasContact(project) });
  const shown = { salesPhone: revealed?.salesPhone || "", salesPhones: revealed?.salesPhones || [], salesEmail: revealed?.salesEmail || "" };

  useEffect(() => {
    if (!inquiryModalOpen) return;
    const user = getStoredUserContact();
    if (user) {
      setInquiryName((current) => current || user.name);
      setInquiryPhone((current) => current || user.mobileNumber);
      setInquiryEmail((current) => current || user.email);
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [inquiryModalOpen]);

  const cityName = typeof project.city === "string" ? project.city : (project.cityName || (project.city as any)?.name || "");
  const plotsOnly = projectKind(project.configurations) === "PLOTS";
  const availableBhkTypes = Array.from(new Set((project.configurations || []).map((c) => c.bhkType)));

  const filteredConfigs = selectedBhkTab === "ALL"
    ? (project.configurations || [])
    : (project.configurations || []).filter((c) => c.bhkType === selectedBhkTab);

  function handleShare() {
    if (navigator.share) {
      navigator.share({
        title: `${project.name} by ${project.developerName}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Project link copied to clipboard!");
    }
  }

  function handleOpenInquiry(cfg?: ProjectConfiguration) {
    setSelectedConfigForInquiry(cfg || null);
    setInquiryMessage(cfg ? `Inquiring about ${homeType(cfg.bhkType, project.countryCode)}${cfg.carpetArea ? ` (${cfg.carpetArea} sq.ft)` : ""} in ${project.name}` : `Inquiring about ${project.name}`);
    setInquiryModalOpen(true);
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inquiryName.trim() || !inquiryPhone.trim()) {
      toast.error("Please enter your name and phone number");
      return;
    }
    try {
      await createInquiry({
        projectId: String(project.id),
        data: {
          name: inquiryName.trim(),
          phone: inquiryPhone.trim(),
          email: inquiryEmail.trim() || undefined,
          message: inquiryMessage.trim() || undefined,
          configurationId: selectedConfigForInquiry ? String(selectedConfigForInquiry.id) : undefined,
          source: "DETAIL_PAGE",
        },
      }).unwrap();
      setInquirySubmitted(true);
      toast.success("Inquiry sent to builder sales desk!");
    } catch {
      // Shared API handling displays the server error.
    }
  }

  return (
    <div className="space-y-8">
      {/* Hero: shared photo gallery, then name + details beside a price card */}
      <div className="space-y-6">
        <GalleryStrip
          images={(project.images?.length ? project.images : [CDN_ASSETS.placeholderWebp]).map((src) => sizedImageUrl(normalizeR2Url(src), 1080))}
          title={`${project.name} photos`}
          alt={project.name}
        />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap gap-2">
              {project.reraId && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>{projectHasRera(project.countryCode) ? "RERA Verified:" : "Registration no."} {project.reraId}</span>
                </span>
              )}
              <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white dark:bg-slate-700">
                {plotsOnly && project.status === "READY_TO_MOVE" ? "READY FOR POSSESSION" : plotsOnly && project.status === "UNDER_CONSTRUCTION" ? "UNDER DEVELOPMENT" : project.status?.replace(/_/g, " ") || "NEW LAUNCH"}
              </span>
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              By {project.developerName}
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl lg:text-5xl">
              {project.name}
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
              <span>{project.siteAddress || [project.locality, cityName].filter(Boolean).join(", ")}</span>
            </div>
          </div>

          {/* Price card */}
          <div className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none sm:p-6">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share"
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Price Range
              </span>
              <div className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white">
                {(() => {
                  const lo = formatPrice(project.priceMin, project.countryCode);
                  const hi = formatPrice(project.priceMax, project.countryCode);
                  return lo === hi ? lo : `${lo} – ${hi}`;
                })()}
              </div>
              {project.pricePerSqFt && (
                <span className="text-xs font-semibold text-slate-500">
                  Avg. {formatMoney(project.pricePerSqFt, project.countryCode || "IN")} / sq.ft
                </span>
              )}
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">

              {projectHasContact(project) && (
                <div className={`${CARD_ACTION.row} sm:col-span-2 lg:col-span-1`}>
                  <button type="button" disabled={contactLoading} onClick={showContact} className={CARD_ACTION.call}>
                    <Phone className={CARD_ACTION.icon} /> {CARD_CONTACT_LABEL}
                  </button>
                  <button type="button" disabled={contactLoading} onClick={() => void openWhatsApp()} className={CARD_ACTION.whatsapp}>
                    <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
                  </button>
                </div>
              )}

              {/* Every project: also catches wrong / unanswered builder numbers, so we can connect the buyer. */}
              <button
                type="button"
                disabled={callbackLoading || callbackDone}
                onClick={async () => setCallbackDone(await requestCallback(project))}
                className={`${CARD_CONTACT_BUTTON.compact} h-11 w-full justify-center px-4 text-sm`}
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">{callbackDone ? "Callback requested" : "Get price & callback"}</span>
              </button>

              {project.brochureUrl && (
                <a
                  href={project.brochureUrl}
                  target="_blank"
                  rel="noopener"
                  download
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  <span className="whitespace-nowrap">Download Brochure</span>
                </a>
              )}

              {PROJECT_ENQUIRY_ENABLED && (
              <button
                onClick={() => handleOpenInquiry()}
                className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 active:scale-95 dark:shadow-none"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Book Site Visit / Inquire</span>
              </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Specs Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Land Area
          </div>
          <div className="mt-1 text-base font-black text-slate-900 dark:text-white">
            {project.totalLandArea || (plotsOnly ? "Ask the builder" : "Residential Community")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {plotsOnly ? "Total Plots" : "Total Towers & Units"}
          </div>
          <div className="mt-1 text-base font-black text-slate-900 dark:text-white">
            {plotsOnly
              ? project.totalUnits ? `${project.totalUnits} Plots` : "Ask the builder"
              : `${project.totalTowers ? `${project.totalTowers} Towers` : projectHasRera(project.countryCode) ? "Gated Society" : "Gated Community"} • ${project.totalUnits ? `${project.totalUnits} Units` : "Multiple Floors"}`}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Possession Timeline
          </div>
          <div className="mt-1 text-base font-black text-slate-900 dark:text-white">
            {project.possessionDate}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Legal Authority
          </div>
          <div className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400">
            {project.reraId && projectHasRera(project.countryCode) ? "RERA Approved" : "Developer listed"}
          </div>
        </div>
      </div>

      {/* Configurations Matrix Section */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
              <Layers className="h-4 w-4" />
              <span>{plotsOnly ? "Plot Sizes" : "Unit Floor Plans"}</span>
            </div>
            <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
              {project.name} {plotsOnly ? "Plot Sizes & Prices" : "Price & Floor Plans"}
            </h2>
            <p className="text-xs text-slate-500">
              {plotsOnly ? "Compare the available plot sizes and prices." : `Browse available unit layouts, ${indoorAreaLabel(project.countryCode).toLowerCase()} specifications, and price brackets.`}
            </p>
            {project.brochureUrl && (
              <a
                href={project.brochureUrl}
                target="_blank"
                rel="noopener"
                download
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline dark:text-rose-400"
              >
                <Download className="h-3.5 w-3.5" />
                Download full brochure (PDF)
              </a>
            )}
          </div>

          {/* BHK Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedBhkTab("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition shrink-0 ${
                selectedBhkTab === "ALL"
                  ? "bg-rose-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              All Types ({project.configurations.length})
            </button>
            {availableBhkTypes.map((bhk) => (
              <button
                key={bhk}
                onClick={() => setSelectedBhkTab(bhk)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition shrink-0 ${
                  selectedBhkTab === bhk
                    ? "bg-rose-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {homeType(bhk, project.countryCode)}
              </button>
            ))}
          </div>
        </div>

        {/* Configurations Grid */}
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredConfigs.map((cfg) => (
            <div
              key={cfg.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-rose-300 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-xs font-black text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {homeType(cfg.bhkType, project.countryCode)}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Available
                  </span>
                </div>

                <div className="mt-4 space-y-1.5">
                  {!!cfg.carpetArea && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">{isPlotType(cfg.bhkType) ? "Plot Size:" : `${indoorAreaLabel(project.countryCode)}:`}</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {isPlotType(cfg.bhkType) ? plotAreaText(cfg.carpetArea, project.countryCode) : `${cfg.carpetArea} sq.ft`}
                      </span>
                    </div>
                  )}

                  {!!cfg.superBuiltUpArea && !isPlotType(cfg.bhkType) && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Super Built-up:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {cfg.superBuiltUpArea} sq.ft
                      </span>
                    </div>
                  )}

                  {!!cfg.bathrooms && !isPlotType(cfg.bhkType) && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">{cfg.balconies ? "Baths / Balconies:" : "Baths:"}</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {cfg.bathrooms} {cfg.balconies ? `Baths • ${cfg.balconies} Balconies` : ""}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-200/80 pt-3 dark:border-slate-700">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Price Range
                  </span>
                  <div className="text-lg font-black text-slate-950 dark:text-white">
                    {formatPrice(cfg.priceMin, project.countryCode)} {cfg.priceMax ? `– ${formatPrice(cfg.priceMax, project.countryCode)}` : "Onwards"}
                  </div>
                </div>
              </div>

              {PROJECT_ENQUIRY_ENABLED && (
              <button
                onClick={() => handleOpenInquiry(cfg)}
                className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs font-bold text-white transition hover:bg-rose-600 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-rose-600 dark:hover:text-white"
              >
                Inquire for {homeType(cfg.bhkType, project.countryCode)}
              </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Society Amenities Section */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
          <Sparkles className="h-4 w-4" />
          <span>Lifestyle & Facilities</span>
        </div>
        <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
          Amenities at {project.name}
        </h2>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {project.amenities.map((amenity, i) => (
            <div
              key={i}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs font-bold text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{amenity}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Location & Navigation Section */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
          <MapPin className="h-4 w-4" />
          <span>Neighborhood & Map</span>
        </div>
        <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
          {project.name} Location{project.locality ? `: ${project.locality}` : ""}
        </h2>

        <div className="mt-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {project.siteAddress || [project.locality, cityName].filter(Boolean).join(", ")}
            </div>
            {project.landmark && (
              <div className="mt-1 text-xs text-slate-500">
                Landmark: {project.landmark}
              </div>
            )}
            {project.siteVisitTimings && (
              <div className="mt-1 text-xs text-slate-500">Site Office Timings: {project.siteVisitTimings}</div>
            )}
          </div>

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${project.name} ${project.siteAddress || project.locality || ""} ${cityName}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Open in Google Maps</span>
          </a>
        </div>
      </div>

      {project.claimable && (
        <ClaimProjectCard countryCode={project.countryCode} projectId={project.id} projectName={project.name} developerName={project.developerName} />
      )}

      {/* Inquiry Dialog Modal */}
      {PROJECT_ENQUIRY_ENABLED && inquiryModalOpen && (
        <div role="dialog" aria-modal="true" aria-label={`Inquire about ${project.name}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative flex max-h-[calc(100dvh-0.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900 sm:max-h-[min(90dvh,720px)] sm:rounded-3xl">
            <button
              onClick={() => {
                setInquiryModalOpen(false);
                setInquirySubmitted(false);
              }}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-500 shadow-sm hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 sm:right-4 sm:top-4"
            >
              <X className="h-5 w-5" />
            </button>

            {!inquirySubmitted ? (
              <form onSubmit={handleInquirySubmit} className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:py-7">
                <div className="pr-10">
                  <div className="flex items-center gap-2 text-rose-600 font-bold text-xs uppercase tracking-wider">
                    <PhoneCall className="h-4 w-4" />
                    <span>Builder Sales Desk</span>
                  </div>
                  <h3 className="mt-1 text-xl font-black text-slate-950 dark:text-white">
                    Inquire about {project.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Get official floor plans, price sheet, and schedule a private site visit.
                  </p>
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={inquiryName}
                    onChange={(e) => setInquiryName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={inquiryPhone}
                    onChange={(e) => setInquiryPhone(e.target.value)}
                    placeholder={phoneExample}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={inquiryEmail}
                    onChange={(e) => setInquiryEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Requirement Notes
                  </label>
                  <textarea
                    rows={3}
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingInquiry}
                  className="sticky bottom-0 mt-4 w-full rounded-xl bg-rose-600 py-3 text-xs font-bold text-white shadow-lg shadow-rose-200 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 dark:shadow-none"
                >
                  {isSubmittingInquiry ? "Sending…" : "Send Inquiry to Builder"}
                </button>
              </form>
            ) : (
              <div className="overflow-y-auto px-5 py-10 text-center space-y-3 sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Inquiry Received!
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Thank you, {inquiryName}. The project sales team for <strong>{project.name}</strong> has received your details and will contact you shortly at {inquiryPhone}.
                </p>
                <button
                  onClick={() => {
                    setInquiryModalOpen(false);
                    setInquirySubmitted(false);
                  }}
                  className="mt-4 rounded-full bg-slate-900 px-6 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-900"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View Contact Dialog Modal */}
      {contactModalOpen && (
        <div role="dialog" aria-modal="true" aria-label={`Contact details for ${project.name}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative flex max-h-[calc(100dvh-0.5rem)] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6 dark:border dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
            <button
              onClick={() => setContactModalOpen(false)}
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 shadow-sm hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-rose-600 font-bold text-xs uppercase tracking-wider">
              <PhoneCall className="h-4 w-4" />
              <span>Direct Sales Contact</span>
            </div>

            <h3 className="mt-1.5 text-xl font-black text-slate-950 dark:text-white">
              {project.name}
            </h3>
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              By {project.developerName}
            </p>

            <SalesPhoneList phones={allSalesPhones(shown)} countryCode={project.countryCode} projectId={project.id} projectName={project.name} />

            {shown.salesEmail && (
              <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sales Email
                </span>
                <div className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">
                  <a href={`mailto:${shown.salesEmail}`} className="hover:underline">
                    {shown.salesEmail}
                  </a>
                </div>
              </div>
            )}

            <div className="mt-3 space-y-1 text-xs text-slate-500">
              <p>📍 {project.siteAddress || [project.locality, cityName].filter(Boolean).join(", ")}</p>
              {project.siteVisitTimings && (
                <p>⏰ Office Timings: {project.siteVisitTimings}</p>
              )}
            </div>

            {PROJECT_ENQUIRY_ENABLED && (
            <button
              onClick={() => {
                setContactModalOpen(false);
                handleOpenInquiry();
              }}
              className="mt-4 w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Or Leave Callback Request / Site Visit
            </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
