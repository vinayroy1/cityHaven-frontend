/* Two tabs = two copies of the module sharing one storage and one set of locks. */
type Tab = typeof import("@/lib/waitingListing/store");
export {};

// Just enough IndexedDB for ./store: one object store, a transaction completes once its requests are done.
function fakeIndexedDb() {
  const data = new Map<string, unknown>();
  const transaction = () => {
    let pending = 0;
    const t: { oncomplete?: () => void; objectStore: () => unknown } = { objectStore: () => store };
    const settle = () => queueMicrotask(() => pending === 0 && t.oncomplete?.());
    const req = (get: () => unknown) => {
      const r: { result?: unknown; onsuccess?: () => void } = {};
      pending++;
      queueMicrotask(() => {
        r.result = get();
        r.onsuccess?.();
        pending--;
        settle();
      });
      return r;
    };
    const store = {
      get: (k: string) => req(() => structuredClone(data.get(k))),
      getAll: () => req(() => [...data.values()]),
      getAllKeys: () => req(() => [...data.keys()]),
      put: (v: unknown, k: string) => req(() => data.set(k, v)),
      delete: (k: string) => req(() => data.delete(k)),
      clear: () => req(() => data.clear()),
    };
    settle();
    return t;
  };
  return {
    open: () => {
      const r: { result?: unknown; onsuccess?: () => void } = { result: { transaction, close: () => undefined } };
      queueMicrotask(() => r.onsuccess?.());
      return r;
    },
  };
}
const held = new Map<string, () => void>();
const fakeLocks = {
  query: async () => ({ held: [...held.keys()].map((name) => ({ name })) }),
  request: async (name: string, _o: unknown, cb: (l: unknown) => unknown) => {
    if (held.has(name)) return cb(null);
    await new Promise<void>((free) => {
      held.set(name, free);
      void Promise.resolve(cb({ name })).then(() => free());
    });
    held.delete(name);
  },
};
const settled = () => new Promise((r) => setTimeout(r));
const closeTab = async () => {
  held.forEach((free) => free()); // what the browser does with a closed tab's locks
  await settled();
};
async function openTab(): Promise<Tab> {
  let m!: Tab;
  await jest.isolateModulesAsync(async () => {
    m = await import("@/lib/waitingListing/store");
  });
  return m;
}
const twoTabs = async () => [await openTab(), await openTab()];

const g = globalThis as unknown as { indexedDB: unknown; structuredClone?: unknown };
beforeEach(() => {
  g.structuredClone ??= (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  g.indexedDB = fakeIndexedDb();
  held.clear();
  localStorage.clear();
});
const setLocks = (v: unknown) => Object.defineProperty(navigator, "locks", { value: v, configurable: true });

describe.each([["Web Locks", fakeLocks], ["an old browser", undefined]])("with %s", (_n, locks) => {
  beforeEach(() => setLocks(locks));

  test("two tabs: only one posts, and nothing is left after", async () => {
    const [a, b] = await twoTabs();
    await a.keepListing("1", "property", { city: "Pune" }, []);
    expect(await a.takeToPost("1")).toBe(true);
    expect(await a.takeToPost("1")).toBe(true); // the same tab again
    expect(await b.takeToPost("1")).toBe(false);
    expect((await b.readListing("1"))?.state).toBe("posting");
    await a.forgetWaitingListing();
    expect(await b.readListing("1")).toBeNull();
    expect(await b.takeToPost("1")).toBe(false);
  });

  test("a failed post: opened and posted again at once, but never by itself", async () => {
    const [a, b] = await twoTabs();
    await a.keepListing("1", "property", { city: "Pune" }, []);
    await a.takeToPost("1", true);
    await a.postingFailed();
    await settled();
    expect(await b.readListing("1")).toMatchObject({ state: "tried", values: { city: "Pune" } });
    expect(await b.takeToPost("1", true)).toBe(false);
    await settled();
    expect(await b.takeToPost("1")).toBe(true);
  });
});

test("the tab closes while posting (31 Dec, user on Android): the next tab gets the listing back", async () => {
  setLocks(fakeLocks);
  const [a, b] = await twoTabs();
  await a.keepListing("1", "property", { city: "Pune" }, []);
  await a.takeToPost("1");
  await closeTab();
  expect((await b.readListing("1"))?.state).toBe("tried");
  expect(await b.takeToPost("1")).toBe(true);
});
