"use client";

import { BedDouble, Building2, Flag, Hotel, MapPin, MapPinned, MessageSquareQuote } from "lucide-react";
import type { ResourceConfig } from "./resourcePages";
import { StatusPill } from "./ui";
import { DISPLAY_LOCALE } from "@/lib/locale";

type R = Record<string, unknown>;
const s = (v: unknown) => (v == null || v === "" ? "—" : String(v));
const rupees = (v: unknown) => (typeof v === "number" && v > 0 ? `₹${v.toLocaleString(DISPLAY_LOCALE)}` : "—");
const userOf = (v: unknown) => (v as { id: number; name: string | null; mobileNumber: string | null; email: string | null; accountStatus?: string } | null) ?? null;

export const flatmatesConfig: ResourceConfig = {
  path: "flatmates",
  photoKind: "flatmate",
  title: "Flatmate listings",
  singular: "Listing",
  icon: BedDouble,
  subtitle: "Every flatmate listing and room requirement. Open one to fix details, pause it, or archive it (removes it from the site).",
  statuses: ["DRAFT", "ACTIVE", "PAUSED", "MATCHED", "EXPIRED", "ARCHIVED"],
  columns: [
    { label: "Location", render: (r) => [r.locality, r.cityName].filter(Boolean).join(", ") || "—" },
    { label: "Rent / budget", render: (r) => (r.rent ? rupees(r.rent) : r.budgetMax ? `up to ${rupees(r.budgetMax)}` : "—") },
    { label: "Owner", render: (r) => userOf((r.profile as R | null)?.user)?.name ?? "—" },
    { label: "Status", render: (r) => <StatusPill status={String(r.status)} /> },
  ],
  rowTitle: (r) => s(r.title),
  rowSubtitle: (r) => `${String(r.mode).toLowerCase().replace(/_/g, " ")}${r.bhk ? ` • ${r.bhk} BHK` : ""}`,
  owner: (r) => userOf((r.profile as R | null)?.user),
  publicUrl: (r) => `/flatmates/${r.slug}`,
  editPermission: "CATALOG_EDIT",
  fields: [
    { key: "title", label: "Title", type: "text", wide: true },
    { key: "status", label: "Status", type: "select", options: ["DRAFT", "ACTIVE", "PAUSED", "MATCHED", "EXPIRED", "ARCHIVED"] },
    { key: "spotsAvailable", label: "Spots available", type: "number" },
    { key: "cityName", label: "City", type: "text" },
    { key: "locality", label: "Locality", type: "text" },
    { key: "rent", label: "Rent (₹/month)", type: "number" },
    { key: "deposit", label: "Deposit (₹)", type: "number" },
    { key: "budgetMin", label: "Budget from (₹)", type: "number" },
    { key: "budgetMax", label: "Budget up to (₹)", type: "number" },
    { key: "description", label: "Description", type: "textarea" },
  ],
  facts: (r) => [
    ["Room type", s(r.roomType)],
    ["Property type", s(r.propertyType)],
    ["Available from", r.availableFrom ? String(r.availableFrom).slice(0, 10) : "—"],
    ["Expires", r.expiresAt ? String(r.expiresAt).slice(0, 10) : "—"],
    ["Created", String(r.createdAt).slice(0, 10)],
  ],
};

export const staysConfig: ResourceConfig = {
  path: "stays",
  photoKind: "stay",
  title: "Stays",
  singular: "Stay",
  icon: Hotel,
  subtitle: "Hotels, homestays, lodges and PGs. Open one to fix contact details or price, verify it, pause or archive it.",
  statuses: ["DRAFT", "PUBLISHED", "PAUSED", "ARCHIVED"],
  columns: [
    { label: "Location", render: (r) => [r.locality, r.cityName].filter(Boolean).join(", ") || "—" },
    { label: "From", render: (r) => rupees(r.minPrice) },
    { label: "Contact", render: (r) => <span className="font-mono text-[11px]">{s(r.phone)}</span> },
    { label: "Status", render: (r) => <span className="space-x-1"><StatusPill status={String(r.status)} />{r.isVerified ? <StatusPill status="Verified" tone="green" /> : null}</span> },
  ],
  rowTitle: (r) => s(r.name),
  rowSubtitle: (r) => String(r.type).toLowerCase().replace(/_/g, " "),
  owner: (r) => userOf(r.owner),
  publicUrl: (r) => `/stays/${r.slug}`,
  editPermission: "CATALOG_EDIT",
  fields: [
    { key: "name", label: "Name", type: "text" },
    { key: "status", label: "Status", type: "select", options: ["DRAFT", "PUBLISHED", "PAUSED", "ARCHIVED"] },
    { key: "tagline", label: "Tagline", type: "text", wide: true },
    { key: "phone", label: "Phone", type: "text" },
    { key: "whatsapp", label: "WhatsApp", type: "text" },
    { key: "email", label: "Email", type: "text" },
    { key: "minPrice", label: "Price from (₹/night)", type: "number" },
    { key: "starRating", label: "Star rating", type: "number" },
    { key: "isVerified", label: "Verified by Awasio", type: "boolean" },
    { key: "cityName", label: "City", type: "text" },
    { key: "locality", label: "Locality", type: "text" },
    { key: "pincode", label: "Pincode", type: "text" },
    { key: "address", label: "Address", type: "text", wide: true },
    { key: "description", label: "Description", type: "textarea" },
  ],
  facts: (r) => [
    ["Views", s(r.viewCount)],
    ["Booking clicks", s(r.bookingClicks)],
    ["Published", r.publishedAt ? String(r.publishedAt).slice(0, 10) : "—"],
    ["Created", String(r.createdAt).slice(0, 10)],
  ],
};

