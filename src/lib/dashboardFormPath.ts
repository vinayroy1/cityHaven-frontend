/** Dashboard pages that are one full-screen form with its own Save / Continue bar: no side menu, no bottom bar. */
export const isDashboardFormPath = (path: string | null | undefined) =>
  !!path && (hasOwnPhoneHeader(path) || /^\/dashboard\/stays\/[^/]+/.test(path));

/** On phones the interior setup's own step bar is the page header. */
export const hasOwnPhoneHeader = (path: string) => /^\/dashboard\/interior-profile\/setup(\/|$)/.test(path);
