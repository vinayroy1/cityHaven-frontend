"use client";
import { ResultsArea } from "@/components/common/ResultsArea";
import { CARD_ACTION, CARD_CONTACT_BUTTON, CARD_CONTACT_LABEL } from "@/components/common/cardContactStyle";
import { PagingLimitNote, pagingLimitOf } from "@/components/common/PagingLimitNote";
import { formatMoneyShort } from "@/lib/money";
import { ProjectImagePlaceholder } from "@/components/projects/ProjectImagePlaceholder";

import { CardTitleLink } from "@/components/common/CardTitleLink";
import { X as XIcon, Phone } from "lucide-react";
import { allSalesPhones, projectHasContact, useProjectCallback, useProjectContact } from "@/features/projects/useProjectContact";
import { SalesPhoneList, salesWhatsAppHref } from "./SalesPhoneList";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { openContactLink } from "@/lib/hooks/useGatedContact";
import { trackContactTap } from "@/lib/contactTracking";
import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Layers3,
  Loader2,
  Images,
  MapPin,
  PhoneCall,
  Search,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  X,
  Copy,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { cdnImageUrl } from "@/config/cdn";
import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { CitySelectorDropdown } from "@/components/search/CitySelectorDropdown";
import { LocationSearchInput } from "@/components/search/LocationSearchInput";
import { PageBreadcrumbs, type BreadcrumbTrailItem } from "@/components/common/PageBreadcrumbs";
import {
  ProjectFilterSheet,
  ProjectFilterRail,
  type ProjectFilterState,
} from "./ProjectFilterSheet";
import { getUserPreferredCity, detectUserLocation, setUserPreferredCity } from "@/lib/geo/geoService";
import { useSearchProjectsQuery } from "@/features/projects/api";
import { homeType, projectHasRera } from "../lib/projectWords";
import { PROJECT_STATUS_LABEL, PROJECT_STATUS_SLUGS, projectDetailPath, projectSearchPath, projectStatusPath, type ProjectStatusValue } from "../lib/projectUrls";
import { useCountryCode } from "@/lib/country/useCountry";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { hintNavigation } from "@/components/common/NavigationProgress";
import { CountryResultsBanner, useUrlCountry } from "@/components/country/CountryResultsBanner";
import { getCountry } from "@/config/countries";
import type { ProjectListing, ProjectStatus } from "@/types/project.types";
import { PhotoDots } from "@/components/common/PhotoDots";

const PAGE_SIZE = 12;

// Cities in the picker belong to the site's selected country, so its prefix goes in the URL.
const buildProjectSearchHref = (city: string, localities: string[] = []) =>
  projectSearchPath(city, localities, getSelectedCountry());

function formatPrice(value?: number, countryCode?: string | null) {
  if (!value) return "Price on request";
  return formatMoneyShort(value, countryCode || "IN");
}


const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};

/** "₹4.50 Cr" + "₹8.50 Cr" -> "₹4.50 – 8.50 Cr" (unit once); different units keep both: "₹85 L – ₹1.20 Cr". */
function priceRangeLabel(min: number, max: number | null | undefined, countryCode?: string | null) {
  const lo = formatPrice(min, countryCode);
  if (!max || max <= min) return lo;
  const hi = formatPrice(max, countryCode);
  const unit = (v: string) => v.match(/\s*[A-Za-z]+$/)?.[0] ?? "";
  const symbol = hi.match(/^[^\d]*/)?.[0] ?? "";
  if (unit(lo) && unit(lo) === unit(hi)) return `${lo.slice(0, lo.length - unit(lo).length)} – ${hi.slice(symbol.length)}`;
  return `${lo} – ${hi}`;
}

