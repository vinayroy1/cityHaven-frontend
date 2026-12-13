// The listing form of each non-property listing type, as its main, city and locality pages render it.
import { Suspense } from "react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { InteriorWizard } from "@/components/interiors/wizard";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";
import { StayEditor } from "@/components/stays/StayEditor";
import ConstructionPageClient from "@/app/list-construction-company/ConstructionPageClient";
import ArchitectPageClient from "@/app/list-architect-naksha-business/ArchitectPageClient";
import PanditPageClient from "@/app/list-pandit-services/PanditPageClient";
import { AdvisorProfileEditor } from "@/app/dashboard/advisor-profile/AdvisorProfileEditor";
import { FlatmatePostView } from "@/app/flatmates/post/FlatmatePostView";
import PostProjectClient from "@/app/post-project/PostProjectClient";
import type { ListingForm } from "@/lib/seo/listingPlaceRoutes";

export const interiorForm: ListingForm = ({ prefill }) => (
  <div className="bg-slate-50 dark:bg-slate-950">
    <HeaderNav />
    <Suspense fallback={<InteriorWizardSkeleton title="List your interior design business free" subtitle="Get enquiries from homeowners directly, with 0% commission. Add your studio, services, past projects and prices, and start receiving leads from people planning their home interiors." />}>
      <InteriorWizard startNew prefill={prefill} />
    </Suspense>
  </div>
);

export const stayForm: ListingForm = ({ prefill }) => (
  <div className="bg-slate-50 dark:bg-slate-950">
    <HeaderNav />
    <StayEditor prefill={prefill} />
  </div>
);

export const constructionForm: ListingForm = ({ prefill }) => <ConstructionPageClient prefill={prefill} />;
export const architectForm: ListingForm = ({ cityContext, prefill }) => <ArchitectPageClient cityContext={cityContext} prefill={prefill} />;
export const panditForm: ListingForm = ({ prefill }) => <PanditPageClient prefill={prefill} />;
export const advisorForm: ListingForm = ({ prefill }) => <AdvisorProfileEditor publicPage prefill={prefill} />;
export const flatmateForm: ListingForm = ({ prefill }) => <FlatmatePostView prefill={prefill} />;
export const projectForm: ListingForm = ({ prefill }) => <PostProjectClient prefill={prefill} />;
