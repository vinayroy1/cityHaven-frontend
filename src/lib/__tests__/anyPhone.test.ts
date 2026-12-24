import { isValidAnyPhone, parseAnyPhone, telHref } from "@/lib/money";

// The rule the enquiry forms used before (India only).
const OLD = /^(\+?91|0)?[6-9]\d{9}$/;

test("every Indian number the old forms accepted is still accepted", () => {
  for (const raw of ["9876543210", "+919876543210", "919876543210", "09876543210", "6000000000"]) {
    expect(OLD.test(raw)).toBe(true);
    expect(parseAnyPhone(raw)).toEqual({ countryCode: "IN", local: raw.slice(-10) });
  }
  for (const raw of ["5876543210", "987654321", "abc", ""]) expect(isValidAnyPhone(raw)).toBe(false);
});

test("international numbers and the hint country", () => {
  expect(parseAnyPhone("+977 980-1234567")).toEqual({ countryCode: "NP", local: "9801234567" });
  expect(parseAnyPhone("+971 50 123 4567")?.countryCode).toBe("AE");
  expect(parseAnyPhone("9801234567", "NP")?.countryCode).toBe("NP");
  expect(parseAnyPhone("9801234567")?.countryCode).toBe("IN");
});

test("tel links dial the number's own country", () => {
  expect(telHref("9876543210")).toBe("tel:+919876543210");
  expect(telHref("+9779801234567")).toBe("tel:+9779801234567");
  expect(telHref("98765 43210")).toBe("tel:+919876543210");
});