function ProjectGridCard({
  project,
  idx,
  onContactClick,
  onWhatsAppClick,
}: {
  project: ProjectListing;
  idx: number;
  onContactClick: (project: ProjectListing) => void;
  /** Same reveal as View Contact, then opens WhatsApp to the sales desk. */
  onWhatsAppClick: (project: ProjectListing) => void;
}) {
  const router = useRouter();
  // Resized renditions (cards are ~400px wide), not the full-size originals.
  const safeImages: string[] = Array.from(
    new Set<string>((project.images || []).map((u) => sizedImageUrl(normalizeR2Url(u), 640)).filter(Boolean))
  );
  const {
    activeImage,
    nextImage,
    prevImage,
    hasCarousel,
    hasInteracted,
    handleMouseEnter,
    containerRef: imageContainerRef,
    handleClickCapture,
    handleCardTouchStart,
    handleCardTouchMove,
    handleCardTouchEnd,
    isCardDragged,
  } = useCardImageSwipe({
    images: safeImages,
    totalImages: safeImages.length,
  });

  const projectImage = safeImages[activeImage] || safeImages[0];
  const projectHref = projectDetailPath(project);

  const openDetails = () => {
    if (isCardDragged()) return;
    router.push(projectHref);
  };

  return (
    <article
      tabIndex={0}
      aria-label={`View project details for ${project.name}`}
      onClick={openDetails}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          router.push(projectHref);
        }
      }}
      onTouchStart={handleCardTouchStart}
      onTouchMove={handleCardTouchMove}
      onTouchEnd={handleCardTouchEnd}
      onMouseEnter={handleMouseEnter}
      className="group flex w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Project Image */}
      <div
        ref={imageContainerRef}
        onClickCapture={handleClickCapture}
        className="relative aspect-[16/10] w-full overflow-hidden select-none touch-pan-y bg-slate-100 dark:bg-slate-800"
      >
        {projectImage ? (
          <img
            src={projectImage}
            alt={project.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
            fetchPriority={idx === 0 || hasInteracted ? "high" : "auto"}
            loading={idx === 0 || hasInteracted ? "eager" : "lazy"}
            decoding="async"
          />
        ) : (
          <ProjectImagePlaceholder name={project.name} developerName={project.developerName} />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/15" />

        {/* Desktop Prev / Next Buttons */}
        {hasCarousel && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={prevImage}
              className="absolute left-2 top-1/2 z-20 hidden sm:inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-zinc-800 shadow-md transition hover:bg-white focus:opacity-100 sm:left-2.5 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={nextImage}
              className="absolute right-2 top-1/2 z-20 hidden sm:inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-zinc-800 shadow-md transition hover:bg-white focus:opacity-100 sm:right-2.5 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Badges */}
        <PhotoDots count={hasCarousel ? safeImages.length : 0} active={activeImage} className="bottom-14" />
        <div className="absolute left-2.5 top-2.5 z-10 flex flex-wrap gap-1.5 pointer-events-none sm:left-3 sm:top-3">
          {project.reraId && projectHasRera(project.countryCode) && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/95 px-2 py-1 text-[9px] font-black text-emerald-700 shadow-sm backdrop-blur-md sm:px-2.5 sm:text-[10px]">
              <ShieldCheck className="h-3 w-3 text-emerald-600 sm:h-3.5 sm:w-3.5" />
              <span>RERA Verified</span>
            </span>
          )}
        </div>

        <div className="absolute right-2.5 top-2.5 z-10 pointer-events-none sm:right-3 sm:top-3">
          <span className="rounded-full border border-white/15 bg-slate-950/80 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-white backdrop-blur-md sm:px-2.5 sm:text-[10px]">
            {project.status.replace(/_/g, " ")}
          </span>
        </div>

        <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex items-end justify-between gap-2 pointer-events-none sm:inset-x-3 sm:bottom-3">
          {project.priceMin ? (
            <div className="rounded-lg bg-black/55 px-2.5 py-1 text-white ring-1 ring-white/15 backdrop-blur-md">
              <p className="text-[9px] font-medium uppercase tracking-wide text-white/70">
                {project.priceMax && project.priceMax > project.priceMin ? "Price" : "Starting from"}
              </p>
              <p className="text-[15px] font-extrabold leading-tight tracking-tight sm:text-base">
                {priceRangeLabel(project.priceMin, project.priceMax, project.countryCode)}
              </p>
            </div>
          ) : (
            // No price yet: a small pill, not the big price block.
            <span className="rounded-full bg-slate-950/80 px-2.5 py-1 text-[10px] font-semibold text-white/90 backdrop-blur-md sm:text-[11px]">
              Price on request
            </span>
          )}
          {hasCarousel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/80 px-2 py-1 text-[9px] font-bold text-white backdrop-blur-md">
              <Camera className="h-3 w-3" /> {activeImage + 1} of {safeImages.length}
            </span>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5 sm:px-3.5">
        <p className="truncate text-[9px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 sm:text-[10px]">
          By {project.developerName}
        </p>
        <h3 className="line-clamp-1 text-[15px] font-black tracking-tight text-slate-950 transition-colors group-hover:text-rose-600 dark:text-white sm:text-base">
          <CardTitleLink href={projectHref}>{project.name}</CardTitleLink>
        </h3>
        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span className="truncate">
            {project.locality ? `${project.locality}, ` : ""}
            {typeof project.city === "string" ? project.city : (project.cityName || (project.city as { name?: string } | null | undefined)?.name || "")}
          </span>
        </div>

        {/* Specs + configurations: one horizontally scrolling row */}
        {(project.configurations.length > 0 || project.totalLandArea || project.totalTowers) && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className="no-scrollbar -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 sm:-mx-3.5 sm:px-3.5"
          >
            {project.configurations.map((cfg) => (
              <span
                key={cfg.id}
                className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:text-[11px]"
              >
                {homeType(cfg.bhkType, project.countryCode)}
                {cfg.carpetArea ? <span className="font-semibold text-slate-500 dark:text-slate-400"> · {cfg.carpetArea} sq.ft</span> : null}
              </span>
            ))}
            {project.totalLandArea && (
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:text-[11px]">
                <Layers3 className="h-3 w-3" /> {project.totalLandArea}
              </span>
            )}
            {project.totalTowers && (
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:text-[11px]">
                <Building2 className="h-3 w-3" /> {project.totalTowers} Towers
              </span>
            )}
          </div>
        )}

        {/* Price & Action CTA */}
        {/* Possession and price ceiling on their own row; the buttons get a full-width footer below. */}
        <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800 sm:mt-auto">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
              <CalendarDays className="h-3 w-3 text-slate-400" /> {project.possessionDate ? `Possession ${project.possessionDate}` : project.status.replace(/_/g, " ").toLowerCase()}
            </span>
            {/* Min and max price sit on the photo. */}
          </div>

          <div className={`${CARD_ACTION.row} mt-2.5`}>
            {projectHasContact(project) && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onContactClick(project);
                }}
                className={CARD_ACTION.call}
              >
                <Phone className={CARD_ACTION.icon} />
                <span>{CARD_CONTACT_LABEL}</span>
              </button>
            )}
            {projectHasContact(project) && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onWhatsAppClick(project);
                }}
                aria-label="Chat on WhatsApp"
                title="Chat on WhatsApp"
                className={CARD_ACTION.whatsapp}
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </button>
            )}
            {/* Callback only when there is no number to reveal; beside View Contact it read as a second call button. */}
            {!projectHasContact(project) && <ProjectCallbackButton project={project} />}
          </div>
        </div>
      </div>
    </article>
  );
}

