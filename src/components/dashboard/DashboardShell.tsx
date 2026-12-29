"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, LayoutGrid, Plus } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { ListOnAwasioSheet } from "@/components/common/ListOnAwasioSheet";
import { usePendingPath } from "@/components/common/NavigationProgress";
import { SkeletonContent } from "@/components/common/SkeletonContent";
import { useSignedIn } from "@/components/myListings/useSignedIn";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/components/ui/utils";
import { APP_CONFIG } from "@/constants/app-config";
import { BackToSiteLink, DashboardMenu } from "./DashboardMenu";
import { hasOwnPhoneHeader, isDashboardFormPath } from "@/lib/dashboardFormPath";
import { DASHBOARD_HOME, dashboardParent } from "./dashboardNav";
import { useDashboardMenu } from "./useDashboardMenu";

const INVITATIONS = "/dashboard/organization/invitations/";
const noop = () => () => {};

/**
 * The frame around every /dashboard page: site header, side menu on desktop, and on phones a row with
 * "one level up" and "All sections". Pages render their content only, never their own header or back button.
 */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? DASHBOARD_HOME.href;
  const router = useRouter();
  const pending = usePendingPath();
  const signedIn = useSignedIn();
  // Before the page knows who is signed in, keep the menu's place so nothing jumps.
  const ready = React.useSyncExternalStore(noop, () => true, () => false);
  const menu = useDashboardMenu({ enabled: signedIn });
  const [sectionsOpen, setSectionsOpen] = React.useState(false);
  const [listOpen, setListOpen] = React.useState(false);

  // Opened without signing in: log in first, then come back here. Checked once, on opening, so that logging
  // out from the menu still goes to the home page. Invitations explain themselves before asking to log in.
  React.useEffect(() => {
    if (!localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) && !window.location.pathname.startsWith(INVITATIONS)) router.replace(loginUrlForCurrentPage());
  }, [router]);

  const form = isDashboardFormPath(pathname);
  const invitation = pathname.startsWith(INVITATIONS);
  const sideMenu = (signedIn || !ready) && !form && !invitation;
  const parent = dashboardParent(pathname);
  // Moving between dashboard pages keeps the menu in place and only the content area shows a placeholder.
  const loadingNext = !!pending && pending !== pathname && pending.startsWith("/dashboard");
  const phoneHeaderHidden = hasOwnPhoneHeader(pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className={phoneHeaderHidden ? "hidden lg:contents" : "contents"}>
        <HeaderNav />
      </div>

      <div className={cn("mx-auto w-full", sideMenu && "max-w-7xl lg:flex lg:px-4")}>
        {sideMenu && (
          <aside className="hidden w-56 shrink-0 lg:block">
            <nav aria-label="Dashboard" className="sticky top-16 max-h-[calc(100dvh-4rem)] space-y-3 overflow-y-auto overscroll-contain py-5 pr-1">
              <button
                type="button"
                onClick={() => setListOpen(true)}
                aria-haspopup="dialog"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
              >
                <Plus aria-hidden className="h-4 w-4" /> Add a listing
              </button>
              <DashboardMenu groups={menu.groups} more={menu.more} newLeads={menu.newLeads} />
              <BackToSiteLink className="border-t border-slate-200 pt-1 dark:border-slate-800" />
            </nav>
          </aside>
        )}

        <div className="min-w-0 flex-1">
          {parent && !phoneHeaderHidden && (
            <div
              className={cn(
                "mx-auto flex min-h-11 max-w-7xl items-center justify-between gap-2 px-3 pt-2 sm:px-6",
                // On desktop the side menu already leads everywhere; only deeper pages need "one level up".
                sideMenu && parent.href === DASHBOARD_HOME.href && "lg:hidden",
              )}
            >
              <Link
                href={parent.href}
                prefetch={false}
                className="-ml-1 inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-slate-700 hover:text-rose-600 dark:text-slate-200"
              >
                <ArrowLeft aria-hidden className="h-4 w-4 shrink-0" />
                <span className="truncate">{parent.label}</span>
              </Link>
              {sideMenu && (
                <button
                  type="button"
                  onClick={() => setSectionsOpen(true)}
                  aria-haspopup="dialog"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <LayoutGrid aria-hidden className="h-4 w-4" /> All sections
                </button>
              )}
            </div>
          )}
          {loadingNext && <SkeletonContent variant="dashboard" />}
          {/* Pages start in the browser: they are private lists, and the frame may already have loaded the same
              data, which would make the page differ from what the server sent. */}
          {ready ? <div className={loadingNext ? "hidden" : "contents"}>{children}</div> : <SkeletonContent variant={form ? "form" : "dashboard"} />}
        </div>
      </div>

      <ListOnAwasioSheet open={listOpen} onOpenChange={setListOpen} />
      <Sheet open={sectionsOpen} onOpenChange={setSectionsOpen}>
        <SheetContent side="bottom" onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[85dvh] overflow-y-auto rounded-t-3xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
          <SheetHeader className="px-1 pb-0 text-left">
            <SheetTitle>All sections</SheetTitle>
            <SheetDescription className="sr-only">Every part of your dashboard</SheetDescription>
          </SheetHeader>
          <DashboardMenu touch groups={menu.groups} more={menu.more} newLeads={menu.newLeads} onNavigate={() => setSectionsOpen(false)} />
          <BackToSiteLink onNavigate={() => setSectionsOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
