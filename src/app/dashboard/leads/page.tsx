import { Suspense } from "react";
import { LeadInbox } from "@/components/leads/LeadInbox";

export const metadata = { title: { absolute: "Leads | Awasio" }, robots: { index: false } };

export default function LeadsPage() {
  return (
    <div className="w-full">
      <Suspense>
        <LeadInbox />
      </Suspense>
    </div>
  );
}