type NewProjectsClientProps = {
  initialCity?: string;
  /** Country from the URL prefix (/new-projects/ae/...); null = India / not in URL. */
  initialCountry?: string | null;
  initialLocalities?: string[];
  initialProjects?: ProjectListing[];
  initialTotal?: number;
  /** Status from the URL (/new-projects/patna/ready-to-move). */
  initialStatus?: ProjectStatusValue | null;
};

export function NewProjectsClient({
  initialCity = "",
  initialCountry = null,
  initialLocalities = [],
  initialProjects = [],
  initialTotal,
  initialStatus = null,
}: NewProjectsClientProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const initialLocalitiesKey = initialLocalities.join("\u001f");
  // Search inputs state (draft)
  const [cityDraft, setCityDraft] = useState<string>(initialCity);
  const [localityDrafts, setLocalityDrafts] = useState<string[]>(initialLocalities);
  const [keywordDraft, setKeywordDraft] = useState<string>("");

  // Applied search state
  const [appliedCity, setAppliedCity] = useState<string>(initialCity);
  const [appliedLocalities, setAppliedLocalities] = useState<string[]>(initialLocalities);
  const [appliedKeyword, setAppliedKeyword] = useState<string>("");
  // Project / builder name search: narrows the current city + locality results as you type (debounced).
  const [nameDraft, setNameDraft] = useState<string>("");
  const [appliedName, setAppliedName] = useState<string>("");
  useEffect(() => {
    const t = setTimeout(() => setAppliedName(nameDraft.trim()), 350);
    return () => clearTimeout(t);
  }, [nameDraft]);
  // Keep the name search in the URL (?q=) so Back from a project page brings it back.
  const nameRestored = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q")?.trim().slice(0, 80);
    nameRestored.current = true;
    if (q) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from the URL after hydration
      setNameDraft(q);
      setAppliedName(q);
    }
  }, []);
  useEffect(() => {
    if (!nameRestored.current) return;
    const url = new URL(window.location.href);
    if ((url.searchParams.get("q") ?? "") === appliedName) return;
    if (appliedName) url.searchParams.set("q", appliedName);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [appliedName, pathname]);

  // Filter drawer state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterState, setFilterState] = useState<ProjectFilterState>({
    status: initialStatus ?? "ALL",
    bhk: "All",
    budgetMin: undefined,
    budgetMax: undefined,
    sortBy: "featured",
    verifiedOnly: false,
  });

  const [contactModalProject, setContactModalProject] = useState<ProjectListing | null>(null);
  const { reveal: revealContact } = useProjectContact();

  // Re-sync the search state when the route (city / localities) changes: adjust during render, not in an effect.
  const routeKey = `${initialCity}\u001e${initialLocalitiesKey}\u001e${initialStatus ?? ""}`;
  const [syncedRouteKey, setSyncedRouteKey] = useState(routeKey);
  if (syncedRouteKey !== routeKey) {
    setFilterState((prev) => ({ ...prev, status: initialStatus ?? "ALL" }));
    const routeLocalities = initialLocalitiesKey ? initialLocalitiesKey.split("\u001f") : [];
    setSyncedRouteKey(routeKey);
    setCityDraft(initialCity);
    setAppliedCity(initialCity);
    setLocalityDrafts(routeLocalities);
    setAppliedLocalities(routeLocalities);
  }

  // Auto-detect user preferred city on initial mount if available
  useEffect(() => {
    let cancelled = false;
    if (initialCity) return;
    const preferred = getUserPreferredCity();
    if (preferred && preferred.trim()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- saved city lives in localStorage (browser-only)
      setCityDraft(preferred.trim());
      setAppliedCity(preferred.trim());
      const href = buildProjectSearchHref(preferred.trim());
      hintNavigation(href, "search");
      router.replace(href, { scroll: false });
      return;
    }

    void detectUserLocation().then((loc) => {
      if (!cancelled && loc?.city) {
        setCityDraft(loc.city.trim());
        setAppliedCity(loc.city.trim());
        const href = buildProjectSearchHref(loc.city.trim());
        hintNavigation(href, "search");
        router.replace(href, { scroll: false });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initialCity, router]);

  const runSearch = () => {
    setUserPreferredCity(cityDraft);
    setAppliedCity(cityDraft);
    setAppliedLocalities(localityDrafts);
    setAppliedKeyword(keywordDraft);
    router.push(buildProjectSearchHref(cityDraft, localityDrafts), { scroll: false });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterState.status !== "ALL") count++;
    if (filterState.bhk !== "All") count++;
    if (filterState.budgetMin !== undefined || filterState.budgetMax !== undefined) count++;
    if (filterState.verifiedOnly) count++;
    if (filterState.sortBy !== "featured") count++;
    return count;
  }, [filterState]);

  const resetAll = () => {
    setCityDraft("");
    setLocalityDrafts([]);
    setKeywordDraft("");
    setAppliedCity("");
    setAppliedLocalities([]);
    setAppliedKeyword("");
    setNameDraft("");
    setAppliedName("");
    router.push("/new-projects", { scroll: false });
    setFilterState({
      status: "ALL",
      bhk: "All",
      budgetMin: undefined,
      budgetMax: undefined,
      sortBy: "featured",
      verifiedOnly: false,
    });
  };

  const resetProjectFilters = () => {
    applyFilters({
      status: "ALL",
      bhk: "All",
      budgetMin: undefined,
      budgetMax: undefined,
      sortBy: "featured",
      verifiedOnly: false,
    });
  };

  // With a city chosen, the status filter is a real page (/new-projects/patna/ready-to-move): keep the URL in step.
  const statusHref = (status: string) =>
    projectStatusPath(appliedCity, appliedLocalities, initialCountry, status === "ALL" ? null : status);
  const applyFilters = (next: ProjectFilterState) => {
    setFilterState(next);
    if (appliedCity && next.status !== filterState.status) router.push(statusHref(next.status), { scroll: false });
  };
  const activeStatus = filterState.status !== "ALL" ? (filterState.status as ProjectStatusValue) : null;
  const placeLabel = [appliedLocalities[0], appliedCity].filter(Boolean).join(", ");
  const heading = activeStatus && placeLabel
    ? activeStatus === "READY_TO_MOVE"
      ? `Ready to Move Flats in ${placeLabel}`
      : activeStatus === "NEW_LAUNCH"
        ? `New Launch & Upcoming Projects in ${placeLabel}`
        : `Under Construction Projects in ${placeLabel}`
    : placeLabel
      ? `New Projects in ${placeLabel}`
      : "New Projects & Townships";

  const searchFilters = useMemo(
    () => ({
      city: appliedCity && appliedCity !== "All" ? appliedCity : undefined,
      locality: appliedLocalities.length ? appliedLocalities.join(",") : undefined,
      q: appliedName || appliedKeyword || undefined,
      status: filterState.status === "ALL" ? undefined : (filterState.status as ProjectStatus),
      bhk: filterState.bhk === "All" ? undefined : filterState.bhk,
      budgetMin: filterState.budgetMin,
      budgetMax: filterState.budgetMax,
      verifiedOnly: filterState.verifiedOnly || undefined,
      sortBy: filterState.sortBy,
      pageSize: PAGE_SIZE,
    }),
    [appliedCity, appliedLocalities, appliedKeyword, appliedName, filterState],
  );
  // The page number belongs to one filter set; any filter change starts again from page 1.
  const filtersKey = JSON.stringify(searchFilters);
  const [paging, setPaging] = useState({ key: filtersKey, page: 1 });
  const page = paging.key === filtersKey ? paging.page : 1;

  // Same rule as property search: a chosen city decides the country; without one, show the portal country.
  const portalCountry = useCountryCode();
  // A city page shows the URL's country (unprefixed = India); with no city, the site's selected country.
  const urlCountry = initialCountry ?? "IN";
  const hasLocation = Boolean(searchFilters.city || searchFilters.locality);
  // A detected / saved city is applied just before its URL opens: until then it is in the selected country, not the URL's.
  const isUrlCity = appliedCity === initialCity;
  const countryCode = hasLocation && isUrlCity ? urlCountry : portalCountry;

  useUrlCountry(initialCountry);
  const { data, isLoading, isFetching, isError, refetch } = useSearchProjectsQuery({ ...searchFilters, countryCode, page });
  const projects = (data?.items && data.items.length > 0)
    ? data.items
    : (data?.items ? [] : (initialProjects.length > 0 ? initialProjects : []));
  const totalProjects = data?.total ?? initialTotal ?? projects.length;
  // Same as property search: a city link from another country shows its projects and offers to switch the site.
  const shownCountry = getCountry(countryCode);
  const resultsCountry = hasLocation && isUrlCity ? urlCountry : null;
  const hasMore = projects.length < totalProjects;
  // Pages already in the list decide the next one, so a list restored from cache continues correctly.
  const loadMore = useCallback(() => {
    if (isFetching || !hasMore) return;
    setPaging({ key: filtersKey, page: Math.floor(projects.length / PAGE_SIZE) + 1 });
  }, [isFetching, hasMore, filtersKey, projects.length]);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { rootMargin: "600px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const breadcrumbItems = useMemo(() => {
    const items: BreadcrumbTrailItem[] = [
      { label: "New Projects", href: "/new-projects" },
    ];
    if (appliedCity) {
      const locality = appliedLocalities[0];
      if (locality) {
        items.push({
          label: `Projects in ${appliedCity}`,
          href: projectSearchPath(appliedCity, [], initialCountry),
        });
        items.push(
          activeStatus
            ? { label: locality, href: projectSearchPath(appliedCity, appliedLocalities, initialCountry) }
            : { label: locality },
        );
      } else {
        items.push(
          activeStatus
            ? { label: `Projects in ${appliedCity}`, href: projectSearchPath(appliedCity, [], initialCountry) }
            : { label: `Projects in ${appliedCity}` },
        );
      }
      if (activeStatus) items.push({ label: PROJECT_STATUS_LABEL[activeStatus] });
    }
    return items;
  }, [appliedCity, appliedLocalities, initialCountry, activeStatus]);

  return (
    <div className="pb-16 min-w-0">
      {/* Hero Header & Search Section */}
      <div className="relative z-20 overflow-visible border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(244,63,94,0.08),transparent_50%),radial-gradient(circle_at_80%_80%,rgba(16,185,129,0.06),transparent_50%)]" />

        <div className="relative mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-7 lg:px-8">
          <PageBreadcrumbs items={breadcrumbItems} className="mb-3" renderJsonLd={!initialCity} />
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="max-w-3xl">
              <div className="hidden items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 sm:flex">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{shownCountry.hasRera ? "Verified Real Estate Developments" : "New Real Estate Developments"}</span>
              </div>
              <h1 className="text-xl font-black tracking-tight text-slate-950 dark:text-white sm:mt-1.5 sm:text-4xl">
                {heading}
              </h1>
              <p className="mt-1.5 hidden text-sm text-slate-600 dark:text-slate-300 sm:block">
                {shownCountry.hasRera
                  ? `Browse government RERA-approved residential projects, luxury gated societies, and builder launches across ${shownCountry.name}.`
                  : `Browse new residential projects, gated communities, and developer launches across ${shownCountry.name}.`}
              </p>
            </div>

            <div className="hidden shrink-0 sm:flex">
              <Link
                href="/post-project"
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                <Building2 className="h-4 w-4" />
                <span>List your project</span>
              </Link>
            </div>
          </div>

          {/* Elevated Wide Search Bar Container (matches flatmate & property search) */}
          <div className="mt-2.5 flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:mt-5 sm:rounded-3xl sm:p-4">
            {/* Row 1: City Dropdown + Locality/Project Search + Search Button */}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 min-w-0 md:grid-cols-[auto_minmax(12rem,1fr)_auto]">
              <CitySelectorDropdown
                compact
                selectedCityName={cityDraft}
                onSelectCity={(selectedCity) => {
                  setCityDraft(selectedCity.name);
                  setLocalityDrafts([]);
                  setAppliedCity(selectedCity.name);
                  setAppliedLocalities([]);
                  // Keep the choice across refresh / back-forward (URL) and other pages (saved city).
                  setUserPreferredCity(selectedCity.name);
                  router.push(buildProjectSearchHref(selectedCity.name), { scroll: false });
                }}
              />
              <LocationSearchInput
                cityName={cityDraft}
                localities={localityDrafts.map((label) => ({ label, city: cityDraft }))}
                keyword={keywordDraft}
                maxLocalities={2}
                placeholder={cityDraft ? `Locality or project in ${cityDraft}` : "Search city, locality, project..."}
                onChange={({ localities, keyword }) => {
                  const labels = localities.map((item) => item.label);
                  setLocalityDrafts(labels);
                  setKeywordDraft(keyword);
                }}
              />
              <button
                type="button"
                disabled={isLoading || isFetching}
                onClick={runSearch}
                className={`hidden h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 text-sm font-bold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700 active:scale-[0.98] md:flex ${
                  isLoading || isFetching ? "opacity-75 cursor-not-allowed" : ""
                }`}
              >
                {isLoading || isFetching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Search</span>
                  </>
                )}
              </button>
            </div>

            {/* Row 2: project / builder name, for cities or localities with many projects */}
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                type="search"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                maxLength={80}
                aria-label="Search by project or builder name"
                placeholder={appliedCity ? `Project or builder name in ${appliedCity}` : "Search by project or builder name"}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-rose-900/40 sm:h-11 [&::-webkit-search-cancel-button]:hidden"
              />
              {nameDraft && (
                <button
                  type="button"
                  aria-label="Clear name search"
                  onClick={() => setNameDraft("")}
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Mobile Actions: Filters & Search side-by-side (matches flatmate & property search) */}
            <div className="grid grid-cols-2 gap-2 md:hidden">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-800 transition active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-rose-600" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[9px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={isLoading || isFetching}
                onClick={runSearch}
                className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-xs transition active:scale-[0.98] ${
                  isLoading || isFetching ? "opacity-75 cursor-not-allowed" : ""
                }`}
              >
                {isLoading || isFetching ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-3.5 w-3.5" />
                    <span>Search</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Filter Bottom Sheet / Slide-over Dialog */}
      <ProjectFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        state={filterState}
        onApply={applyFilters}
        totalResultsCount={totalProjects}
        countryCode={countryCode}
      />

      {/* Results Section */}
      <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-6 lg:px-8">
        <CountryResultsBanner countryCode={resultsCountry} what="projects" />
        {appliedCity && (
          <nav aria-label="Projects by status" className="no-scrollbar -mx-3 mb-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:mb-4 sm:flex-wrap sm:px-0">
            {[["ALL", "All projects"], ...Object.values(PROJECT_STATUS_SLUGS).map((v) => [v, PROJECT_STATUS_LABEL[v]])].map(([value, label]) => {
              const active = (activeStatus ?? "ALL") === value;
              return (
                <Link
                  key={value}
                  href={statusHref(value)}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-rose-600 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:gap-3">
          <div className="flex items-center gap-2">
            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Showing <span className="text-rose-600 font-extrabold">{totalProjects}</span> {shownCountry.hasRera ? "Verified Projects" : totalProjects === 1 ? "project" : "projects"}
              {appliedCity ? ` in ${appliedCity}` : ` across ${shownCountry.name}`}
            </p>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/40">
                {activeFilterCount} {activeFilterCount === 1 ? "filter" : "filters"}
              </span>
            )}
          </div>

          <Link
            href="/propertySearch"
            className="hidden text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 sm:inline-flex sm:items-center sm:gap-1"
          >
            <span>Search individual flats & rentals</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex items-start gap-6">
          <ResultsArea className="min-w-0 flex-1">
        {/* Project Cards Grid. The key makes a new place's results a fresh list: a card that is in both lists
            would otherwise move up from far below, which Google counts as the page jumping. */}
        {(isLoading || isFetching) && projects.length === 0 ? (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-rose-600" />
          </div>
        ) : isError && projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-rose-300 p-8 text-center dark:border-rose-900">
            <h3 className="font-bold text-slate-900 dark:text-white">Projects could not be loaded</h3>
            <button type="button" onClick={() => refetch()} className="mt-4 rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white">Try again</button>
          </div>
        ) : projects.length > 0 ? (
          <div key={`${projects[0].id}-${totalProjects}`} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
            {projects.map((project, idx) => (
              <React.Fragment key={project.id}>
                <ProjectGridCard
                  project={project}
                  idx={idx}
                  onContactClick={async (p) => {
                    const contact = await revealContact(p);
                    if (contact) setContactModalProject({ ...p, ...contact });
                  }}
                  onWhatsAppClick={async (p) => {
                    const contact = await revealContact(p);
                    if (!contact) return;
                    const phone = allSalesPhones({ ...p, ...contact })[0];
                    if (!phone) {
                      setContactModalProject({ ...p, ...contact });
                      return;
                    }
                    trackContactTap("PROJECT", p.id, "WHATSAPP_CLICK");
                    openContactLink(salesWhatsAppHref(phone, p.countryCode, p.name), true);
                  }}
                />
              </React.Fragment>
            ))}
            {hasMore && (
              <div ref={sentinelRef} className="col-span-full flex flex-col items-center gap-2 py-4">
                {/* Spinner and button share one fixed-height slot so swapping them never moves the page. */}
                <div className="flex h-11 items-center justify-center">
                {isFetching ? (
                  <Loader2 className="h-6 w-6 animate-spin text-rose-600" aria-label="Loading more projects" />
                ) : (
                  <button
                    type="button"
                    onClick={loadMore}
                    className="min-h-11 rounded-full border border-slate-200 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Show more projects
                  </button>
                )}
                </div>
                <p className="text-xs text-slate-500">
                  Showing {projects.length} of {totalProjects}
                </p>
              </div>
            )}
            {projects.length > 0 && (
              <div className="col-span-full">
                <PagingLimitNote limit={pagingLimitOf(data)} />
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 p-8 sm:p-12 text-center dark:border-slate-800">
            <Building2 className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
            <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
              No matching projects found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your city, locality, or budget filters to explore other {shownCountry.hasRera ? "verified " : ""}developments.
            </p>
            <button
              onClick={resetAll}
              className="mt-4 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 transition"
            >
              Reset All Filters
            </button>
          </div>
        )}
          </ResultsArea>
          <ProjectFilterRail countryCode={countryCode} state={filterState} onChange={applyFilters} onReset={resetProjectFilters} />
        </div>

        {/* Builder Promotion Callout */}
        <div className="mt-12 sm:mt-16 overflow-hidden rounded-3xl bg-gradient-to-r from-rose-600 to-rose-700 p-6 sm:p-10 text-white shadow-xl">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <Building2 className="h-3.5 w-3.5" />
              <span>Developer Partnership</span>
            </span>
            <p className="mt-4 text-2xl sm:text-3xl font-black tracking-tight">
              Are you a Builder or Real Estate Developer?
            </p>
            <p className="mt-2 text-sm text-rose-100">
              List your entire project, towers, and configuration pricing matrix in under 5 minutes. Connect directly with verified, high-budget property buyers without intermediary friction.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/post-project"
                className="rounded-full bg-white px-6 py-2.5 text-xs font-bold text-rose-700 shadow-md transition hover:bg-rose-50"
              >
                List Your Project
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Contact Details Modal for Listing Cards */}
      {contactModalProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Contact details for ${contactModalProject.name}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="relative flex max-h-[calc(100dvh-0.5rem)] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6 dark:border dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
            <button
              onClick={() => setContactModalProject(null)}
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 shadow-sm hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-rose-600 font-bold text-xs uppercase tracking-wider">
              <PhoneCall className="h-4 w-4" />
              <span>Direct Sales Contact</span>
            </div>

            <h3 className="mt-1.5 text-xl font-black text-slate-950 dark:text-white">
              {contactModalProject.name}
            </h3>
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              By {contactModalProject.developerName}
            </p>

            <SalesPhoneList phones={allSalesPhones(contactModalProject)} countryCode={contactModalProject.countryCode} projectId={contactModalProject.id} projectName={contactModalProject.name} />

            {contactModalProject.salesEmail && (
              <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sales Email
                </span>
                <div className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">
                  <a href={`mailto:${contactModalProject.salesEmail}`} className="hover:underline">
                    {contactModalProject.salesEmail}
                  </a>
                </div>
              </div>
            )}

            <div className="mt-3 space-y-1 text-xs text-slate-500">
              <p>📍 {contactModalProject.siteAddress || `${contactModalProject.locality}, ${typeof contactModalProject.city === "string" ? contactModalProject.city : contactModalProject.cityName}`}</p>
              {contactModalProject.siteVisitTimings && (
                <p>⏰ Office Timings: {contactModalProject.siteVisitTimings}</p>
              )}
            </div>

            <Link
              href={projectDetailPath(contactModalProject)}
              className="mt-4 block w-full text-center rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              View Full Floor Plans & Pricing
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** Callback card button: full label when there is no number, icon-only beside "View contact". */
function ProjectCallbackButton({ project, iconOnly = false }: { project: ProjectListing; iconOnly?: boolean }) {
  const { request, loading } = useProjectCallback();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={loading || done}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDone(await request(project));
      }}
      aria-label={done ? "Callback requested" : "Get price & callback"}
      title={done ? "Callback requested" : "Get price & callback"}
      className={iconOnly ? `${CARD_CONTACT_BUTTON.compact} !px-2` : CARD_CONTACT_BUTTON.compact}
    >
      <PhoneCall className="h-3.5 w-3.5" />
      {!iconOnly && <span>{done ? "Requested" : "Get price"}</span>}
    </button>
  );
}
