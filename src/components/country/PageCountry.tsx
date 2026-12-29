"use client";

import { useLayoutEffect } from "react";
import { showPageCountry } from "@/lib/country/countryStore";

/**
 * For a page about one place (e.g. /list-1rk-studio/greenfield-ma): the header and the rest of the site show
 * that place's country while the page is open. A country the visitor picked, or their account's, still wins.
 * Renders nothing.
 */
export function PageCountry({ code }: { code: string }) {
  useLayoutEffect(() => showPageCountry(code), [code]);
  return null;
}
