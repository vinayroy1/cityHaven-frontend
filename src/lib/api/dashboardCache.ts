/**
 * How long a private list stays in memory after its page is left (seconds). Opening the page again shows it at
 * once; FRESHEN then fetches the latest in the background.
 */
export const KEEP_LIST = 600;
/** Hook option for dashboard pages: refetch on opening when the saved copy is older than this many seconds. */
export const FRESHEN = { refetchOnMountOrArgChange: 30 } as const;
