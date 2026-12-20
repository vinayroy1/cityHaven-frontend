import React from "react";
import { Mail } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";

/** The one public contact address for Awasio. */
export const CONTACT_EMAIL = "contact@awasio.com";
/** The public support phone number, as shown and as dialled. */
export const CONTACT_PHONE = "+91-9818040629";
export const CONTACT_PHONE_TEL = "tel:+919818040629";

export type InfoSection = { id: string; title: string; content: React.ReactNode };

/** Plain layout for About / Policies / Privacy: title, intro, numbered sections, contact box. */
export function InfoPage({
  title,
  intro,
  crumb,
  sections,
  contactLine = "Questions or requests:",
  children,
}: {
  title: string;
  intro: React.ReactNode;
  crumb: string;
  sections: InfoSection[];
  contactLine?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />
      <main className="flex-1">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BackButton fallbackHref="/" label="Back to Home" variant="pill" size="sm" />
            <PageBreadcrumbs items={[{ label: crumb }]} renderJsonLd={true} />
          </div>

          <header>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">{title}</h1>
            <div className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{intro}</div>
          </header>

          <div className="space-y-4">
            {sections.map((s) => (
              <section
                key={s.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg dark:text-white">{s.title}</h2>
                <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{s.content}</div>
              </section>
            ))}

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg dark:text-white">Contact us</h2>
              <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <Mail className="h-4 w-4 text-rose-600" aria-hidden />
                {contactLine}{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-rose-600 hover:underline dark:text-rose-400">
                  {CONTACT_EMAIL}
                </a>{" "}
                or call{" "}
                <a href={CONTACT_PHONE_TEL} className="font-semibold text-rose-600 hover:underline dark:text-rose-400">
                  {CONTACT_PHONE}
                </a>
              </p>
            </section>
          </div>
          {children}
        </div>
      </main>
      <FooterLinks />
    </div>
  );
}
