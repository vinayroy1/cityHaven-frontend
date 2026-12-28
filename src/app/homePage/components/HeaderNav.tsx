"use client";

import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ListOnAwasioSheet } from "@/components/common/ListOnAwasioSheet";
import { serverLogout } from "@/lib/auth/serverLogout";
import { clearListingDrafts } from "@/lib/auth/listingDrafts";
import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePendingPath } from "@/components/common/NavigationProgress";
import { Ruler,
  Building2,
  Calculator,
  ChevronDown,
  CircleHelp,
  Coins,
  CreditCard,
  FileText,
  Heart,
  Home,
  Info,
  Key,
  LayoutDashboard,
  Inbox,
  LogOut,
  MapPin,
  Send,
  MessageSquare,
  Paintbrush,
  Hotel,
  PlusCircle,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Users,
  BedDouble,
  Zap,
  HardHat,
  PencilRuler,
  Flame,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app-config";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { useModalBackHandler } from "@/lib/navigation/useModalBackHandler";
import { useCreditsRefetchOnEvents } from "@/lib/creditsEvents";
import { useGetMyCreditsQuery, useGetCreditPlatformConfigQuery } from "@/features/contactVerify/api";
import dynamic from "next/dynamic";
import { CountrySwitcher } from "@/components/country/CountrySwitcher";
import { useCountryCode } from "@/lib/country/useCountry";
import { isPathOn } from "@/config/featurePages";
import { useMeQuery } from "@/features/auth/api";
import { useGetLeadInboxSummaryQuery } from "@/features/leads/api";
import { useMyBusinessListings } from "@/components/myListings/useMyBusinessListings";
import { MyListingsMenuRows } from "@/components/myListings/MyListingsPanel";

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

const noopSubscribe = () => () => {};

const primaryNavLinks = [
  { label: "Buy", href: "/buy", icon: Home },
  { label: "Rent", href: "/rent", icon: Key },
  { label: "New Projects", href: "/new-projects", icon: Sparkles },
  { label: "Interiors", href: "/interior-designers", icon: Paintbrush },
  // Lower-priority links collapse into "More" on narrower desktops so the bar never overflows.
  { label: "PG / Coliving", href: "/pg", icon: BedDouble, xlOnly: true },
  { label: "Commercial", href: "/commercial", icon: Building2, xxlOnly: true },
  { label: "Plans", href: "/pricing", icon: CreditCard, badge: "PRO" },
];

const emiCalculatorLinks = [
  {
    label: "EMI Calculator",
    href: "/emi-calculator",
    icon: Calculator,
    desc: "Calculate loan EMI, interest breakdown & tenure",
    badge: "Popular",
  },
  {
    label: "Home Loans",
    href: "/home-loans",
    icon: Coins,
    desc: "Compare lowest interest rates from top banks",
    badge: "Low Rates",
  },
];

const propertyExploreLinks = [
  { label: "PG & Co-living", href: "/pg", icon: BedDouble, desc: "Verified hostels & coliving spaces" },
  { label: "Commercial", href: "/commercial", icon: Building2, desc: "Offices, shops & commercial spaces" },
  { label: "Plots & Land", href: "/plot", icon: MapPin, desc: "Residential & commercial plots" },
  { label: "Find Flatmates", href: "/flatmate", icon: Users, desc: "Find verified roommates nearby" },
  { label: "Find Agents", href: "/agents", icon: ShieldCheck, desc: "Connect with verified local brokers" },
  { label: "Price Trends", href: "/price-trends", icon: TrendingUp, desc: "Locality price index & appreciation rates" },
  { label: "Post Project (Builder)", href: "/post-project", icon: Building2, desc: "List new residential & commercial projects" },
];

const homeServiceLinks = [
  { label: "Interior Designers", href: "/interior-designers", icon: Paintbrush, desc: "Architects, modular experts & decor firms" },
  { label: "Construction Companies", href: "/construction-companies", icon: HardHat, desc: "Builders & contractors to build your house" },
  { label: "Architects & Naksha", href: "/architects", icon: PencilRuler, desc: "House plans, 3D elevation & map approval" },
  { label: "Pandit & Vastu", href: "/pandit-vastu", icon: Flame, desc: "Griha pravesh, puja & vastu consultants" },
  { label: "Hotels & Stays", href: "/stays", icon: Hotel, desc: "Hotels, guest houses, homestays & dharamshalas" },
  { label: "Locality Guide", href: "/nearby", icon: MapPin, desc: "Metro, hospitals & schools near any locality" },
  { label: "Area Converter", href: "/area-converter", icon: Ruler, desc: "Sq ft, sq m, sq yd, acre & hectare" },
];

const categoryExploreLinks = [...propertyExploreLinks, ...homeServiceLinks];

const companySupportLinks = [
  { label: "About Us", href: "/about", icon: Info },
  { label: "Help Centre & Contact", href: "/contact", icon: CircleHelp },
  { label: "Community Forum", href: "/community", icon: MessageSquare },
  { label: "Property Guides", href: "/blog", icon: FileText },
  { label: "Safety & Policies", href: "/policies", icon: Shield },
  { label: "Privacy Policy", href: "/privacy", icon: ShieldCheck },
  { label: "Terms of Service", href: "/terms", icon: FileText },
];

interface HeaderNavProps {
  isMobileHidden?: boolean;
  hideOnPhone?: boolean;
}

export function HeaderNav({ isMobileHidden = false, hideOnPhone = false }: HeaderNavProps = {}) {
  const pathname = usePathname();
  // Links to features the site country doesn't offer are left out (country registry `features`).
  const siteCountry = useCountryCode();
  const offered = (item: { href: string }) => isPathOn(item.href, siteCountry);
  const pendingPath = usePendingPath();
  const router = useRouter();
  const [listSheetOpen, setListSheetOpen] = React.useState(false);
  const [isAuthed, setIsAuthed] = React.useState(false);
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [moreNavOpen, setMoreNavOpen] = React.useState(false);
  const [businessOpen, setBusinessOpen] = React.useState(false);
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [currentSearch, setCurrentSearch] = React.useState("");
  const [creditModalOpen, setCreditModalOpen] = React.useState(false);
  const accountRef = React.useRef<HTMLDivElement | null>(null);
  const moreNavRef = React.useRef<HTMLDivElement | null>(null);

  const { data: meData } = useMeQuery(undefined, { skip: !isAuthed });
  const activeProfileImage = meData?.profileImage ?? userProfile?.profileImage ?? null;
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [activeProfileImage]);

  const { data: creditsData, refetch: refetchCredits } = useGetMyCreditsQuery(undefined, { skip: !isAuthed, refetchOnMountOrArgChange: 60 });
  useCreditsRefetchOnEvents(refetchCredits, isAuthed);
  const { data: leadSummary } = useGetLeadInboxSummaryQuery(undefined, { skip: !isAuthed });
  const newLeads = leadSummary?.total ?? 0;
  // Asked for only when the menu is opened, so ordinary page views cost nothing.
  const { listings: myBusinesses } = useMyBusinessListings({ enabled: isAuthed && accountOpen });
  const { data: platformData } = useGetCreditPlatformConfigQuery();
  // The flag comes from a client-side query; it can already be cached on the first client render
  // (after a client navigation) while the server rendered without it. Gate it on hydration so the
  // first client render always matches the server HTML (avoids a hydration mismatch in the nav).
  const hydrated = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const purchaseEnabled =
    hydrated && (platformData?.data?.flags?.find((f) => f.key === "CREDIT_PURCHASES_ENABLED")?.isEnabled ?? false);
  const creditBalance = creditsData?.data?.credits ?? (userProfile as any)?.credits ?? 0;

  useModalBackHandler({
    isOpen: accountOpen,
    onClose: () => setAccountOpen(false),
    pushHistoryState: false,
    name: "HeaderNavAccountDropdown",
  });

  useModalBackHandler({
    isOpen: moreNavOpen,
    onClose: () => setMoreNavOpen(false),
    pushHistoryState: false,
    name: "HeaderNavMoreDropdown",
  });

  const loginHref = `/login?redirect=${encodeURIComponent(pathname || "/")}`;

  // Check auth and user info on mount & events
  React.useEffect(() => {
    setMounted(true);
    setCurrentSearch(window.location.search);
    const checkAuth = () => {
      const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
      const authed = Boolean(token);
      setIsAuthed(authed);
      try {
        const storedUser = localStorage.getItem(APP_CONFIG.AUTH.USER_KEY);
        if (storedUser) {
          setUserProfile(JSON.parse(storedUser));
        } else {
          setUserProfile(null);
        }
      } catch {
        setUserProfile(null);
      }
      // RTK Query automatically runs when isAuthed transitions to true
    };

    checkAuth();
    window.addEventListener("storage", checkAuth);
    window.addEventListener("auth-change", checkAuth);
    return () => {
      window.removeEventListener("storage", checkAuth);
      window.removeEventListener("auth-change", checkAuth);
    };
  }, []);

  // Handle scroll effect
  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close account and more dropdowns when clicking outside
  React.useEffect(() => {
    if (!accountOpen && !moreNavOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountOpen && accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
      if (moreNavOpen && moreNavRef.current && !moreNavRef.current.contains(event.target as Node)) {
        setMoreNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [accountOpen, moreNavOpen]);

  const logout = () => {
    void serverLogout();
    localStorage.removeItem(APP_CONFIG.AUTH.TOKEN_KEY);
    localStorage.removeItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY);
    localStorage.removeItem(APP_CONFIG.AUTH.USER_KEY);
    clearListingDrafts();
    window.dispatchEvent(new Event("auth-change"));
    setIsAuthed(false);
    setUserProfile(null);
    setAccountOpen(false);
    router.push("/");
  };

  const closeMenusAfterNavigation = () => {
    window.requestAnimationFrame(() => {
      setMoreNavOpen(false);
      setAccountOpen(false);
    });
  };

  // Keep active route indicator in sync with URL search params after navigation
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentSearch(window.location.search);
    }
  }, [pathname]);

  const isLinkActive = (href: string) => {
    if (href.includes("?")) {
      const [path, query] = href.split("?");
      if (!mounted) {
        return false;
      }
      return pathname === path && currentSearch.includes(query);
    }
    // Highlight the clicked link immediately, before the new route has rendered.
    const activePath = pendingPath ?? pathname;
    return activePath === href || (href !== "/" && activePath.startsWith(href));
  };

  type AccountItem = { label: string; href: string; icon: React.ComponentType<{ className?: string }>; badge: string | null; onClick?: () => void };
  /** Shown as three tiles at the top of the account menu. */
  const accountQuickItems: AccountItem[] = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, badge: null },
    { label: "Leads", href: "/dashboard/leads", icon: Inbox, badge: newLeads > 0 ? (newLeads > 99 ? "99+" : String(newLeads)) : null },
    { label: "Saved", href: "/favorites", icon: Heart, badge: null },
  ];
  const accountMenuGroups: { title: string; collapsible?: boolean; items: AccountItem[] }[] = [
    {
      title: "My listings",
      items: [
        { label: "Properties", href: "/dashboard/properties", icon: Building2, badge: null },
        { label: "Flatmates", href: "/dashboard/flatmates", icon: Users, badge: null },
        { label: "Hotels & Stays", href: "/dashboard/stays", icon: Hotel, badge: null },
      ],
    },
    {
      title: "Business profiles",
      collapsible: true,
      items: [
        { label: "Interior Designer", href: "/dashboard/interior-profile", icon: Paintbrush, badge: null },
        { label: "Construction Business", href: "/dashboard/construction-profile", icon: HardHat, badge: null },
        { label: "Architect & Naksha", href: "/dashboard/architect-profile", icon: PencilRuler, badge: null },
        { label: "Pandit & Vastu", href: "/dashboard/pandit-profile", icon: Flame, badge: null },
        { label: "Organization", href: "/dashboard/organization", icon: ShieldCheck, badge: null },
      ],
    },
    {
      title: "Account",
      items: [
        purchaseEnabled
          ? { label: "Pricing & Plans", href: "/pricing", icon: CreditCard, badge: "PRO" }
          : { label: `Credits Wallet (${creditBalance})`, href: "#credits", icon: Zap, badge: "⚡ Free", onClick: () => setCreditModalOpen(true) },
        { label: "Messages", href: "/dashboard/messages", icon: MessageSquare, badge: null },
        { label: "My enquiries", href: "/dashboard/enquiries", icon: Send, badge: null },
        { label: "Edit my details", href: "/dashboard/profile", icon: User, badge: null },
        { label: "Settings", href: "/dashboard/settings", icon: Settings, badge: null },
        { label: "EMI Calculator", href: "/emi-calculator", icon: Calculator, badge: null },
        { label: "Help & Support", href: "/contact", icon: CircleHelp, badge: null },
      ],
    },
  ];

  const userDisplayName =
    meData?.name ||
    userProfile?.name ||
    meData?.email?.split("@")[0] ||
    userProfile?.email?.split("@")[0] ||
    meData?.mobileNumber ||
    userProfile?.mobileNumber ||
    "Account";

  const userInitials =
    (meData?.name || userProfile?.name)
      ?.split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() ||
    userDisplayName[0]?.toUpperCase() ||
    "U";

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${hideOnPhone ? "hidden sm:block" : ""} ${
        isMobileHidden
          ? "-translate-y-full pointer-events-none lg:translate-y-0 lg:pointer-events-auto"
          : "translate-y-0"
      } ${
        isScrolled
          ? "border-b border-slate-200/80 bg-white/90 shadow-md shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/90 dark:shadow-black/20"
          : "border-b border-slate-200/50 bg-white/75 backdrop-blur-md dark:border-slate-800/50 dark:bg-slate-950/75"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 lg:gap-4 px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex-nowrap">
        {/* Brand Logo */}
        <div className="flex shrink-0 items-center">
          <BrandLogo size="md" href="/" />
        </div>

        {/* Center Desktop Navigation - Guaranteed Single Line */}
        <nav className="hidden shrink-0 items-center gap-0.5 rounded-full border border-slate-200/70 bg-slate-100/60 p-1 backdrop-blur-md dark:border-slate-800/70 dark:bg-slate-900/60 lg:flex">
          {primaryNavLinks
            .filter((link) => (link.href !== "/pricing" || purchaseEnabled) && offered(link))
            .map((link) => {
            const active = isLinkActive(link.href);
            return (
              <Link
                key={link.label}
                href={link.href}
                prefetch={false}
                className={`relative items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-200 ${
                  "xxlOnly" in link && link.xxlOnly
                    ? "hidden 2xl:flex"
                    : "xlOnly" in link && link.xlOnly
                      ? "hidden xl:flex"
                      : "flex"
                } ${
                  active
                    ? "bg-white text-rose-600 shadow-xs dark:bg-slate-800 dark:text-rose-400"
                    : "text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/60"
                }`}
              >
                <span>{link.label}</span>
                {"badge" in link && Boolean(link.badge) && (
                  <span className="rounded-full bg-rose-500/10 px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider text-rose-600 dark:bg-rose-400/15 dark:text-rose-300">
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}

          {/* More Categories & Portals Dropdown */}
          <div className="relative" ref={moreNavRef}>
            <button
              type="button"
              onClick={() => {
                setMoreNavOpen((open) => !open);
                setAccountOpen(false);
              }}
              className={`flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                moreNavOpen ||
                categoryExploreLinks.some((l) => isLinkActive(l.href)) ||
                companySupportLinks.some((l) => isLinkActive(l.href)) ||
                emiCalculatorLinks.some((l) => isLinkActive(l.href))
                  ? "bg-white text-rose-600 shadow-xs dark:bg-slate-800 dark:text-rose-400"
                  : "text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/60"
              }`}
              aria-label="More Portals and Pages Menu"
              aria-expanded={moreNavOpen}
            >
              <span>More</span>
              <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${moreNavOpen ? "rotate-180" : ""}`} />
            </button>

            {moreNavOpen && (
              <div className="absolute right-0 top-10 z-50 w-[800px] max-w-[calc(100vw-32px)] origin-top-right rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 dark:border-slate-800 dark:bg-slate-950/95">
                <div className="grid grid-cols-3 gap-3">
                  {/* Section 1: Explore Portals */}
                  <div>
                    <div className="px-2 py-1 mb-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Explore Properties
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      {propertyExploreLinks.filter(offered).map((item) => {
                        const Icon = item.icon;
                        const active = isLinkActive(item.href);
                        return (
                          <Link
                            key={item.label}
                            href={item.href}
                            prefetch={false}
                            onNavigate={closeMenusAfterNavigation}
                            className={`flex items-start gap-2.5 rounded-xl p-2 transition-all ${
                              active
                                ? "bg-rose-50/80 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                                : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-900"
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300"
                                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-semibold block leading-tight">{item.label}</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {item.desc}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 1b: Home services & tools */}
                  <div>
                    <div className="px-2 py-1 mb-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Home Services & Tools
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      {homeServiceLinks.filter(offered).map((item) => {
                        const Icon = item.icon;
                        const active = isLinkActive(item.href);
                        return (
                          <Link
                            key={item.label}
                            href={item.href}
                            prefetch={false}
                            onNavigate={closeMenusAfterNavigation}
                            className={`flex items-start gap-2.5 rounded-xl p-2 transition-all ${
                              active
                                ? "bg-rose-50/80 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                                : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-900"
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300"
                                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-semibold block leading-tight">{item.label}</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {item.desc}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 2: EMI & Calculators */}
                  <div>
                    <div className="px-2 py-1 mb-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        EMI & Loan Calculators
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      {emiCalculatorLinks.filter(offered).map((item) => {
                        const Icon = item.icon;
                        const active = isLinkActive(item.href);
                        return (
                          <Link
                            key={item.label}
                            href={item.href}
                            prefetch={false}
                            onNavigate={closeMenusAfterNavigation}
                            className={`flex items-start gap-2.5 rounded-xl p-2 transition-all ${
                              active
                                ? "bg-rose-50/80 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                                : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-900"
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300"
                                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold leading-tight">{item.label}</span>
                                {item.badge && (
                                  <span className="rounded-full bg-rose-500/10 px-1 py-0.2 text-[8px] font-extrabold uppercase text-rose-600 dark:bg-rose-400/15 dark:text-rose-300">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {item.desc}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Section 3: Company & Support Bar */}
                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="px-2 py-0.5 mb-1.5 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Company & Support
                    </span>
                    <Link
                      href="/contact"
                      prefetch={false}
                      onNavigate={closeMenusAfterNavigation}
                      className="text-[10px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      Need help? Contact us →
                    </Link>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {companySupportLinks.filter(offered).map((item) => {
                      const Icon = item.icon;
                      const active = isLinkActive(item.href);
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          prefetch={false}
                          onNavigate={closeMenusAfterNavigation}
                          className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                            active
                              ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                          }`}
                        >
                          <Icon className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Right Side CTAs & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5" ref={accountRef}>
          <CountrySwitcher compact className="hidden lg:inline-flex" />
          <Link
            href="/post-property-free"
            prefetch={false}
            aria-haspopup="dialog"
            onClick={(e) => {
              // Opens the chooser of every listing type; the link is the no-JS fallback.
              e.preventDefault();
              setListSheetOpen(true);
            }}
            className="group relative inline-flex shrink-0 items-center gap-1.5 sm:gap-2 overflow-hidden rounded-full bg-gradient-to-r from-rose-600 via-pink-600 to-rose-600 bg-[length:200%_auto] px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-bold text-white shadow-md shadow-rose-600/20 transition-all duration-300 hover:bg-right hover:shadow-lg hover:shadow-rose-600/30 hover:-translate-y-0.5 active:translate-y-0"
          >
            <PlusCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-200 group-hover:rotate-90 shrink-0" />
            <span className="whitespace-nowrap">
              List Free
            </span>
          </Link>
          <ListOnAwasioSheet open={listSheetOpen} onOpenChange={setListSheetOpen} />


          {/* Saved Properties Heart Icon (Visible on sm+ screens, available in mobile drawer) */}
          <Link
            href="/favorites"
            prefetch={false}
            className="group relative hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-600 shadow-2xs backdrop-blur-sm transition-all duration-200 hover:border-rose-300 hover:bg-rose-50/60 hover:text-rose-600 active:scale-95 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-rose-900/50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            aria-label="Saved properties"
            title="Saved properties"
          >
            <Heart className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
          </Link>

          {/* Theme Toggle (Visible on sm+ screens, available in mobile drawer) */}
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {/* Notifications bell (logged in only) */}
          {isAuthed && <NotificationBell />}

          {/* Sleek Floating Credit Badge Pill */}
          {isAuthed ? (
            <button
              type="button"
              onClick={() => setCreditModalOpen(true)}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-amber-300/80 bg-gradient-to-r from-amber-50 via-amber-100/70 to-amber-50 px-2 sm:px-3 py-1 sm:py-1.5 text-xs font-black text-amber-900 shadow-2xs hover:border-amber-400 hover:shadow-xs hover:scale-[1.02] active:scale-95 transition-all dark:border-amber-700/60 dark:bg-gradient-to-r dark:from-amber-950/40 dark:via-amber-900/30 dark:to-amber-950/40 dark:text-amber-200"
              title="Click to view Credit Wallet & Rewards"
              aria-label="View Credit Balance"
            >
              <Zap className="h-3.5 w-3.5 fill-amber-500 text-amber-500 animate-pulse shrink-0" />
              <span>{creditBalance}</span>
              <span className="hidden sm:inline lg:hidden 2xl:inline font-bold text-amber-800 dark:text-amber-300 text-[11px]">
                Credits
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("awasio:open-welcome-credits", {
                    detail: { returnUrl: window.location.pathname },
                  })
                );
              }}
              className="hidden md:inline-flex lg:hidden min-[1700px]:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50/90 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 transition"
              title="Sign up and claim 1,000 free credits"
            >
              <Zap className="h-3 w-3 fill-amber-500 text-amber-500" />
              <span>1,000 Free Credits</span>
            </button>
          )}

          {/* Authenticated Account Menu or Login Button */}
          {isAuthed ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                className={`flex items-center gap-1 sm:gap-2 rounded-full border p-1 sm:pr-2.5 transition-all duration-200 ${
                  accountOpen
                    ? "border-rose-400 bg-rose-50/70 shadow-xs dark:border-rose-800 dark:bg-rose-950/30"
                    : "border-slate-200/80 bg-white/80 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
                }`}
                aria-label="User Account Menu"
                aria-expanded={accountOpen}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full overflow-hidden bg-gradient-to-tr from-rose-600 to-pink-500 text-xs font-bold text-white shadow-2xs">
                  {activeProfileImage && !avatarFailed ? (
                    <img
                      src={activeProfileImage}
                      alt={userDisplayName}
                      className="h-full w-full object-cover"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <span>{userInitials}</span>
                  )}
                </div>
                <span className="hidden max-w-[80px] truncate text-xs font-semibold text-slate-800 sm:inline-block lg:hidden 2xl:inline-block dark:text-slate-200">
                  {userDisplayName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${
                    accountOpen ? "rotate-180 text-rose-600 dark:text-rose-400" : ""
                  }`}
                />
              </button>

              {/* Polished Account Dropdown */}
              {accountOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-9rem-env(safe-area-inset-bottom))] sm:max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain origin-top-right animate-in fade-in zoom-in-95 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xl duration-150 dark:border-slate-800 dark:bg-slate-950">
                  {/* User Profile Header */}
                  <div className="rounded-xl bg-slate-50/80 p-3 dark:bg-slate-900/80">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden bg-gradient-to-tr from-rose-600 to-pink-500 text-sm font-bold text-white shadow-xs">
                        {activeProfileImage && !avatarFailed ? (
                          <img
                            src={activeProfileImage}
                            alt={userDisplayName}
                            className="h-full w-full object-cover"
                            onError={() => setAvatarFailed(true)}
                          />
                        ) : (
                          <span>{userInitials}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {userDisplayName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {userProfile?.email || userProfile?.mobileNumber || "Verified Member"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quick tiles */}
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {accountQuickItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={false}
                          rel={item.href.startsWith("/dashboard") ? "nofollow" : undefined}
                          onNavigate={closeMenusAfterNavigation}
                          className={`relative flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-semibold transition ${
                            isLinkActive(item.href) && (item.href !== "/dashboard" || pathname === "/dashboard")
                              ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                              : "border-slate-100 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
                          }`}
                        >
                          <Icon className="h-4 w-4 text-rose-500" />
                          {item.label}
                          {item.badge && (
                            <span className="absolute right-1 top-1 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[9px] font-bold leading-4 text-white">{item.badge}</span>
                          )}
                        </Link>
                      );
                    })}
                  </div>

                  {/* Grouped links */}
                  {accountMenuGroups.map((group) => {
                    const hasActive = group.items.some((item) => isLinkActive(item.href));
                    const collapsed = group.collapsible && !hasActive && !businessOpen;
                    return (
                      <div key={group.title} className="mt-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                        {group.collapsible ? (
                          <button
                            type="button"
                            onClick={() => setBusinessOpen((v) => !v)}
                            aria-expanded={!collapsed}
                            className="flex min-h-9 w-full items-center justify-between rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
                          >
                            {group.title}
                            <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${collapsed ? "" : "rotate-180"}`} />
                          </button>
                        ) : (
                          <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{group.title}</p>
                        )}
                        {!collapsed && (
                          <div className="space-y-0.5">
                            {group.items.map((item) => {
                              const Icon = item.icon;
                              const cls = `flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                                isLinkActive(item.href)
                                  ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-850 dark:hover:text-white"
                              }`;
                              const inner = (
                                <>
                                  <span className="flex min-w-0 items-center gap-2.5">
                                    <Icon className={`h-4 w-4 shrink-0 ${item.onClick ? "text-amber-500 fill-amber-500/20" : "text-slate-500 dark:text-slate-400"}`} />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  {item.badge && (
                                    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                      {item.badge}
                                    </span>
                                  )}
                                </>
                              );
                              return item.onClick ? (
                                <button key={item.label} type="button" onClick={() => { setAccountOpen(false); item.onClick!(); }} className={cls}>
                                  {inner}
                                </button>
                              ) : (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  prefetch={false}
                                  rel={item.href.startsWith("/dashboard") ? "nofollow" : undefined}
                                  onNavigate={closeMenusAfterNavigation}
                                  className={cls}
                                >
                                  {inner}
                                </Link>
                              );
                            })}
                            {group.title === "My listings" && <MyListingsMenuRows listings={myBusinesses} onNavigate={closeMenusAfterNavigation} />}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Divider & Logout */}
                  <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <div className="flex items-center gap-2.5">
                      <LogOut className="h-4 w-4" />
                      <span>Log Out</span>
                    </div>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href={loginHref}
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300 bg-white/90 px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-2xs backdrop-blur-sm transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 hover:shadow-xs dark:border-slate-700 dark:bg-slate-900/90 dark:text-white dark:hover:border-slate-600 dark:hover:bg-slate-800"
            >
              <User className="h-3.5 w-3.5" />
              <span>Login<span className="hidden sm:inline lg:hidden xl:inline"> / Sign up</span></span>
            </Link>
          )}

        </div>
      </div>

      {/* Credit Wallet & Rewards Modal */}
      {creditModalOpen && (
        <CreditWalletModal
          isOpen={creditModalOpen}
          onClose={() => setCreditModalOpen(false)}
          userProfile={userProfile}
        />
      )}
    </header>
  );
}
