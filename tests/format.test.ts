import { describe, expect, it } from "vitest";
import {
  formatIndianNumber,
  formatINR,
  formatMonthLabel,
  parseRupeeInput,
} from "@/lib/format";

describe("Indian currency & month formatting", () => {
  it("formats numbers using Indian digit grouping", () => {
    expect(formatIndianNumber(0)).toBe("0");
    expect(formatIndianNumber(950)).toBe("950");
    expect(formatIndianNumber(1000)).toBe("1,000");
    expect(formatIndianNumber(12345)).toBe("12,345");
    expect(formatIndianNumber(132300)).toBe("1,32,300");
    expect(formatIndianNumber(12345678)).toBe("1,23,45,678");
    expect(formatIndianNumber(-132300)).toBe("-1,32,300");
  });

  it("formats INR values with rupee symbol", () => {
    expect(formatINR(132300)).toBe("₹1,32,300");
    expect(formatINR(-4500)).toBe("-₹4,500");
    expect(formatINR(4500, { showSign: true })).toBe("+₹4,500");
  });

  it("parses formatted rupee input strings back to integers", () => {
    expect(parseRupeeInput("1,32,300")).toBe(132300);
    expect(parseRupeeInput("₹ 85,000")).toBe(85000);
    expect(parseRupeeInput("")).toBe(0);
    expect(parseRupeeInput("abc")).toBe(0);
  });

  it("formats YYYY-MM month strings", () => {
    expect(formatMonthLabel("2026-12")).toContain("2026");
    expect(formatMonthLabel("invalid")).toBe("invalid");
  });
});
