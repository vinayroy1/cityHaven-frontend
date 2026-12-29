"use client";

import { CONTACT_PHONE_TEL } from "@/components/common/InfoPage";
import { ListOnAwasioSheet } from "@/components/common/ListOnAwasioSheet";
import { serverLogout } from "@/lib/auth/serverLogout";
import { clearListingDrafts } from "@/lib/auth/listingDrafts";
import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { CountrySwitcher } from "@/components/country/CountrySwitcher";
import { Ruler, Paintbrush,
  Home,
  Search,
  Plus,
  Heart,
  Menu,
  X,
  Key,
  Sparkles,
  BedDouble,
  Building2,
  MapPin,
  Users,
  TrendingUp,
  MapPinned,
  Coins,
  Calculator,
  User,
  LogOut,
  ShieldCheck,
  Info,
  CircleHelp,
  Shield,
  FileText,
  Mail,
  Phone,
  BookOpenText,
  Zap,
  Linkedin,
  Youtube,
  Hotel,
  Receipt,
  HardHat,
  PencilRuler,
  Flame,
} from "lucide-react";
import { SOCIAL_LINKS } from "@/constants/seo";
import { APP_CONFIG } from "@/constants/app-config";
import { ThemeToggle } from "./ThemeToggle";
import { useModalBackHandler } from "@/lib/navigation/useModalBackHandler";
import { useCreditsRefetchOnEvents } from "@/lib/creditsEvents";
import { useGetMyCreditsQuery, useGetCreditPlatformConfigQuery } from "@/features/contactVerify/api";
import { useMeQuery } from "@/features/auth/api";
import { formatCredits, useSignupBonus } from "@/features/contactVerify/useSignupBonus";
import { useGetLeadInboxSummaryQuery } from "@/features/leads/api";
import dynamic from "next/dynamic";
import { isListingFlowPath } from "@/lib/listingFormPath";
import { usePendingPath } from "./NavigationProgress";
import { Loader2 } from "lucide-react";
import { ACCOUNT_ITEMS, ACTIVITY_ITEMS, CUSTOMER_ITEMS, LISTING_ITEMS } from "@/components/dashboard/dashboardNav";
import { useBottomBarTaken } from "@/lib/navigation/bottomBar";
import { MyListingsMenuRows } from "@/components/myListings/MyListingsPanel";
import { useMyBusinessListings } from "@/components/myListings/useMyBusinessListings";
import { useCountryCode } from "@/lib/country/useCountry";
import { isPathOn } from "@/config/featurePages";

const CreditWalletModal = dynamic(
  () => import("@/components/billing/CreditWalletModal").then((m) => m.CreditWalletModal),
  { ssr: false }
);

interface UserProfile {
  name?: string;
  email?: string;
  mobileNumber?: string;
  role?: string;
  profileImage?: string | null;
}

// Routes where the bottom bar should be hidden (form steppers, auth flows): their fixed
// "Save & continue" bar sits where this nav does, and the nav would cover it.
// Listing flows hide it too: see isListingFlowPath and useOwnBottomBar.
/** Account pages worth a place in the phone menu; the rest are one tap away on the dashboard. */
const ACCOUNT_LINKS = [...CUSTOMER_ITEMS, ...ACTIVITY_ITEMS, ...ACCOUNT_ITEMS].filter((i) =>
  ["/dashboard/notifications", "/dashboard/enquiries", "/dashboard/profile", "/dashboard/settings"].includes(i.href),
);
const HIDDEN_ROUTES = ["/login", "/auth"];

