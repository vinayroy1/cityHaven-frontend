// A finished listing whose owner still has to enter the email code. People open their mail app for the code and
// the browser closes the tab, or they come back in a new one: the form (photos included) is kept in this browser,
// so the listing can still be posted. One listing at a time, on this device only, for 3 days.
//
// localStorage holds a small mark (which form, which page, whose account), read without waiting.
// IndexedDB holds the values and the photo files.

import { APP_CONFIG } from "@/constants/app-config";
import type { ListingFormKind } from "@/lib/listingFunnel";
import type { StagedPhoto } from "@/lib/deferredUpload";

export const WAITING_MARK = "awasio.waitingListing";
const KEEP_MS = 3 * 24 * 60 * 60_000;
/** Browsers without Web Locks only: a tab that took the listing to post it is given this long before another may show it. */
const POSTING_MS = 2 * 60_000;

export type WaitingMark = {
  id: string;
  form: ListingFormKind;
  /** Page the form is on. */
  path: string;
  at: number;
  /** Account it belongs to; null until its owner has signed up. */
  userId: number | null;
};
/** `postingAt`: a post was started. `failed`: and it didn't go through. */
type Meta = { id: string; postingAt?: number; failed?: boolean };

const DB = "awasio-waiting-listing";
const STORE = "kv";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  });
}

/** Runs `work` in one transaction, so two tabs never interleave. Resolves once it is written. */
async function tx<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, done: (v: T) => void) => void): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      let out: T;
      t.oncomplete = () => resolve(out);
      t.onerror = t.onabort = () => reject(t.error);
      work(t.objectStore(STORE), (v) => {
        out = v;
      });
    });
  } finally {
    db.close();
  }
}

