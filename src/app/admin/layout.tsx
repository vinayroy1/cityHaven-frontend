"use client";

import { clearListingDrafts } from "@/lib/auth/listingDrafts";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AdminProvider, useAdmin } from "@/features/admin/adminStore";
import { StaffRole } from "@/features/admin/types";
import { useIsMounted } from "@/features/admin/dateUtils";
import {
  ShieldAlert,
  Building2,
  FileCheck2,
  Users2,
  UserPlus,
  PhoneIncoming,
  Filter,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  ChevronDown,
  Menu,
  X,
  ExternalLink,
  Lock,
  UserCog,
  AlertTriangle,
  BadgeCheck,
  Sun,
  Moon,
  TrendingUp,
  Flame,
  Sliders,
  BookOpen,
  Paintbrush,
  HardHat,
  PencilRuler,
  PlusCircle,
  Search,
  Users,
  Phone,
  Building,
  UserRoundSearch,
  BedDouble,
  Hotel,
  MapPinned,
  MapPinPlus,
  MapPin,
  IdCard,
  Wallet,
  BellRing,
  Flag,
  MessageSquareQuote,
  Activity, Images } from "lucide-react";

/** Every staff role: pages any staff member may open (actions are still role-checked). */
const STAFF_ALL: StaffRole[] = [
  "SUPER_ADMIN",
  "OPERATIONS_MANAGER",
  "SENIOR_QC_LEAD",
  "QC_REVIEWER",
  "CATALOG_SPECIALIST",
  "VERIFICATION_SPECIALIST",
  "LEGAL_COMPLIANCE_OFFICER",
  "FRAUD_INVESTIGATOR",
  "SUPPORT_EXECUTIVE",
  "FINANCE_EXECUTIVE",
  "FINANCE_APPROVER",
  "ANALYST_AUDITOR",
];

