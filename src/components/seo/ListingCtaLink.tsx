"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { requestListingSignup } from "@/lib/quickSignup";

const noop = () => () => {};

/**
 * Link into a listing flow that needs an account. Logged out: the signup popup opens on this page, then
 * the visitor goes on into the flow (login page only if the popup isn't available). Logged in: straight in.
 */
export function ListingCtaLink({
  href,
  className,
  children,
  what = "your listing",
}: {
  href: string;
  className?: string;
  children: ReactNode;
  what?: string;
}) {
  const router = useRouter();
  const loggedIn = useSyncExternalStore(noop, () => !!getAuthToken(), () => false);
  const needsAccount = !loggedIn && href.startsWith("/dashboard");
  return (
    <Link
      href={href}
      className={className}
      rel="nofollow"
      aria-haspopup={needsAccount ? "dialog" : undefined}
      onClick={
        needsAccount
          ? async (e) => {
              e.preventDefault();
              if (await requestListingSignup(what, `/login?redirect=${encodeURIComponent(href)}`)) router.push(href);
            }
          : undefined
      }
    >
      {children}
    </Link>
  );
}
