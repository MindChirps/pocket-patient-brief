import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyData, completion, needsBackup, dataSchema } from "./models";
import { getData, setData, migrate, STORAGE_KEY } from "./storage";
import { briefText, formatDate } from "./brief";
let contents = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => contents.get(key) ?? null,
  setItem: (key: string, value: string) => {
    contents.set(key, value);
  },
};
beforeEach(() => {
  contents = new Map();
  vi.stubGlobal("window", { localStorage: memoryStorage });
  getData();
});
describe("PatientBrief local records", () => {
  it("saves and restores health records with schemaVersion 1", () => {
    const d = emptyData();
    d.profile.preferredName = "Ravi";
    expect(setData(d)).toBe(true);
    expect(getData().profile.preferredName).toBe("Ravi");
    expect(getData().meta.schemaVersion).toBe(1);
  });
  it("keeps a corrupt record instead of overwriting it", () => {
    contents.set(STORAGE_KEY, "not json");
    expect(getData()).toEqual(emptyData());
    expect(setData(emptyData())).toBe(false);
    expect(contents.get(STORAGE_KEY)).toBe("not json");
  });
  it("does not silently migrate unknown future versions", () => {
    expect(() => migrate({ ...emptyData(), meta: { schemaVersion: 2 } })).toThrow();
  });
  it("defaults to an Indian family caregiver", () => {
    const d = emptyData();
    expect(d.profile.country).toBe("India");
    expect(d.profile.isCaregiver).toBe(true);
  });
  it("requires a medicine brand field in stored data", () => {
    expect(
      dataSchema.safeParse({
        ...emptyData(),
        medications: [{ id: "1", dose: "1 tablet", frequency: "daily", type: "prescription" }],
      }).success,
    ).toBe(false);
  });
  it("retains +91 emergency phone numbers as text", () => {
    const d = emptyData();
    d.profile.emergencyContact.phone = "+91 98765 43210";
    setData(d);
    expect(getData().profile.emergencyContact.phone).toBe("+91 98765 43210");
  });
  it("accepts no more than three visit goals", () => {
    expect(
      dataSchema.safeParse({
        ...emptyData(),
        visits: [
          {
            id: "v",
            date: "01/12/2026",
            visitType: "follow-up",
            goalsForVisit: ["a", "b", "c", "d"],
            questions: [],
            completed: false,
          },
        ],
      }).success,
    ).toBe(false);
  });
  it("shows a backup reminder at 30 days", () => {
    const d = emptyData();
    d.meta.lastBackupAt = "2026-11-01T00:00:00Z";
    expect(needsBackup(d, Date.parse("2026-11-30T23:59:59Z"))).toBe(false);
    expect(needsBackup(d, Date.parse("2026-12-01T00:00:00Z"))).toBe(true);
  });
  it("starts completion at zero and counts six completed sections", () => {
    const d = emptyData();
    expect(completion(d)).toBe(0);
    d.profile.preferredName = "Ravi";
    d.profile.ageRange = "65-79";
    d.profile.sex = "Male";
    d.reviewedSections = [
      "Conditions",
      "Medicines",
      "Allergies",
      "Surgeries/procedures",
      "Care team",
    ];
    expect(completion(d)).toBe(100);
  });
  it("formats dates DD/MM/YYYY", () => {
    expect(formatDate(new Date(2026, 10, 30))).toBe("30/11/2026");
  });
  it("shares the full medicine list and medical disclaimer", () => {
    const d = emptyData();
    d.medications.push({
      id: "m",
      brandName: "Telma 40",
      genericName: "Telmisartan 40mg",
      dose: "1 tablet",
      frequency: "Daily",
      type: "prescription",
    });
    const text = briefText(d, "30/11/2026", "https://patientbrief.example");
    expect(text).toContain("Telma 40 (Telmisartan 40mg) | 1 tablet | Daily");
    expect(text).toContain("Patient/family-provided summary. Please verify. Not medical advice.");
  });
});