const NAV_ITEMS = [
  { label: "System & Jobs", href: "/admin/system", icon: Activity, allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "ANALYST_AUDITOR"] as StaffRole[] },
  { label: "Reports", href: "/admin/reports", icon: Flag, allowedRoles: STAFF_ALL },
  { label: "Reviews", href: "/admin/reviews", icon: MessageSquareQuote, allowedRoles: STAFF_ALL },
  { label: "Notifications", href: "/admin/notifications", icon: BellRing, allowedRoles: STAFF_ALL },
  { label: "Payments & Credits", href: "/admin/payments", icon: Wallet, allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "FINANCE_EXECUTIVE", "FINANCE_APPROVER", "ANALYST_AUDITOR", "SUPPORT_EXECUTIVE"] as StaffRole[] },
  { label: "KYC Documents", href: "/admin/kyc", icon: IdCard, allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "VERIFICATION_SPECIALIST", "LEGAL_COMPLIANCE_OFFICER"] as StaffRole[] },
  { label: "Flatmates", href: "/admin/flatmates", icon: BedDouble, allowedRoles: STAFF_ALL },
  { label: "Stays", href: "/admin/stays", icon: Hotel, allowedRoles: STAFF_ALL },
  { label: "Listing Photos", href: "/admin/photos", icon: Images, allowedRoles: STAFF_ALL },
  { label: "New Projects", href: "/admin/projects", icon: Building2, allowedRoles: STAFF_ALL },
  { label: "Cities", href: "/admin/cities", icon: MapPinned, allowedRoles: STAFF_ALL },
  { label: "Localities", href: "/admin/localities", icon: MapPin, allowedRoles: STAFF_ALL },
  { label: "Locality Requests", href: "/admin/locality-requests", icon: MapPinPlus, badgeKey: "localityRequests", allowedRoles: STAFF_ALL },
  { label: "Advisors", href: "/admin/advisors", icon: UserRoundSearch, allowedRoles: STAFF_ALL },
  {
    label: "Property Listings",
    href: "/admin/property-listings",
    icon: Building,
    allowedRoles: STAFF_ALL,
  },
  {
    label: "Overview",
    href: "/admin",
    icon: LayoutDashboard,
    allowedRoles: [
      "SUPER_ADMIN",
      "OPERATIONS_MANAGER",
      "SENIOR_QC_LEAD",
      "QC_REVIEWER",
      "CATALOG_SPECIALIST",
      "VERIFICATION_SPECIALIST",
      "LEGAL_COMPLIANCE_OFFICER",
      "FRAUD_INVESTIGATOR",
      "SUPPORT_EXECUTIVE",
      "FINANCE_EXECUTIVE",
      "FINANCE_APPROVER",
      "ANALYST_AUDITOR",
    ],
  },
  {
    label: "Analytics & KPIs",
    href: "/admin/analytics",
    icon: TrendingUp,
    allowedRoles: [
      "SUPER_ADMIN",
      "OPERATIONS_MANAGER",
      "SENIOR_QC_LEAD",
      "FINANCE_EXECUTIVE",
      "FINANCE_APPROVER",
      "ANALYST_AUDITOR",
    ],
  },
  {
    label: "Lead Finder",
    href: "/admin/lead-finder",
    icon: Search,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "CATALOG_SPECIALIST"],
  },
  {
    label: "Leads",
    href: "/admin/leads",
    icon: Users,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "CATALOG_SPECIALIST"],
  },
  {
    label: "Create Listing",
    href: "/admin/listings/create",
    icon: PlusCircle,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "CATALOG_SPECIALIST"],
  },
  {
    label: "Project Contacts",
    href: "/admin/project-contacts",
    icon: Phone,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST"],
  },
  {
    label: "Project Claims",
    href: "/admin/project-claims",
    icon: BadgeCheck,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
  },
  {
    label: "Interior Designers",
    href: "/admin/interiors",
    icon: Paintbrush,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
  },
  {
    label: "Construction Companies",
    href: "/admin/construction",
    icon: HardHat,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
  },
  {
    label: "Architects & Naksha",
    href: "/admin/architects",
    icon: PencilRuler,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
  },
  {
    label: "Pandit & Vastu",
    href: "/admin/pandits",
    icon: Flame,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
  },
  {
    label: "Property Quality Control",
    href: "/admin/properties",
    icon: Building2,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SENIOR_QC_LEAD", "QC_REVIEWER", "CATALOG_SPECIALIST", "ANALYST_AUDITOR"],
    badgeKey: "properties",
  },
  {
    label: "Blog Studio",
    href: "/admin/blog",
    icon: BookOpen,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "CATALOG_SPECIALIST"],
  },
  {
    label: "Org Verification",
    href: "/admin/organizations",
    icon: FileCheck2,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "VERIFICATION_SPECIALIST", "LEGAL_COMPLIANCE_OFFICER", "ANALYST_AUDITOR"],
    badgeKey: "organizations",
  },
  {
    label: "Disputes & Leads",
    href: "/admin/disputes",
    icon: ShieldAlert,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SUPPORT_EXECUTIVE", "LEGAL_COMPLIANCE_OFFICER", "FINANCE_EXECUTIVE", "ANALYST_AUDITOR"],
    badgeKey: "disputes",
  },
  {
    label: "Fraud Threats",
    href: "/admin/fraud",
    icon: Flame,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "FRAUD_INVESTIGATOR", "LEGAL_COMPLIANCE_OFFICER", "ANALYST_AUDITOR"],
    badgeKey: "fraud",
  },
  {
    label: "Staff & Roles",
    href: "/admin/staff",
    icon: UserCog,
    allowedRoles: ["SUPER_ADMIN"],
  },
  {
    label: "Signups",
    href: "/admin/signups",
    icon: UserPlus,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SUPPORT_EXECUTIVE", "ANALYST_AUDITOR"],
  },
  {
    label: "Owner Leads",
    href: "/admin/owner-leads",
    icon: PhoneIncoming,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SUPPORT_EXECUTIVE", "ANALYST_AUDITOR"],
  },
  {
    label: "Listing Funnel",
    href: "/admin/listing-funnel",
    icon: Filter,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SUPPORT_EXECUTIVE", "ANALYST_AUDITOR"],
  },
  {
    label: "Customer Accounts",
    href: "/admin/users",
    icon: Users2,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "SUPPORT_EXECUTIVE", "FRAUD_INVESTIGATOR", "ANALYST_AUDITOR"],
  },
  {
    label: "Billing & Refunds",
    href: "/admin/billing",
    icon: CreditCard,
    allowedRoles: ["SUPER_ADMIN", "FINANCE_EXECUTIVE", "FINANCE_APPROVER", "ANALYST_AUDITOR"],
    badgeKey: "refunds",
  },
  {
    label: "Audit Trail",
    href: "/admin/audit",
    icon: History,
    allowedRoles: ["SUPER_ADMIN", "OPERATIONS_MANAGER", "LEGAL_COMPLIANCE_OFFICER", "ANALYST_AUDITOR"],
  },
  {
    label: "Governance & Policies",
    href: "/admin/settings",
    icon: Sliders,
    allowedRoles: ["SUPER_ADMIN"],
  },
];

