"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sofa } from "lucide-react";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";
import { ListingWizardShell } from "@/components/listingEngine";
import { useInteriorWizard } from "@/features/interiors/wizard/useInteriorWizard";
import { InteriorListingStatus } from "@/types/interior.types";
import { interiorCustomComponents } from "./index";
import { renderInteriorPreview } from "./InteriorPreview";
import { SubmissionStatus } from "./SubmissionStatus";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { BackButton } from "@/components/common/BackButton";

import type { ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { useInteriorReviewPolicyQuery } from "@/features/interiors/api";

const UNDER_REVIEW = new Set<InteriorListingStatus | undefined>([InteriorListingStatus.SUBMITTED, InteriorListingStatus.IN_REVIEW]);

/** Interior designer onboarding: 3 phases / 9 steps on the shared listing engine. */
export function InteriorWizard({
  startNew = false,
  prefill,
  belowSiteHeader = false,
}: {
  startNew?: boolean;
  /** The page renders the sticky site header above the wizard (desktop). */
  belowSiteHeader?: boolean;
  /** City / locality page: where the new listing starts. */
  prefill?: ListingPlacePrefill;
} = {}) {
  const searchParams = useSearchParams();
  const profileIdParam = searchParams.get("profileId");
  const profileId = profileIdParam ? Number(profileIdParam) : undefined;

  const { vertical, profile, isLoading, isError, refetch } = useInteriorWizard({
    profileId,
    startNew: startNew && !profileId,
    customComponents: interiorCustomComponents,
    prefill,
  });
  // Signed out there is no profile yet: ask the server whether new listings need approval.
  const { data: policy } = useInteriorReviewPolicyQuery(undefined, { skip: profile?.reviewRequired !== undefined });
  const reviewOff = (profile?.reviewRequired ?? policy?.reviewRequired) === false;
  const [done, setDone] = useState<"submitted" | "published" | null>(null);
  const config = useMemo(() => ({ ...vertical, renderPreview: renderInteriorPreview }), [vertical]);

  if (isLoading) return <InteriorWizardSkeleton />;
  if (isError) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-slate-600" role="alert">
        Could not load your listing.
        <button type="button" onClick={() => refetch()} className="rounded-xl border border-slate-300 px-4 py-2 font-medium">Try again</button>
      </div>
    );
  }
  if (done || UNDER_REVIEW.has(profile?.status)) {
    return (
      <div className="px-4 py-10">
        <SubmissionStatus
          status={
            done === "published"
              ? InteriorListingStatus.PUBLISHED
              : profile?.status === InteriorListingStatus.SUBMITTED && profile.statusReason === "PAYMENT_DUE"
                ? InteriorListingStatus.PAUSED // approved, only the credits are missing: not "in review"
                : profile?.status ?? InteriorListingStatus.SUBMITTED
          }
          submittedAt={profile?.lastSubmittedAt}
          reviewNotes={profile?.reviewNotes}
          name={profile?.displayName || profile?.businessName}
        />
      </div>
    );
  }

  const exitHref = profile?.id
    ? `/dashboard/interior-profile/manage?profileId=${profile.id}`
    : "/dashboard/interior-profile";

  const listingName = profile?.displayName || profile?.businessName || "New listing";
  const topNav = (
    <div className="flex min-w-0 items-center gap-2">
      <BackButton
        variant="icon"
        fallbackHref={exitHref}
        ariaLabel="Exit setup"
        className="sm:hidden"
      />
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Interior listings", href: "/dashboard/interior-profile" },
          { label: listingName },
        ]}
        includeHome={false}
        renderJsonLd={false}
        className="min-w-0"
      />
    </div>
  );

  return (
    <ListingWizardShell
      topNav={topNav}
      vertical={config}
      layout="steps"
      funnelForm="interior"
      bannerIcon={<Sofa className="h-8 w-8" />}
      belowSiteHeader={belowSiteHeader}
      heading={profile?.id ? `Set up ${listingName}` : "List your interior studio on Awasio"}
      subheading="About 3 minutes. Saved as you go — add more details later from your dashboard."
      exitHref={exitHref}
      submitLabel={reviewOff ? "Publish listing" : "Submit for review"}
      publishLabel={reviewOff ? "Publish listing" : "Submit & publish"}
      onSubmitted={() => setDone("submitted")}
      onPublished={() => setDone("published")}
    />
  );
}