interface CategoryLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const categoryLinks: CategoryLink[] = [
  { label: "Buy Homes", href: "/buy", icon: Home },
  { label: "Rent Properties", href: "/rent", icon: Key },
  { label: "PG & Co-living", href: "/pg", icon: BedDouble },
  { label: "Find Flatmates", href: "/flatmate", icon: Users },
  { label: "Hotels & Stays", href: "/stays", icon: Hotel },
  { label: "Interior Designers", href: "/interior-designers", icon: Paintbrush },
  { label: "Construction Companies", href: "/construction-companies", icon: HardHat },
  { label: "Architects & Naksha", href: "/architects", icon: PencilRuler },
  { label: "Pandit & Vastu", href: "/pandit-vastu", icon: Flame },
  { label: "Commercial", href: "/commercial", icon: Building2 },
  { label: "Plots & Land", href: "/plot", icon: MapPin },
  { label: "New Projects", href: "/new-projects", icon: Sparkles },
  { label: "Find Verified Agents", href: "/agents", icon: Users },
  { label: "Post Project (Builder)", href: "/post-project", icon: Building2 },
];

const resourceLinks = [
  { label: "Locality Guide", href: "/nearby", icon: MapPinned },
  { label: "Price Trends", href: "/price-trends", icon: TrendingUp },
  { label: "Home Loans", href: "/home-loans", icon: Coins },
  { label: "EMI Calculator", href: "/emi-calculator", icon: Calculator },
  { label: "Area Converter", href: "/area-converter", icon: Ruler },
  { label: "Pricing & Plans", href: "/pricing", icon: Sparkles },
  { label: "Blog & Guides", href: "/blog", icon: BookOpenText },
];

const companyAndSupportLinks = [
  { label: "About us", href: "/about", icon: Info },
  { label: "Help Centre", href: "/contact", icon: CircleHelp },
  { label: "Safety information", href: "/policies", icon: Shield },
  { label: "Privacy policy", href: "/privacy", icon: ShieldCheck },
  { label: "Terms & conditions", href: "/terms", icon: FileText },
  { label: "Search properties", href: "/buy", icon: Search },
  { label: "Saved properties", href: "/favorites", icon: Heart },
  { label: "Email support", href: "mailto:contact@awasio.com", icon: Mail },
  { label: "Call support", href: CONTACT_PHONE_TEL, icon: Phone },
];