/** Sidebar sections, in display order; each item is placed by its href. */
const NAV_GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Overview", hrefs: ["/admin", "/admin/analytics"] },
  { title: "Moderation", hrefs: ["/admin/properties", "/admin/organizations", "/admin/kyc", "/admin/project-claims"] },
  { title: "Customers", hrefs: ["/admin/users", "/admin/signups", "/admin/owner-leads", "/admin/listing-funnel", "/admin/notifications", "/admin/leads", "/admin/disputes"] },
  { title: "Listings & catalogue", hrefs: ["/admin/property-listings", "/admin/flatmates", "/admin/stays", "/admin/projects", "/admin/listings/create", "/admin/project-contacts", "/admin/lead-finder"] },
  { title: "Businesses", hrefs: ["/admin/advisors", "/admin/interiors", "/admin/construction", "/admin/architects", "/admin/pandits"] },
  { title: "Locations", hrefs: ["/admin/cities", "/admin/localities", "/admin/locality-requests"] },
  { title: "Finance", hrefs: ["/admin/payments", "/admin/billing"] },
  { title: "Trust & safety", hrefs: ["/admin/reports", "/admin/reviews", "/admin/fraud", "/admin/audit"] },
  { title: "Content", hrefs: ["/admin/blog"] },
  { title: "Settings", hrefs: ["/admin/staff", "/admin/settings", "/admin/system"] },
];
const COLLAPSED_GROUPS_KEY = "awasio_admin_collapsed_nav_groups";