export const projectsConfig: ResourceConfig = {
  path: "projects",
  photoKind: "project",
  title: "New projects",
  singular: "Project",
  icon: Building2,
  subtitle: "Search all projects by name, developer, RERA, phone or city. Fix details and sales contacts, verify, feature or archive.",
  statuses: ["NEW_LAUNCH", "UNDER_CONSTRUCTION", "READY_TO_MOVE", "COMPLETED"],
  columns: [
    { label: "Location", render: (r) => [r.locality, r.cityName].filter(Boolean).join(", ") || "—" },
    { label: "Sales phone", render: (r) => <span className="font-mono text-[11px]">{s(r.salesPhone)}</span> },
    { label: "RERA", render: (r) => <StatusPill status={String(r.reraStatus)} /> },
    { label: "Stage", render: (r) => <span className="space-x-1"><StatusPill status={String(r.status)} tone="gray" />{r.isVerified ? <StatusPill status="Verified" tone="green" /> : null}{r.isFeatured ? <StatusPill status="Featured" tone="blue" /> : null}</span> },
  ],
  rowTitle: (r) => s(r.name),
  rowSubtitle: (r) => s(r.developerName),
  publicUrl: (r) => (r.isArchived ? null : `/new-projects/${r.slug}`),
  editPermission: "CATALOG_EDIT",
  fields: [
    { key: "name", label: "Project name", type: "text" },
    { key: "developerName", label: "Developer", type: "text" },
    { key: "status", label: "Stage", type: "select", options: ["NEW_LAUNCH", "UNDER_CONSTRUCTION", "READY_TO_MOVE", "COMPLETED"] },
    { key: "possessionDate", label: "Possession", type: "text" },
    { key: "reraId", label: "RERA number", type: "text" },
    { key: "reraStatus", label: "RERA status", type: "select", options: ["PENDING", "VERIFIED", "REJECTED"] },
    { key: "salesPhone", label: "Sales phone(s)", type: "text" },
    { key: "salesEmail", label: "Sales email", type: "text" },
    { key: "priceMin", label: "Price from (₹)", type: "number" },
    { key: "priceMax", label: "Price up to (₹)", type: "number" },
    { key: "pricePerSqFt", label: "Price per sq ft (₹)", type: "number" },
    { key: "totalUnits", label: "Total units", type: "number" },
    { key: "totalTowers", label: "Towers", type: "number" },
    { key: "cityName", label: "City", type: "text" },
    { key: "locality", label: "Locality", type: "text" },
    { key: "pincode", label: "Pincode", type: "text" },
    { key: "siteAddress", label: "Site address", type: "text", wide: true },
    { key: "isVerified", label: "Verified", type: "boolean" },
    { key: "isFeatured", label: "Featured", type: "boolean" },
    { key: "isArchived", label: "Archived (hidden from site)", type: "boolean" },
  ],
  facts: (r) => [
    ["Source", s(r.source)],
    ["Claimed by user", r.ownerId ? `#${r.ownerId}` : "—"],
    ["Created", String(r.createdAt).slice(0, 10)],
    ["Updated", String(r.updatedAt).slice(0, 10)],
  ],
};

