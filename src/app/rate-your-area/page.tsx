import type { Metadata } from "next";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { buildCanonical, OG_IMAGE_URL, SITE_URL } from "@/constants/seo";
import { LocalityReviewForm } from "@/components/localityReview/LocalityReviewForm";
import { LOCALITY_REVIEWS_LIVE, REVIEW_CREDITS } from "@/components/localityReview/config";

const TITLE = `Rate Your Area & Earn ${REVIEW_CREDITS} Free Credits | Locality Reviews`;
const DESCRIPTION =
  `Review your locality in under a minute: safety, water supply, power cuts, monsoon waterlogging, traffic, schools and colony approval. ` +
  `Help home buyers and tenants choose better, and earn ${REVIEW_CREDITS} free Awasio credits.`;
const PATH = "/rate-your-area";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "locality review",
    "rate my area",
    "colony review",
    "society review",
    "is my area safe",
    "water supply in my area",
    "approved colony check",
    "neighbourhood review India",
    "earn free credits",
    "Awasio",
  ],
  alternates: { canonical: buildCanonical(PATH) },
  openGraph: {
    type: "website",
    url: buildCanonical(PATH),
    siteName: "Awasio",
    title: `How is life in your area? Rate it & earn ${REVIEW_CREDITS} free credits`,
    description: "Tap a few answers about safety, water, power, monsoon and colony approval. Takes under a minute.",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Rate your area on Awasio" }],
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: `Rate your area & earn ${REVIEW_CREDITS} free credits`,
    description: "Honest locality reviews by residents: safety, water, power, monsoon, traffic, colony approval.",
    images: [OG_IMAGE_URL],
  },
  // Indexed only once reviews actually save (NEXT_PUBLIC_LOCALITY_REVIEWS_LIVE=true).
  robots: LOCALITY_REVIEWS_LIVE ? { index: true, follow: true } : { index: false, follow: false },
};

const STEPS = [
  { n: "1", title: "Pick your area", body: "Choose your state, city and locality or colony." },
  { n: "2", title: "Tap your answers", body: "Safety, water, power, monsoon, traffic, schools, cleanliness. One tap each." },
  { n: "3", title: `Get ${REVIEW_CREDITS} credits`, body: "Credited after a quick check. Use them to unlock owner and builder contacts." },
];

const FAQS = [
  {
    q: `How do I earn ${REVIEW_CREDITS} free credits?`,
    a: `Review a locality you live in or lived in, answer at least 5 of the "Living here" questions, and verify your account. The credits are added after a quick check.`,
  },
  {
    q: "Do I have to write anything?",
    a: "No. Every question has ready answers to tap. The note box is optional.",
  },
  {
    q: "Will a negative review still earn credits?",
    a: "Yes. Credits are for honest reviews, positive or negative. We never ask you to change your rating.",
  },
  {
    q: "How many times can I earn credits?",
    a: "One rewarded review per locality, up to 3 localities per account. You can update your review any time.",
  },
  {
    q: "What can I do with Awasio credits?",
    a: "Use them to unlock verified owner and builder contacts for homes, plots and new projects, with no brokerage.",
  },
  {
    q: "Is my phone number shown with my review?",
    a: "No. Reviews show only your first name and whether you own, rent or used to live there. Phone numbers, emails and links are not allowed in notes.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}${PATH}#webpage`,
      url: `${SITE_URL}${PATH}`,
      name: TITLE,
      description: DESCRIPTION,
      inLanguage: "en-IN",
      isPartOf: { "@type": "WebSite", name: "Awasio", url: SITE_URL },
      breadcrumb: {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Rate your area", item: `${SITE_URL}${PATH}` },
        ],
      },
    },
    {
      "@type": "HowTo",
      name: `How to review your locality and earn ${REVIEW_CREDITS} credits`,
      totalTime: "PT1M",
      step: STEPS.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: s.body })),
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default function RateYourAreaPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HeaderNav />
      <main className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-br from-rose-100 via-orange-50 to-amber-50 dark:from-rose-950/40 dark:via-slate-950 dark:to-slate-950" />
        <div className="relative mx-auto w-full max-w-2xl px-3 pt-5 sm:px-6 sm:pt-10">
          <LocalityReviewForm />
        </div>

        {/* How it works + why it matters (also the page's crawlable content) */}
        <section className="relative mx-auto mt-10 w-full max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-xl font-black tracking-tight sm:text-2xl">Earn {REVIEW_CREDITS} free credits in 3 steps</h2>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-orange-400 text-sm font-black text-white">{s.n}</span>
                <p className="mt-2 font-bold">{s.title}</p>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-black">Why your review matters</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Listings show the rent and the rooms, but not what it&apos;s like to live there: whether the water comes in summer, if the
              road floods in July, if it&apos;s safe to walk home at night, or whether the colony is approved and banks give home loans.
              Residents know this best. Your answers become a simple report card for your locality that helps families, tenants and
              buyers choose well, before they move.
            </p>
          </div>

          <div className="mt-8">
            <h2 className="text-lg font-black">Questions</h2>
            <div className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FAQS.map((f) => (
                <details key={f.q} className="group p-4">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">
                    <span className="mr-2 text-rose-500 group-open:hidden">+</span>
                    <span className="mr-2 hidden text-rose-500 group-open:inline">−</span>
                    {f.q}
                  </summary>
                  <p className="mt-2 pl-5 text-sm text-slate-600 dark:text-slate-400">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <div className="h-56 lg:h-16" />
      </main>
      <FooterLinks />
    </div>
  );
}
