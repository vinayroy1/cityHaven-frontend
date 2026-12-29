import { fullUrl } from "../mapper";

test("links typed without https:// are saved as full addresses", () => {
  expect(fullUrl("www.studio.com")).toBe("https://www.studio.com");
  expect(fullUrl(" instagram.com/abc ")).toBe("https://instagram.com/abc");
  expect(fullUrl("http://a.com")).toBe("http://a.com");
  expect(fullUrl("https://a.com/x")).toBe("https://a.com/x");
  expect(fullUrl("  ")).toBeNull();
  expect(fullUrl(null)).toBeNull();
});