export const localitiesConfig: ResourceConfig = {
  path: "localities",
  title: "Localities",
  singular: "Locality",
  icon: MapPin,
  subtitle: "Fix a locality's name, pincode or map position, or mark it popular. Search by #id, name or pincode.",
  columns: [
    { label: "City", render: (r) => { const c = r.city as { name?: string; state?: string } | null; return c ? `${c.name}${c.state ? `, ${c.state}` : ""}` : "—"; } },
    { label: "Pincode", render: (r) => <span className="font-mono">{s(r.pincode)}</span> },
    { label: "Map", render: (r) => (r.latitude != null ? "✓" : "—") },
    { label: "Popular", render: (r) => (r.isPopular ? "★" : "") },
  ],
  rowTitle: (r) => s(r.name),
  rowSubtitle: (r) => s((r.city as { name?: string } | null)?.name),
  editPermission: "CATALOG_EDIT",
  fields: [
    { key: "name", label: "Name", type: "text" },
    { key: "pincode", label: "Pincode", type: "text" },
    { key: "latitude", label: "Latitude", type: "number" },
    { key: "longitude", label: "Longitude", type: "number" },
    { key: "isPopular", label: "Popular", type: "boolean" },
  ],
  facts: (r) => [["Slug", s(r.slug)], ["City id", s(r.cityId)]],
};

export const citiesConfig: ResourceConfig = {
  path: "cities",
  title: "Cities",
  singular: "City",
  icon: MapPinned,
  subtitle: "Fix a city's name, state or map position, or mark it popular.",
  columns: [
    { label: "State", render: (r) => s(r.state) },
    { label: "Localities", render: (r) => s((r._count as { localities?: number } | null)?.localities) },
    { label: "Popular", render: (r) => (r.isPopular ? "★" : "") },
  ],
  rowTitle: (r) => s(r.name),
  rowSubtitle: (r) => s(r.countryCode),
  editPermission: "CATALOG_EDIT",
  fields: [
    { key: "name", label: "Name", type: "text" },
    { key: "state", label: "State", type: "text" },
    { key: "latitude", label: "Latitude", type: "number" },
    { key: "longitude", label: "Longitude", type: "number" },
    { key: "isPopular", label: "Popular", type: "boolean" },
  ],
  facts: (r) => [["Slug", s(r.slug)]],
};

const targetLabel = (r: R) => {
  const p = r.targetProperty as { id: number; title: string } | null;
  const u = r.targetUser as { id: number; name: string | null } | null;
  const pr = r.targetProject as { id: number; name: string } | null;
  if (p) return `Listing #${p.id}: ${p.title}`;
  if (pr) return `Project #${pr.id}: ${pr.name}`;
  if (u) return `User #${u.id}: ${u.name ?? ""}`;
  if (r.targetMessageId) return `Message #${r.targetMessageId}`;
  return "—";
};

export const reviewsConfig: ResourceConfig = {
  path: "reviews",
  title: "Reviews",
  singular: "Review",
  icon: MessageSquareQuote,
  subtitle: "Reviews written by users. Approve to publish, reject to hide, or fix wording that breaks the rules.",
  statuses: ["PENDING", "APPROVED", "REJECTED"],
  columns: [
    { label: "Rating", render: (r) => "★".repeat(Number(r.rating) || 0) },
    { label: "About", render: (r) => <span className="line-clamp-1">{targetLabel(r)}</span> },
    { label: "Status", render: (r) => <StatusPill status={String(r.status)} /> },
  ],
  rowTitle: (r) => (r.comment ? String(r.comment).slice(0, 80) : `${r.rating}★ review`),
  rowSubtitle: (r) => String(r.targetType).toLowerCase(),
  owner: (r) => userOf(r.author),
  editPermission: "DISPUTE_MANAGE",
  fields: [
    { key: "status", label: "Status", type: "select", options: ["PENDING", "APPROVED", "REJECTED"] },
    { key: "comment", label: "Comment", type: "textarea" },
  ],
  facts: (r) => [["About", targetLabel(r)], ["Rating", `${r.rating} / 5`], ["Written", String(r.createdAt).slice(0, 10)]],
};

export const reportsConfig: ResourceConfig = {
  path: "reports",
  title: "Reports",
  singular: "Report",
  icon: Flag,
  subtitle: "Things users reported (listings, users, messages). Open shows open and in-review; pick a status to see the rest.",
  statuses: ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"],
  columns: [
    { label: "About", render: (r) => <span className="line-clamp-1">{targetLabel(r)}</span> },
    { label: "Reported by", render: (r) => userOf(r.reporter)?.name ?? "—" },
    { label: "Status", render: (r) => <StatusPill status={String(r.status)} /> },
  ],
  rowTitle: (r) => s(r.reason),
  rowSubtitle: (r) => String(r.targetType).toLowerCase(),
  owner: (r) => userOf(r.reporter),
  editPermission: "DISPUTE_MANAGE",
  fields: [{ key: "status", label: "Status", type: "select", options: ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"] }],
  facts: (r) => [
    ["About", targetLabel(r)],
    ["Details", s(r.details)],
    ["Reported", String(r.createdAt).slice(0, 10)],
  ],
};
