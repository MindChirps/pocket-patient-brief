import { describe, expect, it } from "vitest";
import { joinFrequency, splitFrequency } from "./medicine-options";

describe("medicine frequency", () => {
  it("joins pattern and food timing, and splits them back", () => {
    const v = joinFrequency("1-0-1 (morning & night)", "After food");
    expect(v).toBe("1-0-1 (morning & night) · After food");
    expect(splitFrequency(v)).toEqual({ pattern: "1-0-1 (morning & night)", food: "After food" });
  });
  it("keeps older free-text frequency as the pattern", () => {
    expect(splitFrequency("morning and night, after meals")).toEqual({
      pattern: "morning and night, after meals",
      food: "",
    });
  });
});
