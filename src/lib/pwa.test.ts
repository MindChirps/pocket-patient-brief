import { describe, expect, it } from "vitest";
import { refusesOffline } from "./pwa";
describe("Offline preview safety", () => {
  it("blocks localhost development registration", () =>
    expect(refusesOffline("localhost", false, false, false)).toBe(true));
  it("blocks iframe registration", () =>
    expect(refusesOffline("patientbrief.example", true, true, false)).toBe(true));
  it("blocks Lovable numbered and delegated-style previews", () => {
    expect(refusesOffline("id-preview-v2--abc.lovable.app", false, true, false)).toBe(true);
    expect(refusesOffline("preview--abc.gpt-eng.com", false, true, false)).toBe(true);
    expect(refusesOffline("project--abc-dev.lovable.app", false, true, false)).toBe(true);
    expect(refusesOffline("team.lovableproject.com", false, true, false)).toBe(true);
  });
  it("leaves published custom domains eligible", () =>
    expect(refusesOffline("preview-v2--shop.example.com", false, true, false)).toBe(false));
  it("supports the sw off kill switch", () =>
    expect(refusesOffline("patientbrief.example", false, true, true)).toBe(true));
});
