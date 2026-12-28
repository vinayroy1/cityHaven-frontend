import type {
  InteriorPricingUnit,
  InteriorProfile,
  InteriorProject,
  MaterialCategory,
} from "@/types/interior.types";
import { formatMoneyShort } from "@/lib/money";
import { formatMoney, intlMobile, whatsappNumber } from "@/lib/money";
import { isCommercialProjectType } from "@/features/interiors/wizard/options";
import { DISPLAY_LOCALE } from "@/lib/locale";

export const humanize = (value?: string | null) =>
  (value ?? "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

/** Amount in the designer's currency (country of the profile); India output unchanged. */
export const inr = (n?: number | null, countryCode?: string | null) =>
  n == null || Number.isNaN(Number(n)) ? "" : formatMoney(Number(n), countryCode || "IN");

export const unitLabel = (unit?: InteriorPricingUnit | string | null) => {
  switch (unit) {
    case "PER_SQFT":
      return "/sq.ft";
    case "PER_ROOM":
      return "/room";
    case "PER_UNIT":
      return "/unit";
    case "PER_PROJECT":
      return "/project";
    case "FIXED_PRICE":
      return " fixed";
    case "CUSTOM_QUOTATION":
      return "";
    default:
      return unit ? ` ${humanize(unit).toLowerCase()}` : "";
  }
};

export const priceRange = (min?: number | null, max?: number | null, unit?: string | null, countryCode?: string | null) => {
  if (min == null && max == null) return "";
  const base =
    min != null && max != null && max > min ? `${inr(min, countryCode)} – ${inr(max, countryCode)}` : inr(min ?? max, countryCode);
  return `${base}${unitLabel(unit)}`;
};

export const nonEmpty = <T>(arr?: (T | null | undefined)[] | null): T[] =>
  (arr ?? []).filter((x): x is T => x != null && (typeof x !== "string" || x.trim() !== ""));

export const profileName = (p: InteriorProfile) =>
  p.businessName?.trim() || p.displayName?.trim() || p.fullName?.trim() || "Interior Designer";

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  BOARD: "Boards & Ply",
  SURFACE_FINISH: "Surface finishes",
  HARDWARE: "Hardware & fittings",
  COUNTERTOP: "Countertops",
  FLOORING: "Flooring",
  WALL_FINISH: "Wall finishes",
  LIGHTING: "Lighting",
  SANITARY: "Sanitary",
  OTHER: "Others",
};

export interface GalleryGroup {
  key: string;
  label: string;
  images: string[];
}

/** Room-wise galleries for a project, de-duplicated, with an "All" fallback. */
export function projectGalleries(project: InteriorProject): GalleryGroup[] {
  const groups: GalleryGroup[] = [];
  if (project.roomGalleriesV2?.length) {
    project.roomGalleriesV2.forEach((g, i) => {
      const images = nonEmpty(g.images);
      if (images.length)
        groups.push({ key: `${g.room}-${i}`, label: g.customLabel || humanize(g.room), images });
    });
  } else if (project.roomGalleries) {
    Object.entries(project.roomGalleries).forEach(([room, imgs]) => {
      const images = nonEmpty(imgs);
      if (images.length) groups.push({ key: room, label: humanize(room), images });
    });
  }
  const all = Array.from(
    new Set(
      nonEmpty([
        project.coverImage,
        ...(project.afterImages ?? []),
        ...(project.images ?? []),
        ...groups.flatMap((g) => g.images),
      ]),
    ),
  );
  return all.length ? [{ key: "ALL", label: "All", images: all }, ...groups] : groups;
}

/** "3 BHK · Whitefield · Modern" for homes; "Office · 2,500 sq.ft · Cyber City · Modern" for commercial work. */
export const projectMeta = (p: InteriorProject) => {
  const type = p.propertyType || p.projectCategory || "";
  const area = p.areaSqft ?? p.carpetAreaSqft;
  const head = isCommercialProjectType(type)
    ? [type, area ? `${area.toLocaleString(DISPLAY_LOCALE)} sq.ft` : ""]
    : [p.bhk || p.propertyConfig];
  return nonEmpty([...head, p.locality || p.cityName, p.designStyle]).join(" · ");
};

/** "₹12.5 L" in India; the studio's country's money elsewhere. */
export const projectBudget = (p: InteriorProject, countryCode?: string | null) =>
  p.budgetRange || (p.projectBudget ? formatMoneyShort(p.projectBudget, countryCode, { decimals: "trim" }) : "");

export const telHref = (phone?: string | null) => (phone ? `tel:${intlMobile(phone)}` : "");
export const waHref = (phone?: string | null, text?: string) =>
  phone
    ? `https://wa.me/${whatsappNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`
    : "";

/**
 * Years in practice, 0 when the owner gave none (then nothing is shown). A company can give years of experience,
 * a founding year or both: the longer one counts.
 */
export const experienceYearsOf = (p: Pick<InteriorProfile, "providerType" | "experienceYears" | "yearEstablished">): number => {
  const founded = p.providerType === "COMPANY" && p.yearEstablished ? new Date().getFullYear() - p.yearEstablished : 0;
  return Math.max(0, founded, p.experienceYears || 0);
};

/**
 * Self-reported projects completed, rounded down to a band ("100+"). Bands read as credible and
 * discourage exact made-up numbers. "" when not given or under 5.
 */
const PROJECT_BANDS = [1000, 500, 250, 100, 50, 25, 10, 5];
export const projectsBand = (n?: number | null): string => {
  const b = PROJECT_BANDS.find((x) => (n ?? 0) >= x);
  return b ? `${b}+` : "";
};
