import React from "react";
import Link from "next/link";
import { PageHeader } from "../components/PageHeader";
import { ProfileClient } from "./ProfileClient";
import { MyListingsPanel } from "@/components/myListings/MyListingsPanel";

export default function DashboardProfilePage() {
  return (
    <main className="w-full">
      <div className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6">
        <PageHeader
          title="My details"
          subtitle="Your name, photo, phone and email."
        />

        {/* People come here looking for their business page: show it first. */}
        <MyListingsPanel />

        {/* Interactive Profile Editor */}
        <ProfileClient />
      </div>
    </main>
  );
}

