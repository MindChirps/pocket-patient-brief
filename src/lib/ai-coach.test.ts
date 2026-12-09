import { describe, expect, it, vi } from "vitest";
import {
  aiInputSchema,
  defaultConsent,
  makeAiInput,
  scrubText,
  validateAiOutput,
  urgentNote,
  withLibraryFallback,
  feedbackSchema,
} from "./ai-coach";
import { emptyData } from "./models";
import { libraryCandidates } from "./questions";
const setup = {
  condition: "MIBC",
  situation: "Considering a second opinion",
  visitType: "Second opinion",
  worries: ["Cost & insurance"],
};
const input = () => makeAiInput(emptyData(), setup, defaultConsent());
const validOutput = () => ({
  questions: libraryCandidates("MIBC")
    .slice(0, 8)
    .map((q) => ({
      libraryId: q.id,
      text: q.text,
      theme: q.theme,
      whyAsk: q.whyAsk,
      source: "library",
    })),
  redFlagNote: null,
});
describe("Step 4 consent and privacy", () => {
  it("leaves generic medicines unticked by default and excludes names and visit identifiers", () => {
    const data = emptyData();
    data.profile.preferredName = "Private Person";
    data.medications.push({
      id: "rx-id",
      brandName: "Private brand",
      genericName: "Telmisartan",
      dose: "1",
      frequency: "1-0-0",
      type: "prescription",
    });
    const payload = makeAiInput(data, setup, defaultConsent());
    expect(payload).not.toHaveProperty("medications");
    expect(JSON.stringify(payload)).not.toContain("Private Person");
    expect(JSON.stringify(payload)).not.toContain("rx-id");
    expect(
      makeAiInput(data, setup, { ...defaultConsent(), medications: true }).medications,
    ).toEqual(["Telmisartan"]);
  });
  it("sends only checked personal fields, plus public library text", () => {
    const consent = Object.fromEntries(
      Object.keys(defaultConsent()).map((key) => [key, false]),
    ) as ReturnType<typeof defaultConsent>;
    expect(Object.keys(makeAiInput(emptyData(), setup, consent))).toEqual(["libraryQuestions"]);
    expect(
      makeAiInput(emptyData(), setup, consent).libraryQuestions.every((q) =>
        q.id.startsWith("gen-"),
      ),
    ).toBe(true);
  });
  it("removes email, phone, numerical and written dates, and runs of 6+ digits", () => {
    expect(
      scrubText(
        "Mail a@example.com call +91 98765 43210 on 09/12/2026 or 9 December 2026; code 123456. 40mg",
      ),
    ).toBe("Mail call on or ; code . 40mg");
  });
  it("removes known patient, doctor and hospital names from approved free text", () => {
    const data = emptyData();
    data.profile.preferredName = "Private Person";
    data.careTeam.push({
      id: "doctor-id",
      name: "Dr Private",
      specialty: "Urology",
      hospitalOrClinic: "Private Hospital",
    });
    const payload = makeAiInput(
      data,
      { ...setup, situation: "Private Person saw Dr Private at Private Hospital" },
      defaultConsent(),
    );
    expect(payload.statusNote).toBe("saw at");
  });
  it("rejects any unknown top-level or nested library keys", () => {
    expect(aiInputSchema.safeParse({ ...input(), doctorName: "No" }).success).toBe(false);
    const payload = input();
    expect(
      aiInputSchema.safeParse({
        ...payload,
        libraryQuestions: payload.libraryQuestions.map((q) => ({ ...q, notes: "No" })),
      }).success,
    ).toBe(false);
  });
  it.each(["ageRange", "sex", "visitType"])("rejects invalid %s enums", (key) => {
    expect(aiInputSchema.safeParse({ ...input(), [key]: "invalid" }).success).toBe(false);
  });
  it.each([
    ["condition", 100],
    ["statusNote", 200],
  ])("limits %s to %i characters", (key, length) => {
    expect(aiInputSchema.safeParse({ ...input(), [key]: "a".repeat(Number(length)) }).success).toBe(
      true,
    );
    expect(
      aiInputSchema.safeParse({ ...input(), [key]: "a".repeat(Number(length) + 1) }).success,
    ).toBe(false);
  });
  it.each([
    ["otherConditions", 10],
    ["medications", 20],
  ])("limits %s to %i entries", (key, length) => {
    expect(
      aiInputSchema.safeParse({ ...input(), [key]: Array(Number(length)).fill("name") }).success,
    ).toBe(true);
    expect(
      aiInputSchema.safeParse({ ...input(), [key]: Array(Number(length) + 1).fill("name") })
        .success,
    ).toBe(false);
  });
  it("rejects more than 60 library questions", () => {
    const q = { id: "gen-001", text: "What next?" };
    expect(aiInputSchema.safeParse({ libraryQuestions: Array(60).fill(q) }).success).toBe(true);
    expect(aiInputSchema.safeParse({ libraryQuestions: Array(61).fill(q) }).success).toBe(false);
  });
});
describe("Step 4 output and fallback", () => {
  it("permits 8–12 library selections and at most 3 new questions", () => {
    expect(validateAiOutput(validOutput(), input()).questions).toHaveLength(8);
    const newQuestion = {
      libraryId: null,
      text: "Could support at home help?",
      theme: "Daily living",
      whyAsk: "Discuss support",
      source: "ai",
    };
    expect(
      validateAiOutput(
        {
          ...validOutput(),
          questions: [...validOutput().questions, ...Array(3).fill(newQuestion)],
        },
        input(),
      ).questions,
    ).toHaveLength(11);
    expect(() =>
      validateAiOutput(
        {
          ...validOutput(),
          questions: [...validOutput().questions, ...Array(4).fill(newQuestion)],
        },
        input(),
      ),
    ).toThrow();
    expect(() =>
      validateAiOutput(
        { ...validOutput(), questions: validOutput().questions.slice(0, 7) },
        input(),
      ),
    ).toThrow();
    const thirteen = libraryCandidates("MIBC")
      .slice(0, 13)
      .map((q) => ({
        libraryId: q.id,
        text: q.text,
        theme: q.theme,
        whyAsk: q.whyAsk,
        source: "library",
      }));
    expect(() => validateAiOutput({ questions: thirteen, redFlagNote: null }, input())).toThrow();
  });
  it("rejects unknown IDs, duplicates, incorrect source and advice statements", () => {
    for (const change of [
      { libraryId: "unknown" },
      { source: "ai" },
      { text: "Take two tablets." },
    ]) {
      const output = validOutput();
      const first = output.questions[0];
      if (!first) throw new Error("Missing fixture");
      output.questions[0] = { ...first, ...change };
      expect(() => validateAiOutput(output, input())).toThrow();
    }
    const output = validOutput();
    const first = output.questions[0];
    if (!first) throw new Error("Missing fixture");
    output.questions[1] = first;
    expect(() => validateAiOutput(output, input())).toThrow();
  });
  it("returns the library on errors including 429", async () => {
    expect(await withLibraryFallback(() => Promise.reject(new Error("429")), "library")).toBe(
      "library",
    );
  });
  it("falls back after 15 seconds and ignores a late result", async () => {
    vi.useFakeTimers();
    const pending = withLibraryFallback(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("late"), 20_000)),
      "library",
    );
    await vi.advanceTimersByTimeAsync(14_999);
    let completed = false;
    void pending.then(() => {
      completed = true;
    });
    await Promise.resolve();
    expect(completed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toBe("library");
    vi.useRealTimers();
  });
  it.each(["chest pain", "trouble breathing", "sudden weakness", "confusion", "suicidal thoughts"])(
    "warns about %s and includes 112 in India",
    (symptom) => {
      expect(urgentNote({ country: "India", statusNote: symptom })).toContain("112 in India");
    },
  );
});
describe("anonymous feedback", () => {
  const feedback = {
    used_in_visit: true,
    covered_something_new: false,
    visit_type: "Second opinion",
    comment: "",
    app_version: "1.0.0",
  };
  it("limits comments to 500 characters", () => {
    expect(feedbackSchema.safeParse({ ...feedback, comment: "a".repeat(500) }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...feedback, comment: "a".repeat(501) }).success).toBe(false);
  });
  it("rejects health record IDs or extra fields", () => {
    expect(feedbackSchema.safeParse({ ...feedback, visitId: "private" }).success).toBe(false);
  });
});
