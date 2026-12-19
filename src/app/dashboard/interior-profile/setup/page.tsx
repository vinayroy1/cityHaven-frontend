"use client";

import { Suspense } from "react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { InteriorWizard } from "@/components/interiors/wizard";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";

/**
 * Site header on desktop only: below lg the wizard's own sticky step bar (with its back button) is
 * the page header, and a second sticky bar would cover it. No footer, like every other posting form.
 */
export default function InteriorProfileSetupPage() {
  return (
    <>
      <div className="hidden lg:contents">
        <HeaderNav />
      </div>
      <Suspense fallback={<InteriorWizardSkeleton />}>
        <InteriorWizard belowSiteHeader />
      </Suspense>
    </>
  );
}
