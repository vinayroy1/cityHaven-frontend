import { redirect } from "next/navigation";

/**
 * Short link used in the WhatsApp "claim your project" message: /claim/{slug} or /claim/{cc}/{slug}.
 * Opens the project page with the claim form already open.
 */
export default async function ClaimRedirect({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const safe = path.map((p) => encodeURIComponent(decodeURIComponent(p))).join("/");
  redirect(`/new-projects/${safe}?claim=1`);
}
