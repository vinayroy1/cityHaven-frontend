import { parseVerifyRequired } from "@/lib/quickSignup";

describe("parseVerifyRequired", () => {
  test("reads a VERIFY_REQUIRED body (object or JSON text)", () => {
    const body = { success: false, code: "VERIFY_REQUIRED", message: "Verify", errors: { reason: "DAILY_LIMIT" } };
    expect(parseVerifyRequired(body)).toEqual({ reason: "DAILY_LIMIT", message: "Verify" });
    expect(parseVerifyRequired(JSON.stringify(body))).toEqual({ reason: "DAILY_LIMIT", message: "Verify" });
  });

  test("ignores other errors", () => {
    expect(parseVerifyRequired({ code: "ACCOUNT_EXISTS" })).toBeNull();
    expect(parseVerifyRequired("Insufficient credits")).toBeNull();
    expect(parseVerifyRequired(undefined)).toBeNull();
  });
});

import { normaliseMobile } from "@/lib/quickSignup";

describe("normaliseMobile", () => {
  test("India: 10 bare digits, with or without +91 / 0", () => {
    expect(normaliseMobile("98765 43210", "IN")).toBe("9876543210");
    expect(normaliseMobile("+91 98765-43210", "IN")).toBe("9876543210");
    expect(normaliseMobile("919876543210", "IN")).toBe("9876543210");
    expect(normaliseMobile("09876543210", "IN")).toBe("9876543210");
    expect(normaliseMobile("12345 67890", "IN")).toBeNull();
  });

  test("other countries: +code + number", () => {
    expect(normaliseMobile("98012 34567", "NP")).toBe("+9779801234567");
    expect(normaliseMobile("+977 9801234567", "NP")).toBe("+9779801234567");
    expect(normaliseMobile("01712345678", "BD")).toBe("+8801712345678");
  });

  test("a number with another country's code is rejected", () => {
    expect(normaliseMobile("+91 9876543210", "NP")).toBeNull();
  });
});