/** The signed-in account in this browser. */
function accountId(): number | null {
  try {
    if (!window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)) return null;
    const id = Number((JSON.parse(window.localStorage.getItem(APP_CONFIG.AUTH.USER_KEY) || "null") as { id?: unknown } | null)?.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function readMark(): WaitingMark | null {
  try {
    const m = JSON.parse(window.localStorage.getItem(WAITING_MARK) || "null") as WaitingMark | null;
    return m?.id && m.form && m.path ? m : null;
  } catch {
    return null;
  }
}

/** The listing waiting in this browser, if the person here may have it: never another account's. */
export function waitingListing(): WaitingMark | null {
  if (typeof window === "undefined") return null;
  const m = readMark();
  if (!m) return null;
  const me = accountId();
  if (Date.now() - m.at > KEEP_MS || (m.userId && me && m.userId !== me)) {
    void forgetWaitingListing();
    return null;
  }
  // Signed out (the session ended): it stays for when its owner signs in again.
  return m.userId && !me ? null : m;
}

/** Finished and signed up for by this account: only the code (or the last tap) is missing. */
export const ownWaitingListing = () => {
  const m = waitingListing();
  return m?.userId ? m : null;
};

/** The account was just created in the signup popup: the listing being posted is theirs. */
export function claimForAccount() {
  const m = readMark();
  const me = accountId();
  if (m && me && !m.userId) window.localStorage.setItem(WAITING_MARK, JSON.stringify({ ...m, userId: me }));
}

export const isStillWaiting = (id: string) => readMark()?.id === id;

/** Write the form (first time, or again after an edit). False when this browser can't keep it. */
export async function keepListing(id: string, form: ListingFormKind, values: unknown, photos: StagedPhoto[]): Promise<boolean> {
  const write = (withPhotos: StagedPhoto[]) =>
    tx<void>("readwrite", (store) => {
      const meta = store.get("meta");
      meta.onsuccess = () => {
        if ((meta.result as Meta | undefined)?.id !== id) {
          store.clear();
          store.put({ id } satisfies Meta, "meta");
        }
        store.put(values, "values");
        const keys = store.getAllKeys();
        keys.onsuccess = () => {
          const have = new Set(keys.result.map(String));
          for (const p of withPhotos) if (!have.delete(`photo:${p.url}`)) store.put(p, `photo:${p.url}`);
          for (const k of have) if (k.startsWith("photo:")) store.delete(k); // no longer on the form
        };
      };
    });
  try {
    await write(photos).catch((e) => {
      if (!photos.length) throw e;
      return write([]); // no room for the photos: the answers still matter
    });
    const old = readMark();
    const mark: WaitingMark = {
      id,
      form,
      path: window.location.pathname + window.location.search,
      at: old?.id === id ? old.at : Date.now(),
      userId: accountId() ?? (old?.id === id ? old.userId : null),
    };
    window.localStorage.setItem(WAITING_MARK, JSON.stringify(mark));
    return true;
  } catch {
    return false;
  }
}

export type KeptListing = {
  values: unknown;
  photos: StagedPhoto[];
  /** "free": nobody tried to post it yet. "posting": another tab is posting it now. "tried": a post was started and didn't finish. */
  state: "free" | "posting" | "tried";
};

export async function readListing(id: string): Promise<KeptListing | null> {
  try {
    const posting = await postingElsewhere(id);
    return await tx<KeptListing | null>("readonly", (store, done) => {
      done(null);
      const all = store.getAll();
      const keys = store.getAllKeys();
      keys.onsuccess = () => {
        const byKey = new Map(keys.result.map((k, i) => [String(k), all.result[i] as unknown]));
        const meta = byKey.get("meta") as Meta | undefined;
        if (meta?.id !== id || !byKey.has("values")) return;
        done({
          values: byKey.get("values"),
          photos: [...byKey].filter(([k]) => k.startsWith("photo:")).map(([, v]) => v as StagedPhoto),
          state: !meta.postingAt ? "free" : posting(meta) ? "posting" : "tried",
        });
      };
    });
  } catch {
    return null;
  }
}

// The tab that is posting holds a Web Lock. The browser drops it when that tab closes, reloads or crashes, so a
// post that never finished can't keep the listing from its owner.
let taken: string | null = null;
let unlock: (() => void) | null = null;
const lockName = (id: string) => `awasio.posting.${id}`;
const webLocks = () => (typeof navigator !== "undefined" ? (navigator.locks as LockManager | undefined) : undefined);
const recent = (meta: Meta) => !meta.failed && Date.now() - (meta.postingAt ?? 0) < POSTING_MS;

/** Says, for a listing whose post was started, whether a tab is still at it. */
async function postingElsewhere(id: string): Promise<(meta: Meta) => boolean> {
  const locks = webLocks();
  if (!locks) return recent;
  const held = (await locks.query()).held?.some((l) => l.name === lockName(id)) ?? false;
  return () => held;
}

/** False when another tab holds it. */
function lock(id: string): Promise<boolean> {
  const locks = webLocks();
  if (!locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    locks
      .request(lockName(id), { ifAvailable: true }, (got) => {
        if (!got) return resolve(false);
        return new Promise<void>((release) => {
          unlock = release;
          resolve(true);
        });
      })
      .catch(() => resolve(true));
  });
}

function letGo() {
  taken = null;
  unlock?.();
  unlock = null;
}

/**
 * Take the listing to post it. False when another tab is posting it or has posted it: the same form can be open twice.
 * `first`: only if no post was ever started. One that didn't finish may have reached the server, so its owner decides.
 */
export async function takeToPost(id: string, first = false): Promise<boolean> {
  if (taken === id) return true;
  try {
    if (!(await lock(id))) return false;
    taken = id;
    const ok = await tx<boolean>("readwrite", (store, done) => {
      done(false);
      const req = store.get("meta");
      req.onsuccess = () => {
        const meta = req.result as Meta | undefined;
        if (meta?.id !== id || (first && meta.postingAt) || (!webLocks() && recent(meta))) return;
        store.put({ id, postingAt: Date.now() } satisfies Meta, "meta");
        done(true);
      };
    });
    if (!ok) letGo();
    return ok;
  } catch {
    return true; // storage failed: posting matters more than the check
  }
}

/** The post this tab started didn't go through (or its form was closed): the listing can be opened and posted again. */
export async function postingFailed(): Promise<void> {
  const id = taken;
  if (!id) return;
  taken = null;
  const release = unlock;
  unlock = null;
  try {
    await tx<void>("readwrite", (store) => {
      const req = store.get("meta");
      req.onsuccess = () => {
        const meta = req.result as Meta | undefined;
        if (meta?.id === id) store.put({ ...meta, failed: true } satisfies Meta, "meta");
      };
    });
  } catch {
    /* storage unavailable */
  } finally {
    release?.();
  }
}

/** Posted, started over or signed out: nothing of it stays in this browser. */
export async function forgetWaitingListing(): Promise<void> {
  try {
    if (!window.localStorage.getItem(WAITING_MARK)) return;
    window.localStorage.removeItem(WAITING_MARK);
    await tx<void>("readwrite", (store) => void store.clear());
  } catch {
    /* storage unavailable */
  } finally {
    letGo();
  }
}
