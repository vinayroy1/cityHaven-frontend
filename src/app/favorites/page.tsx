"use client";

import { formatMoney } from "@/lib/money";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  MapPin,
  RefreshCw,
  Search,
  Building2,
  Trash2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Filter,
  PhoneCall,
  BedDouble,
  Bath,
  Ruler,
} from "lucide-react";
import {
  useMyFavoritesQuery,
  useRemoveFavoriteMutation,
} from "@/features/propertyListing/api";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { ResultCard } from "@/app/propertySearch/components/ResultCard";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { DISPLAY_LOCALE } from "@/lib/locale";

export default function FavoritesPage() {
  const router = useRouter();
  const { data, isLoading, isFetching, refetch } = useMyFavoritesQuery();
  const [removeFavorite, { isLoading: isRemoving }] = useRemoveFavoriteMutation();
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "BUY" | "RENT" | "PG" | "COMMERCIAL">("ALL");

  const rawItems = useMemo(() => data?.items ?? [], [data?.items]);

  const filteredItems = useMemo(() => {
    return rawItems.filter((item: any) => {
      if (!item) return false;
      const titleMatch =
        !searchTerm.trim() ||
        (item.title && item.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.cityName && item.cityName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.locality && item.locality.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!titleMatch) return false;

      if (typeFilter === "BUY") return item.listingType === "SELL" || item.listingType === "BUY";
      if (typeFilter === "RENT") return item.listingType === "RENT";
      if (typeFilter === "PG") return item.listingType === "PG";
      if (typeFilter === "COMMERCIAL") return item.resCom === "COMMERCIAL";
      return true;
    });
  }, [rawItems, searchTerm, typeFilter]);

  const handleRemove = async (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await removeFavorite(id).unwrap();
    } catch (err) {
      console.error("Failed to remove favorite", err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-150">
      <HeaderNav />

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-8">
          {/* Top Breadcrumb & Header */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3 sm:mb-4">
            <BackButton fallbackHref="/dashboard" label="Back to Dashboard" variant="ghost" size="sm" />
            <div className="hidden sm:block">
              <PageBreadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Saved Properties" }]} renderJsonLd={false} />
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-6 sm:gap-4">
            <div className="min-w-0">
              <div className="hidden items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 sm:flex dark:text-rose-400">
                <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                <span>Personal Shortlist</span>
              </div>
              <h1 className="truncate text-xl font-black tracking-tight text-slate-950 sm:mt-1 sm:text-3xl dark:text-white">
                My Liked Properties
              </h1>
              <p className="mt-1 hidden text-sm text-slate-600 sm:block dark:text-slate-400">
                Keep track of properties you have saved, compare pricing, and contact owners.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Refresh"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 sm:h-auto sm:w-auto sm:px-4 sm:py-2"
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin text-rose-600" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link
                href="/propertySearch"
                aria-label="Explore more properties"
                className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-full bg-slate-900 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:h-auto sm:w-auto sm:px-4 sm:py-2"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Explore more</span>
              </Link>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search saved homes by title, city, locality..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
              />
            </div>

            <div className="-mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
              {(
                [
                  { key: "ALL", label: "All Types" },
                  { key: "BUY", label: "For Sale" },
                  { key: "RENT", label: "For Rent" },
                  { key: "PG", label: "PG / Co-living" },
                  { key: "COMMERCIAL", label: "Commercial" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    typeFilter === tab.key
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Content Area */}
          {isLoading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
              <RefreshCw className="h-8 w-8 animate-spin text-rose-500" />
              <p className="mt-3 text-sm font-semibold text-slate-800">Loading your saved properties...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-500 shadow-inner">
                <Heart className="h-8 w-8 text-rose-400" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                {searchTerm ? "No saved homes match your search" : "Your shortlist is empty"}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                {searchTerm
                  ? "Try clearing the search query or adjusting your type filter."
                  : "Discover properties you love while browsing, tap the heart icon on any card, and they'll appear right here."}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setTypeFilter("ALL");
                    }}
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    Clear search filter
                  </button>
                ) : (
                  <Link
                    href="/propertySearch"
                    className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 hover:shadow-lg"
                  >
                    <span>Browse Properties</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>
                  Showing {filteredItems.length} {filteredItems.length === 1 ? "saved property" : "saved properties"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredItems.map((item: any) => (
                  <div key={item.id} className="relative group">
                    <ResultCard
                      id={item.id}
                      title={item.title}
                      subtitle={[item.locality, item.subLocality, item.cityName].filter(Boolean).join(" · ")}
                      price={item.price ? formatMoney(item.price, (item as { currencyCode?: string | null; countryCode?: string | null }).currencyCode ?? (item as { currencyCode?: string | null; countryCode?: string | null }).countryCode) : "Price on request"}
                      area={
                        item.builtUpArea
                          ? `${item.builtUpArea} ${item.builtUpAreaUnit || "sq.ft"}`
                          : item.carpetArea
                            ? `${item.carpetArea} ${item.carpetAreaUnit || "sq.ft"}`
                            : undefined
                      }
                      owner={item.postedAs || "Owner"}
                      ownerId={item.ownerId ?? item.createdById ?? undefined}
                      bedrooms={item.bedrooms}
                      bathrooms={item.bathrooms}
                      type={item.propertySubType?.name || item.propertyType?.name}
                      listingType={item.listingType}
                      resCom={item.resCom}
                      isNew={false}
                      isVerified={item.isVerified ?? false}
                      posterBadge={item.postedAs}
                      images={item.media?.map((m: any) => m.url).filter(Boolean) ?? []}
                      compact
                    />
                    {/* Quick remove button */}
                    <button
                      type="button"
                      title="Remove from saved"
                      onClick={(e) => handleRemove(e, item.id)}
                      className="absolute right-12 top-3 z-30 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-md backdrop-blur transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <FooterLinks />
    </div>
  );
}
