"use client";

import dynamic from "next/dynamic";

/**
 * HomeExperience as its own async chunk (still server-rendered). Imported directly from the
 * homepage's server component, webpack put it in a chunk that other routes share through
 * next/link and HeaderNav, so pages like /login and /admin downloaded ~25 KB gzipped of homepage code.
 */
export const HomeExperience = dynamic(() => import("./HomeExperience").then((m) => m.HomeExperience));
