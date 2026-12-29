type Store = typeof import("../countryStore");

const freshStore = (): Store => {
  let store!: Store;
  jest.isolateModules(() => {
    store = require("../countryStore"); // eslint-disable-line @typescript-eslint/no-require-imports
  });
  return store;
};

describe("a listing page shows its own country in the header", () => {
  let store: Store;
  beforeEach(() => {
    for (const name of ["awasio_country", "awasio_country_src"]) document.cookie = `${name}=; path=/; max-age=0`;
    store = freshStore();
  });

  it("while the page is open, then goes back, saving nothing", () => {
    const seen: string[] = [];
    const listen = (e: Event) => seen.push((e as CustomEvent<string>).detail);
    window.addEventListener(store.EVENT, listen);
    const end = store.showPageCountry("US");
    expect(store.getSelectedCountry()).toBe("US");
    expect(document.cookie).not.toContain("awasio_country");
    end();
    expect(store.getSelectedCountry()).toBe("IN");
    expect(seen).toEqual(["US", "IN"]);
    window.removeEventListener(store.EVENT, listen);
  });

  it("a location guess doesn't replace it, and is used after the page closes", () => {
    const end = store.showPageCountry("US");
    store.setSelectedCountry("AE", "auto");
    expect(store.getSelectedCountry()).toBe("US");
    end();
    expect(store.getSelectedCountry()).toBe("AE");
  });

  it.each(["manual", "profile"] as const)("a %s country already saved wins", (source) => {
    store.setSelectedCountry("IN", source);
    store.showPageCountry("US");
    expect(store.getSelectedCountry()).toBe("IN");
  });

  it.each(["manual", "profile"] as const)("a %s country set while the page is open wins, even India", (source) => {
    const end = store.showPageCountry("US");
    expect(store.setSelectedCountry("IN", source)).toBe(true);
    expect(store.getSelectedCountry()).toBe("IN");
    end();
    expect(store.getSelectedCountry()).toBe("IN");
  });

  it("moving to another country's page: the old page's end doesn't undo the new one", () => {
    const endUs = store.showPageCountry("US");
    const endAe = store.showPageCountry("AE");
    endUs();
    expect(store.getSelectedCountry()).toBe("AE");
    endAe();
    expect(store.getSelectedCountry()).toBe("IN");
  });
});