export function MobileBottomNav() {
  // Links to features the site country doesn't offer are left out (country registry `features`).
  const siteCountry = useCountryCode();
  const offered = (item: { href: string }) => isPathOn(item.href, siteCountry);
  const pathname = usePathname();
  const barTaken = useBottomBarTaken();
  // Highlight the tapped tab immediately, before the new route has rendered.
  const pendingPath = usePendingPath();
  const [postSheetOpen, setPostSheetOpen] = React.useState(false);
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [creditModalOpen, setCreditModalOpen] = React.useState(false);
  const [isAuthed, setIsAuthed] = React.useState(false);
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);

  const { data: meData } = useMeQuery(undefined, { skip: !isAuthed });
  const activeProfileImage = meData?.profileImage ?? userProfile?.profileImage ?? null;
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [activeProfileImage]);

  const { data: creditsData, refetch: refetchCredits } = useGetMyCreditsQuery(undefined, { skip: !isAuthed, refetchOnMountOrArgChange: 60 });
  useCreditsRefetchOnEvents(refetchCredits, isAuthed);
  const { data: leadSummary } = useGetLeadInboxSummaryQuery(undefined, { skip: !isAuthed });
  const { listings: myBusinesses } = useMyBusinessListings({ enabled: isAuthed && drawerOpen });
  const newLeads = leadSummary?.total ?? 0;
  const { data: platformData } = useGetCreditPlatformConfigQuery();
  const signupBonus = useSignupBonus();
  const purchaseEnabled = platformData?.data?.flags?.find((f) => f.key === "CREDIT_PURCHASES_ENABLED")?.isEnabled ?? false;
  const creditBalance = creditsData?.data?.credits ?? (userProfile as any)?.credits ?? 0;

  const activeResourceLinks = React.useMemo(() => {
    return [
      { label: "Locality Guide", href: "/nearby", icon: MapPinned, onClick: undefined },
      { label: "Price Trends", href: "/price-trends", icon: TrendingUp, onClick: undefined },
      { label: "Home Loans", href: "/home-loans", icon: Coins, onClick: undefined },
      { label: "EMI Calculator", href: "/emi-calculator", icon: Calculator, onClick: undefined },
      { label: "Rent Agreement", href: "/rental-agreement", icon: FileText, onClick: undefined },
      { label: "Rent Receipt", href: "/rent-receipt", icon: Receipt, onClick: undefined },
      { label: "Area Converter", href: "/area-converter", icon: Ruler, onClick: undefined },
      purchaseEnabled
        ? { label: "Pricing & Plans", href: "/pricing", icon: Sparkles, onClick: undefined }
        : {
            label: `Credit Wallet (${creditBalance} Credits)`,
            href: "#credits",
            icon: Zap,
            onClick: () => {
              setDrawerOpen(false);
              setCreditModalOpen(true);
            },
          },
      { label: "Blog & Guides", href: "/blog", icon: BookOpenText, onClick: undefined },
    ];
  }, [purchaseEnabled, creditBalance]);

  // Check auth
  React.useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
      setIsAuthed(Boolean(token));
      try {
        const storedUser = localStorage.getItem(APP_CONFIG.AUTH.USER_KEY);
        if (storedUser) setUserProfile(JSON.parse(storedUser));
        else setUserProfile(null);
      } catch {
        setUserProfile(null);
      }
    };

    checkAuth();
    window.addEventListener("storage", checkAuth);
    window.addEventListener("auth-change", checkAuth);
    return () => {
      window.removeEventListener("storage", checkAuth);
      window.removeEventListener("auth-change", checkAuth);
    };
  }, []);

  // Close drawer on route change
  React.useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Lock background scroll when drawer is open
  React.useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  useModalBackHandler({
    isOpen: drawerOpen,
    onClose: () => setDrawerOpen(false),
    pushHistoryState: false,
    name: "MobileBottomNavDrawer",
  });

  // Let Next's Link own the navigation. Closing the portalled drawer in the
  // same click used to unmount the link before mobile browsers/production
  // builds had committed the route transition. onNavigate only runs for an
  // actual client-side navigation; deferring teardown keeps that transition
  // alive and also preserves modified-click/new-tab behaviour.
  const closeAfterNavigation = () => {
    window.requestAnimationFrame(() => setDrawerOpen(false));
  };

  // Hide on excluded full-screen paths
  const shouldHide = HIDDEN_ROUTES.some((route) => pathname?.startsWith(route)) || isListingFlowPath(pathname) || barTaken;
  if (shouldHide) return null;

  const activePath = pendingPath ?? pathname;
  const navigating = pendingPath !== null;
  const isHomeActive = activePath === "/";
  const isSearchActive = activePath?.startsWith("/propertySearch") || activePath?.startsWith("/search/") || ["/buy", "/rent", "/pg", "/flatmate", "/commercial", "/plot"].some((route) => activePath === route || activePath?.startsWith(`${route}/`));
  const isSavedActive = activePath === "/favorites" || activePath === "/dashboard/favorites";

  // Post opens a chooser of every listing type (property, hotel, flatmate, interiors, …).
  // Each landing page handles sign-in itself.
  const handlePostClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setPostSheetOpen(true);
  };

  const logout = () => {
    void serverLogout();
    localStorage.removeItem(APP_CONFIG.AUTH.TOKEN_KEY);
    localStorage.removeItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY);
    localStorage.removeItem(APP_CONFIG.AUTH.USER_KEY);
    clearListingDrafts();
    window.dispatchEvent(new Event("auth-change"));
    setIsAuthed(false);
    setUserProfile(null);
    setDrawerOpen(false);
    router.push("/");
  };

  return (
    <>
      {/* Spacer at document end to prevent bottom content from being covered by fixed nav */}
      <div
        data-mobile-bottom-spacer="true"
        className="h-[calc(6rem+env(safe-area-inset-bottom,0px))] w-full pointer-events-none block lg:hidden"
        aria-hidden="true"
      />

      {/* =========================================================================
          PERSISTENT MOBILE BOTTOM NAVIGATION BAR (iOS / Android Ergonomics)
          ========================================================================= */}
      <nav
        aria-label="Mobile Navigation Bar"
        style={{
          transform: "translate3d(0, 0, 0)",
          WebkitTransform: "translate3d(0, 0, 0)",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
        className="fixed bottom-0 inset-x-0 z-40 block lg:hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-xl shadow-[0_-8px_24px_rgba(0,0,0,0.06)] dark:border-slate-800/80 dark:bg-slate-950/95 dark:shadow-[0_-8px_24px_rgba(0,0,0,0.4)] pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="grid grid-cols-5 items-center justify-around h-16 max-w-md mx-auto px-2">
          {/* TAB 1: HOME */}
          <Link
            href="/"
            prefetch={false}
            className={`flex flex-col items-center justify-center py-1 transition-[color,transform] duration-100 active:scale-90 group ${
              isHomeActive
                ? "text-rose-600 dark:text-rose-400 font-bold"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 font-medium"
            }`}
          >
            <div className="relative">
              {navigating && isHomeActive ? (
                <Loader2 aria-hidden className="h-5 w-5 animate-spin stroke-[2.4]" />
              ) : (
                <Home
                  className={`h-5 w-5 transition-transform duration-200 ${
                    isHomeActive ? "scale-110 stroke-[2.4]" : "group-hover:scale-105"
                  }`}
                />
              )}
              {isHomeActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-rose-600 dark:bg-rose-400" />
              )}
            </div>
            <span className="text-[11px] mt-1 tracking-tight">Home</span>
          </Link>

          {/* TAB 2: SEARCH */}
          <Link
            href="/buy"
            prefetch={false}
            className={`flex flex-col items-center justify-center py-1 transition-[color,transform] duration-100 active:scale-90 group ${
              isSearchActive
                ? "text-rose-600 dark:text-rose-400 font-bold"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 font-medium"
            }`}
          >
            <div className="relative">
              {navigating && isSearchActive ? (
                <Loader2 aria-hidden className="h-5 w-5 animate-spin stroke-[2.4]" />
              ) : (
                <Search
                  className={`h-5 w-5 transition-transform duration-200 ${
                    isSearchActive ? "scale-110 stroke-[2.4]" : "group-hover:scale-105"
                  }`}
                />
              )}
              {isSearchActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-rose-600 dark:bg-rose-400" />
              )}
            </div>
            <span className="text-[11px] mt-1 tracking-tight">Search</span>
          </Link>

          {/* TAB 3: POST PROPERTY (Center Elevated Accent CTA) */}
          <div className="relative flex flex-col items-center justify-center -top-3">
            <button
              type="button"
              onClick={handlePostClick}
              aria-label="Post a listing"
              aria-haspopup="dialog"
              className="flex items-center justify-center h-12 w-12 rounded-full bg-gradient-to-tr from-rose-600 via-rose-500 to-pink-500 text-white shadow-lg shadow-rose-500/35 ring-4 ring-white dark:ring-slate-950 transition-all duration-200 active:scale-90 hover:scale-105 hover:shadow-rose-500/50"
            >
              <Plus className="h-6 w-6 stroke-[2.6]" />
            </button>
            <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200 mt-0.5 tracking-tight">
              Post
            </span>
          </div>

          <ListOnAwasioSheet open={postSheetOpen} onOpenChange={setPostSheetOpen} />

          {/* TAB 4: SAVED / FAVORITES */}
          <Link
            href="/favorites"
            prefetch={false}
            className={`flex flex-col items-center justify-center py-1 transition-[color,transform] duration-100 active:scale-90 group ${
              isSavedActive
                ? "text-rose-600 dark:text-rose-400 font-bold"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 font-medium"
            }`}
          >
            <div className="relative">
              {navigating && isSavedActive ? (
                <Loader2 aria-hidden className="h-5 w-5 animate-spin stroke-[2.4]" />
              ) : (
                <Heart
                  className={`h-5 w-5 transition-transform duration-200 ${
                    isSavedActive ? "scale-110 stroke-[2.4] fill-rose-600/20 dark:fill-rose-400/20" : "group-hover:scale-105"
                  }`}
                />
              )}
              {isSavedActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-rose-600 dark:bg-rose-400" />
              )}
            </div>
            <span className="text-[11px] mt-1 tracking-tight">Saved</span>
          </Link>

          {/* TAB 5: MENU / MORE DRAWER TRIGGER */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className={`flex flex-col items-center justify-center py-1 transition-[color,transform] duration-100 active:scale-90 group ${
              drawerOpen
                ? "text-rose-600 dark:text-rose-400 font-bold"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 font-medium"
            }`}
          >
            <div className="relative">
              <Menu
                className={`h-5 w-5 transition-transform duration-200 ${
                  drawerOpen ? "scale-110 stroke-[2.4]" : "group-hover:scale-105"
                }`}
              />
            </div>
            <span className="text-[11px] mt-1 tracking-tight">Menu</span>
          </button>
        </div>
      </nav>

      {/* =========================================================================
          SLIDE-UP FULL MENU SHEET (Accessible from Tab 5)
          ========================================================================= */}
      {drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />

            {/* Bottom Sheet */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation Menu"
              className="fixed inset-x-0 bottom-0 z-[101] flex max-h-[85vh] max-h-[85dvh] w-full flex-col rounded-t-3xl border-t border-slate-200/90 bg-white shadow-2xl transition-transform duration-300 animate-in slide-in-from-bottom dark:border-slate-800 dark:bg-slate-950 lg:hidden pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
            >
              {/* Grab Handle & Sheet Header */}
              <div className="flex flex-col items-center border-b border-slate-100 px-5 pb-3 pt-3 dark:border-slate-800/80">
                <div className="mb-2.5 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
                <div className="flex w-full items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Explore Awasio
                    </span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 dark:bg-rose-950/80 dark:text-rose-300">
                      Verified
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Sheet Content Scroll Area */}
              <div className="overflow-y-auto px-5 py-4 space-y-5">
                {/* Auth / Account Quick Header Card */}
                {isAuthed ? (
                  <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50 to-slate-100/60 p-3.5 dark:border-slate-800 dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-900/60">
                    {/* Name on top, actions on their own row: three pills never fit beside the name on a phone. */}
                    <div className="flex flex-col gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden bg-gradient-to-tr from-rose-600 to-pink-500 text-sm font-bold text-white shadow-sm">
                          {activeProfileImage && !avatarFailed ? (
                            <img
                              src={activeProfileImage}
                              alt={userProfile?.name || meData?.name || "User"}
                              className="h-full w-full object-cover"
                              onError={() => setAvatarFailed(true)}
                            />
                          ) : (
                            <span>
                              {(meData?.name || userProfile?.name)
                                ? (meData?.name || userProfile?.name)!.charAt(0).toUpperCase()
                                : "U"}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                            {meData?.name || userProfile?.name || "Verified Member"}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {meData?.email || userProfile?.email || meData?.mobileNumber || userProfile?.mobileNumber || "Member"}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerOpen(false);
                            setCreditModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-900 shadow-2xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          <Zap className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          <span>{creditBalance} Credits</span>
                        </button>
                        <Link
                          href="/dashboard/leads"
                          prefetch={true}
                          onNavigate={closeAfterNavigation}
                          className="relative rounded-full border border-slate-300 bg-white px-3 py-2.5 text-center text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          Leads
                          {newLeads > 0 && (
                            <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
                              {newLeads > 99 ? "99+" : newLeads}
                            </span>
                          )}
                        </Link>
                        <Link
                          href="/dashboard"
                          prefetch={true}
                          onNavigate={closeAfterNavigation}
                          className="rounded-full border border-slate-300 bg-white px-3 py-2.5 text-center text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          Dashboard
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5 dark:border-rose-950 dark:bg-rose-950/30">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Sign in for full access
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Unlock owner contacts &amp; manage properties
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          setCreditModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <Zap className="h-3 w-3 fill-amber-500 text-amber-500" />
                        <span>{signupBonus > 0 ? `${formatCredits(signupBonus)} Free Credits` : "Credits"}</span>
                      </button>
                      <Link
                        href={`/login?redirect=${encodeURIComponent(pathname || "/")}`}
                        onNavigate={closeAfterNavigation}
                        className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-rose-700 transition"
                      >
                        <User className="h-3.5 w-3.5" />
                        <span>Login / Sign up</span>
                      </Link>
                    </div>
                  </div>
                )}

                {isAuthed && (
                  <div>
                    <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">My account</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {[...LISTING_ITEMS, ...ACCOUNT_LINKS].filter((i) => !i.feature || offered({ href: i.feature })).map(({ label, href, icon: Icon }) => (
                        <Link
                          key={href}
                          href={href}
                          prefetch={true}
                          onNavigate={closeAfterNavigation}
                          className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-rose-600" aria-hidden /> {label}
                        </Link>
                      ))}
                    </div>
                    <div className="mt-2">
                      <MyListingsMenuRows listings={myBusinesses} onNavigate={closeAfterNavigation} />
                    </div>
                  </div>
                )}

                {/* Portal country — whole site follows it */}
                <div>
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Country
                  </p>
                  <CountrySwitcher className="mt-2" />
                </div>

                {/* Explore Categories */}
                <div>
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Property Categories
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {categoryLinks.filter(offered).map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onNavigate={closeAfterNavigation}
                          className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs font-semibold text-slate-700 hover:border-slate-200 hover:bg-slate-100/80 dark:border-slate-850 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-slate-800 dark:hover:bg-slate-850 transition"
                        >
                          <Icon className="h-4 w-4 text-rose-500 shrink-0" />
                          <span className="truncate">{item.label}</span>
                          {item.badge && (
                            <span className="ml-auto rounded-md bg-amber-100 px-1 py-0.2 text-[9px] font-extrabold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Resources & Tools */}
                <div>
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Calculators &amp; Advisory
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    {activeResourceLinks.filter(offered).map((item) => {
                      const Icon = item.icon;
                      if (item.onClick) {
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={item.onClick}
                            className="flex w-full min-w-0 items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900 transition"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Icon className="h-4 w-4 shrink-0 text-amber-500 fill-amber-500/20" />
                              <span className="truncate font-semibold text-amber-900 dark:text-amber-200">{item.label}</span>
                            </div>
                          </button>
                        );
                      }
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onNavigate={closeAfterNavigation}
                          className="flex min-w-0 items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900 transition"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                            <span className="truncate">{item.label}</span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Company, support and legal links moved from the mobile footer. */}
                <div>
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Awasio &amp; Support
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    {companyAndSupportLinks.filter(offered).map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={item.href.startsWith("mailto:") || item.href.startsWith("tel:") ? () => setDrawerOpen(false) : undefined}
                          onNavigate={closeAfterNavigation}
                          className="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Official Social Media Channels */}
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/60 dark:bg-slate-900/40">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Follow Awasio
                  </p>
                  <div className="flex items-center gap-2">
                    <a
                      href={SOCIAL_LINKS.linkedin.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:text-[#0A66C2] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Linkedin className="h-3.5 w-3.5 text-[#0A66C2]" />
                      <span>LinkedIn</span>
                    </a>
                    <a
                      href={SOCIAL_LINKS.x.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:text-black dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-white"
                    >
                      <svg className="h-3 w-3 fill-current" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                      <span>X</span>
                    </a>
                    <a
                      href={SOCIAL_LINKS.youtube.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:text-[#FF0000] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Youtube className="h-3.5 w-3.5 text-[#FF0000]" />
                      <span>YouTube</span>
                    </a>
                  </div>
                </div>

                {/* Account / Settings Footer inside drawer */}
                <div className="border-t border-slate-100 pt-3 dark:border-slate-850 space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Display Theme
                    </span>
                    <ThemeToggle />
                  </div>

                  {isAuthed && (
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Log Out of Awasio</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Credit Wallet & Rewards Modal */}
      {creditModalOpen && (
        <CreditWalletModal
          isOpen={creditModalOpen}
          onClose={() => setCreditModalOpen(false)}
          userProfile={userProfile}
        />
      )}
    </>
  );
}