const ALL_ROLES: { role: StaffRole; label: string; desc: string }[] = [
  { role: "SUPER_ADMIN", label: "Super Admin", desc: "Staff access, settings, exceptional actions" },
  { role: "OPERATIONS_MANAGER", label: "Operations Manager", desc: "Work assignment, capacity balancing, escalations" },
  { role: "SENIOR_QC_LEAD", label: "Senior QC Lead", desc: "High-value listing approvals & override power" },
  { role: "QC_REVIEWER", label: "Quality Control (QC) Reviewer", desc: "Property review and listing quality verification" },
  { role: "CATALOG_SPECIALIST", label: "Catalog Specialist", desc: "Photo curation, media watermarks & title SEO" },
  { role: "VERIFICATION_SPECIALIST", label: "Verification Specialist", desc: "Organization KYC, GSTIN & RERA verification" },
  { role: "LEGAL_COMPLIANCE_OFFICER", label: "Legal & Compliance Officer", desc: "Regulatory RERA audit, terms compliance & disputes" },
  { role: "FRAUD_INVESTIGATOR", label: "Fraud Investigator", desc: "Scraper detection, coordinate clusters & security threats" },
  { role: "SUPPORT_EXECUTIVE", label: "Support Executive", desc: "Customer issues, unlock disputes & complaints" },
  { role: "FINANCE_EXECUTIVE", label: "Finance Executive", desc: "Payment reconciliation & refund request creation" },
  { role: "FINANCE_APPROVER", label: "Finance Approver", desc: "2-person restricted financial approval signoff" },
  { role: "ANALYST_AUDITOR", label: "Analyst / Auditor", desc: "Read-only business intelligence & audit logs" },
];

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = useIsMounted();
  const {
    isHydrated,
    currentStaff,
    logoutStaff,
    switchStaffRole,
    badgeCounts,
    refreshBadgeCounts,
  } = useAdmin();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  // Collapsed sidebar sections, remembered in this browser.
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem(COLLAPSED_GROUPS_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const toggleGroup = (title: string) =>
    setCollapsedGroups((prev) => {
      const next = prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title];
      localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify(next));
      return next;
    });
  const isNavActive = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(href));

  // Badge counts come from the server (exact, no lists downloaded); refreshed on every navigation.
  useEffect(() => {
    if (currentStaff) refreshBadgeCounts();
  }, [currentStaff, pathname, refreshBadgeCounts]);

  useEffect(() => {
    if (isHydrated && !currentStaff && !PUBLIC_ADMIN_PATHS.includes(pathname)) {
      router.replace("/admin/login");
    }
  }, [currentStaff, isHydrated, pathname, router]);

  // Login / password reset render plain, without the sidebar or session check
  if (PUBLIC_ADMIN_PATHS.includes(pathname)) {
    return <>{children}</>;
  }

  if (!isHydrated || !currentStaff) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 text-sm font-semibold shadow-sm">
          Checking staff session...
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logoutStaff();
    clearListingDrafts();
    router.push("/admin/login");
  };

  if (currentStaff.status === "SUSPENDED" || currentStaff.status === "INACTIVE") {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-8 text-center shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Staff Access Restricted</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
            Your internal staff account (<span className="font-mono font-semibold text-rose-600 dark:text-rose-400">{currentStaff.email}</span>) status is currently <span className="font-bold">{currentStaff.status}</span>. Please contact an Operations Manager or Super Admin to restore active operational duties.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
          >
            Sign Out to Staff Login
          </button>
        </div>
      </div>
    );
  }

  // Pending-work badges (server counts; 0 until they arrive)
  const pendingQcCount = badgeCounts?.pendingQc ?? 0;
  const pendingOrgCount = badgeCounts?.pendingOrgs ?? 0;
  const pendingRefundsCount = badgeCounts?.pendingRefunds ?? 0;
  const activeDisputesCount = badgeCounts?.activeDisputes ?? 0;
  const activeFraudCount = badgeCounts?.activeFraud ?? 0;

  const getBadgeCount = (badgeKey?: string) => {
    if (badgeKey === "properties") return pendingQcCount;
    if (badgeKey === "organizations") return pendingOrgCount;
    if (badgeKey === "refunds") return pendingRefundsCount;
    if (badgeKey === "disputes") return activeDisputesCount;
    if (badgeKey === "fraud") return activeFraudCount;
    if (badgeKey === "localityRequests") return badgeCounts?.localityRequests ?? 0;
    return 0;
  };

  const activeRole = currentStaff.roles[0];
  const assignableRoles = ALL_ROLES.filter((role) => currentStaff.roles.includes(role.role));

  // Check if current user has permission to view the current route
  const currentNavItem = NAV_ITEMS.find((item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href)));
  const hasAccess = !currentNavItem || currentNavItem.allowedRoles.includes(activeRole);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-rose-500 selection:text-white transition-colors duration-200">
      {/* Top Warning Banner for internal portal separation */}
      <div className="bg-gradient-to-r from-amber-600 via-rose-600 to-rose-700 text-white text-xs font-semibold py-1.5 px-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-200 animate-pulse" />
          <span className="truncate">Awasio admin · Staff only · Actions are logged</span>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono opacity-90 hidden sm:flex shrink-0">
          <Link href="/" className="underline hover:text-amber-100 flex items-center gap-1">
            Public Site <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Brand header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-rose-600 flex items-center justify-center font-bold text-sm text-white shadow-lg shadow-rose-900/30">
                A
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                  Awasio <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/20 dark:border-rose-500/30">Admin</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Staff Ops & Moderation</div>
              </div>
            </Link>
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-slate-400 hover:text-slate-600 dark:hover:text-white p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Staff Persona & Role Switcher */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/40">
            <div className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 font-semibold px-2 mb-1.5 flex items-center justify-between">
              <span>Active Staff Persona</span>
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span> Online
              </span>
            </div>

            <div className="relative">
              <button
                onClick={() => setRoleDropdownOpen(!roleDropdownOpen)}
                className="w-full text-left bg-white dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 rounded-xl p-2.5 flex items-center justify-between transition group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-500 to-rose-500 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow">
                    {currentStaff.name.charAt(0)}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{currentStaff.name}</div>
                    <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium truncate flex items-center gap-1">
                      <BadgeCheck className="w-3 h-3 text-rose-500" />
                      {ALL_ROLES.find((r) => r.role === activeRole)?.label || activeRole}
                    </div>
                  </div>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform ${roleDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Role Switcher Menu */}
              {roleDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-2 text-xs divide-y divide-slate-100 dark:divide-slate-800/60 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider font-mono text-slate-500 dark:text-slate-400 font-bold">
                    Switch Active Staff Role
                  </div>
                  <div className="py-1 space-y-0.5 max-h-60 overflow-y-auto">
                    {assignableRoles.map(({ role, label, desc }) => (
                      <button
                        key={role}
                        onClick={() => {
                          switchStaffRole(role);
                          setRoleDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg transition flex items-start gap-2 ${
                          activeRole === role
                            ? "bg-rose-500/10 dark:bg-rose-600/20 text-rose-600 dark:text-rose-300 border border-rose-500/30 dark:border-rose-500/40 font-semibold"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <div className="mt-0.5 w-2 h-2 rounded-full shrink-0 bg-slate-400 dark:bg-slate-500" />
                        <div>
                          <div className="text-xs">{label}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal leading-snug">{desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 p-3 overflow-y-auto">
            {NAV_GROUPS.map((group) => {
              const items = group.hrefs
                .map((href) => NAV_ITEMS.find((item) => item.href === href))
                .filter((item): item is (typeof NAV_ITEMS)[number] => !!item && item.allowedRoles.includes(activeRole));
              if (items.length === 0) return null;
              const hasActive = items.some((item) => isNavActive(item.href));
              const collapsed = collapsedGroups.includes(group.title) && !hasActive;
              const groupBadge = items.reduce((sum, item) => sum + getBadgeCount(item.badgeKey), 0);

              return (
                <div key={group.title} className="pt-2 first:pt-0">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.title)}
                    aria-expanded={!collapsed}
                    className="w-full flex items-center justify-between px-3 py-1 text-[10px] uppercase tracking-wide font-bold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition cursor-pointer"
                  >
                    <span>{group.title}</span>
                    <span className="flex items-center gap-1.5">
                      {collapsed && groupBadge > 0 && (
                        <span className="px-1.5 rounded-full text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-300 normal-case">{groupBadge}</span>
                      )}
                      <ChevronDown className={`w-3 h-3 transition-transform ${collapsed ? "-rotate-90" : ""}`} />
                    </span>
                  </button>

                  {!collapsed && (
                    <div className="mt-0.5 space-y-0.5">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const isActive = isNavActive(item.href);
                        const badgeCount = getBadgeCount(item.badgeKey);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            prefetch={false}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                              isActive
                                ? "bg-rose-600 text-white shadow-md shadow-rose-900/20"
                                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-500 dark:text-slate-400"}`} />
                              <span>{item.label}</span>
                            </div>
                            {badgeCount > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  isActive
                                    ? "bg-white/20 text-white"
                                    : "bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/20 dark:border-amber-500/30"
                                }`}
                              >
                                {badgeCount}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Theme Switcher & Footer */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2">
            <div className="truncate pr-1">
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">{currentStaff.email}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">{currentStaff.roles[0]?.replace(/_/g, " ").toLowerCase()}</div>
            </div>

            <div className="flex items-center gap-1">
              {mounted && (
                <button
                  onClick={toggleTheme}
                  title={`Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Mode`}
                  className="p-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 transition cursor-pointer shadow-sm"
                >
                  {resolvedTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-600" />}
                </button>
              )}
              <button
                onClick={handleLogout}
                title="Logout session"
                className="p-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-800 transition cursor-pointer shadow-sm"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 dark:bg-slate-950">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white capitalize">
                  {currentNavItem ? currentNavItem.label : "Admin Portal"}
                </h1>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono hidden sm:block">
                  Scope: <span className="text-rose-600 dark:text-rose-400 font-semibold">{activeRole}</span> • Audit Mode Active
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden md:flex items-center gap-2 bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-lg text-xs font-mono">
                <span className="text-slate-500 dark:text-slate-400">Quality Control:</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">{pendingQcCount}</span>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <span className="text-slate-500 dark:text-slate-400">KYC Queue:</span>
                <span className="text-sky-600 dark:text-sky-400 font-bold">{pendingOrgCount}</span>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <span className="text-slate-500 dark:text-slate-400">Disputes:</span>
                <span className="text-rose-600 dark:text-rose-400 font-bold">{activeDisputesCount}</span>
              </div>

              {mounted && (
                <button
                  onClick={toggleTheme}
                  title={`Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Mode`}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5 transition font-medium shadow-sm cursor-pointer"
                >
                  {resolvedTheme === "dark" ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span className="hidden sm:inline">Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-sky-600" />
                      <span className="hidden sm:inline">Dark Mode</span>
                    </>
                  )}
                </button>
              )}

              <Link
                href="/admin/audit"
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5 transition font-medium shadow-sm"
              >
                <History className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                <span className="hidden sm:inline">System Logs</span>
              </Link>
            </div>
          </header>

          {/* Subpage View or Permission Guard */}
          <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl mx-auto w-full">
            {!hasAccess ? (
              <div className="p-8 rounded-2xl bg-rose-500/10 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/50 text-center max-w-md mx-auto my-12">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-700/50 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Access Restricted</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                  Your current staff role <span className="font-mono text-rose-600 dark:text-rose-400 font-semibold">[{activeRole}]</span> is not authorized to access this operational module. Please use an assigned role with access or contact a Super Admin.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <Link
                    href="/admin"
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition"
                  >
                    Back to Overview
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

/** Admin pages reachable without a staff session. */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password"];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </AdminProvider>
  );
}
