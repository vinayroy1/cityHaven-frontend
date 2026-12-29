"use client";

import { Suspense } from "react";
import { InteriorWizard } from "@/components/interiors/wizard";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";

/** On phones the wizard's own step bar is the page header; the dashboard frame hides the site one (hasOwnPhoneHeader). */
export default function InteriorProfileSetupPage() {
  return (
    <Suspense fallback={<InteriorWizardSkeleton />}>
      <InteriorWizard belowSiteHeader />
    </Suspense>
  );
}
