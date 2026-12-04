/** Owners can upload videos into a listing's photo list; only Safari plays a video inside <img>, so callers render a real player. */
export const isVideoUrl = (url?: string | null): boolean => !!url && /\.(mp4|mov|webm|m4v|3gp)(\?|#|$)/i.test(url);
