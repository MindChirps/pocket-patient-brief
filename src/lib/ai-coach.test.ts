import { describe, expect, it, vi } from "vitest";
import {
  aiInputSchema,
  parseCoachJson,
  coachValidationReason,
  aiOutputSchema,
  aiUnavailableReason,
  asVisitQuestions,
  defaultConsent,
  inferVisitType,
  makeAiInput,
  scrubText,
  validateAiOutput,
  urgentNote,
  withLibraryFallback,
  feedbackSchema,
  type AiOutput,
} from "./ai-coach";
import { emptyData } from "./models";
import { libraryCandidates } from "./questions";
const setup = {
  condition: "MIBC",
  situation: "Considering a second opinion",
  visitPurpose: "Review my treatment choices",
  visitType: "Second opinion",
  worries: ["Cost & insurance"],
  doctorSpecialty: "Urology",
};
const input = () => makeAiInput(emptyData(), setup, defaultConsent());
const validOutput = (): AiOutput => ({
  topQuestions: [
    {
      text: "What would a second opinion change about my current treatment plan?",
      audience: "doctor",
      whyNow: "I am considering a second opinion before deciding on treatment.",
    },
    {
      text: "Which records should I bring for a second opinion?",
      audience: "doctor",
      whyNow:
        "The records let the doctor compare the current treatment with the proposed alternatives.",
    },
    {
      text: "How soon should I arrange the second opinion?",
      audience: "doctor",
      whyNow: "The timing of my treatment decision is why I seek another opinion now.",
    },
  ],
  ifTime: libraryCandidates("MIBC")
    .slice(0, 2)
    .map((q) => ({
      libraryId: q.id,
      text: q.text,
      audience: "doctor",
      whyNow: "This supplements my main concern about a second opinion.",
    })),
  bringList: ["Latest reports", "All medicine strips"],
  redFlagNote: null,
});
describe("Step 4 consent and privacy", () => {
  it("withholds prerequisite questions when Brief procedures are not separately consented", () => {
    const data = emptyData();
    data.procedures = [{ id: "procedure", name: "Cystectomy with ileal conduit stoma" }];
    expect(
      makeAiInput(data, setup, defaultConsent()).libraryQuestions.some(
        (question) => question.id === "mibc-023",
      ),
    ).toBe(true);
    expect(
      makeAiInput(data, setup, { ...defaultConsent(), procedures: false }).libraryQuestions.some(
        (question) => question.id === "mibc-023",
      ),
    ).toBe(false);
  });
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
  it.each(["self", "father", "mother", "spouse", "other family"] as const)(
    "sends the approved %s relationship and respects its separate consent",
    (relationToPatient) => {
      const data = emptyData();
      data.profile.relationToPatient = relationToPatient;
      expect(makeAiInput(data, setup, defaultConsent()).speakerRelation).toBe(relationToPatient);
      expect(
        makeAiInput(data, setup, { ...defaultConsent(), speakerRelation: false }),
      ).not.toHaveProperty("speakerRelation");
    },
  );
  it("removes identifiers but preserves lab values and medicine strengths", () => {
    expect(
      scrubText(
        "Mail a@example.com call +91 98765 43210 on 09/12/2026 or 9 December 2026; code 123456. Glucose 200-230, 40mg",
      ),
    ).toBe("Mail call on or ; code . Glucose 200-230, 40mg");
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
  it("adds specialty, procedure names, current treatment and visit purpose without notes or doses", () => {
    const data = emptyData();
    data.conditions.push({
      id: "condition-id",
      name: "Bladder Cancer",
      status: "active",
      notes: "Chemotherapy, cycle 2",
    });
    data.medications.push({
      id: "medicine-id",
      brandName: "Private brand",
      genericName: "Private generic",
      dose: "200mg",
      frequency: "daily",
      reason: "Chemotherapy",
      type: "prescription",
    });
    data.procedures.push({
      id: "procedure-id",
      name: "TURBT",
      year: "2025",
      notes: "Private procedure note",
    });
    const payload = makeAiInput(
      data,
      {
        ...setup,
        condition: "Bladder Cancer",
        situation: "Blood glucose random high since 2nd chemo cycle, 200-230. What to do",
      },
      defaultConsent(),
    );
    expect(payload).toMatchObject({
      doctorSpecialty: "Urology",
      procedures: ["TURBT"],
      currentTreatment: "Chemotherapy, cycle 2; Chemotherapy",
      visitPurpose: "Review my treatment choices",
      statusNote: "Blood glucose random high since 2nd chemo cycle, 200-230. What to do",
    });
    expect(JSON.stringify(payload)).not.toContain("Private procedure note");
    expect(JSON.stringify(payload)).not.toContain("200mg");
    expect(JSON.stringify(payload)).not.toContain("Private generic");
  });
  it("can independently withhold every richer context field", () => {
    const consent = {
      ...defaultConsent(),
      doctorSpecialty: false,
      speakerRelation: false,
      procedures: false,
      currentTreatment: false,
      visitPurpose: false,
    };
    const payload = makeAiInput(emptyData(), setup, consent);
    expect(payload).not.toHaveProperty("doctorSpecialty");
    expect(payload).not.toHaveProperty("speakerRelation");
    expect(payload).not.toHaveProperty("procedures");
    expect(payload).not.toHaveProperty("currentTreatment");
    expect(payload).not.toHaveProperty("visitPurpose");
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
  it.each(["ageRange", "sex", "visitType", "speakerRelation"])(
    "rejects invalid %s enums",
    (key) => {
      expect(aiInputSchema.safeParse({ ...input(), [key]: "invalid" }).success).toBe(false);
    },
  );
  it.each([
    ["condition", 100],
    ["statusNote", 200],
    ["currentTreatment", 200],
    ["visitPurpose", 300],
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
    ["procedures", 10],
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
describe("concern-first output", () => {
  it("normalizes short top and supplementary lists to three and at least two", () => {
    expect(validateAiOutput(validOutput(), input()).topQuestions).toHaveLength(3);
    expect(aiOutputSchema.safeParse({ ...validOutput(), ifTime: [] }).success).toBe(false);
    expect(
      validateAiOutput(
        { ...validOutput(), topQuestions: validOutput().topQuestions.slice(0, 2), ifTime: [] },
        input(),
      ).topQuestions,
    ).toHaveLength(3);
    expect(validateAiOutput({ ...validOutput(), ifTime: [] }, input()).ifTime).toHaveLength(2);
    expect(
      aiOutputSchema.safeParse({
        ...validOutput(),
        ifTime: Array(6).fill(validOutput().ifTime[0]),
      }).success,
    ).toBe(false);
  });
  it("limits the bring list to three non-empty short strings during output validation", () => {
    expect(validateAiOutput(validOutput(), input()).bringList).toHaveLength(2);
    for (const bringList of [["", "Latest reports"], ["a".repeat(101)], Array(4).fill("Reports")]) {
      expect(aiOutputSchema.safeParse({ ...validOutput(), bringList }).success).toBe(false);
      expect(() => validateAiOutput({ ...validOutput(), bringList }, input())).toThrow();
    }
  });
  it("requires an approved audience but accepts an absent explanation", () => {
    const valid = validOutput();
    const wrongAudience = {
      ...valid,
      topQuestions: [
        { ...valid.topQuestions[0]!, audience: "family" },
        ...valid.topQuestions.slice(1),
      ],
    };
    expect(aiOutputSchema.safeParse(wrongAudience).success).toBe(false);
    const nurseTopQuestion = {
      ...validOutput(),
      topQuestions: [
        { ...validOutput().topQuestions[0]!, audience: "nurse" },
        ...validOutput().topQuestions.slice(1),
      ],
    };
    expect(aiOutputSchema.safeParse(nurseTopQuestion).success).toBe(false);
    const nurseSupplement = validOutput();
    nurseSupplement.ifTime[0]!.audience = "nurse";
    expect(aiOutputSchema.safeParse(nurseSupplement).success).toBe(true);
    const missingReason = validOutput();
    missingReason.topQuestions[0]!.whyNow = " ";
    expect(aiOutputSchema.safeParse(missingReason).success).toBe(true);
    expect(aiOutputSchema.safeParse(validOutput()).success).toBe(true);
  });
  it("rejects unknown library IDs and advice but repairs duplicate questions", () => {
    const unknown = validOutput();
    unknown.ifTime[0]!.libraryId = "unknown";
    expect(() => validateAiOutput(unknown, input())).toThrow();
    const advice = validOutput();
    advice.topQuestions[0]!.text = "Take two tablets.";
    expect(() => validateAiOutput(advice, input())).toThrow();
    const repeated = validOutput();
    repeated.topQuestions[1] = {
      text: "What changes to my current treatment plan could a second opinion bring?",
      audience: "doctor",
      whyNow: "This repeats the treatment-plan second-opinion concern.",
    };
    const repaired = validateAiOutput(repeated, input());
    expect(repaired.topQuestions).toHaveLength(3);
    expect(
      repaired.topQuestions.some((question) => question.text === repeated.topQuestions[1]?.text),
    ).toBe(false);
  });
  it("puts a who-and-how-soon question first for an urgent or cross-specialty concern", () => {
    const outsideInput = makeAiInput(
      emptyData(),
      {
        condition: "Bladder Cancer",
        situation: "Blood glucose random high since 2nd chemo cycle, 200-230. What to do",
        visitType: "New symptom / problem",
        worries: [],
        doctorSpecialty: "Gastroenterologist",
      },
      defaultConsent(),
    );
    const checked = validateAiOutput(validOutput(), outsideInput);
    expect(checked.topQuestions[0]?.text).toBe(
      "Who should manage these blood glucose readings, and how soon should the treating team be contacted?",
    );
    expect(checked.topQuestions[0]?.whyNow).toContain("Gastroenterologist");
    const diabetesInput = { ...outsideInput, doctorSpecialty: "Endocrinology" };
    expect(validateAiOutput(validOutput(), diabetesInput).topQuestions[0]?.text).toContain(
      "Who should manage these blood glucose readings",
    );
  });
  it("keeps top questions AI-authored and marks exact library supplements", () => {
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => "test-uuid") });
    const questions = asVisitQuestions(validOutput());
    expect(questions.slice(0, 3).every((question) => question.source === "ai")).toBe(true);
    expect(questions.slice(0, 3).every((question) => question.theme === "Main concern")).toBe(true);
    expect(questions[3]?.source).toBe("library");
    expect(questions[0]?.whyNow).toContain("second opinion");
    vi.unstubAllGlobals();
  });
  it("strips fences and surrounding text before parsing without changing the JSON", () => {
    expect(
      parseCoachJson(
        "Here is the answer:\n```json\n" + JSON.stringify(validOutput()) + "\n``` Done.",
      ),
    ).toEqual(validOutput());
    expect(() => parseCoachJson("not JSON")).toThrow("JSON parse error");
  });
  it.each([1, 2, 4])("repairs %i main questions and defaults absent optional fields", (count) => {
    const questions = validOutput().topQuestions;
    const topQuestions =
      count === 4
        ? [
            ...questions,
            {
              text: "What support can help with travel to a second opinion?",
              audience: "doctor",
              whyNow: "",
            },
          ]
        : questions.slice(0, count);
    const repaired = validateAiOutput({ topQuestions, ifTime: [] }, input());
    expect(repaired.topQuestions).toHaveLength(3);
    expect(repaired.ifTime).toHaveLength(2);
    expect(repaired.bringList).toEqual([]);
    expect(repaired.redFlagNote).toBe(null);
    expect(repaired.topQuestions[0]?.text).toBe(questions[0]?.text);
  });
  it("uses canonical library whyAsk for an empty explanation, otherwise keeps it empty", () => {
    const output = validOutput();
    output.topQuestions[0]!.whyNow = "";
    output.ifTime[0]!.whyNow = "";
    const repaired = validateAiOutput(output, input());
    expect(repaired.topQuestions[0]?.whyNow).toBe("");
    expect(repaired.ifTime[0]?.whyNow).toBe(libraryCandidates("MIBC")[0]?.whyAsk);
  });
  it("trims supplementary extras to five unique questions", () => {
    const ifTime = libraryCandidates("MIBC")
      .slice(0, 8)
      .map((question) => ({
        text: question.text,
        audience: "doctor",
        whyNow: question.whyAsk,
        libraryId: question.id,
      }));
    expect(validateAiOutput({ ...validOutput(), ifTime }, input()).ifTime).toHaveLength(5);
  });
  it("does not log unsafe error messages or unknown field values", () => {
    expect(coachValidationReason(new Error("PRIVATE patient value"))).toBe(
      "output validation error",
    );
    const invalid = aiOutputSchema.safeParse({
      ...validOutput(),
      "PRIVATE patient value": "SECRET",
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success)
      expect(coachValidationReason(invalid.error)).toBe("output: unrecognized_keys");
  });
  it("does not invent an optional situation or use worries as the visit purpose", () => {
    const payload = makeAiInput(
      emptyData(),
      { ...setup, situation: "", visitPurpose: "Discuss my new symptoms" },
      defaultConsent(),
    );
    expect(payload).not.toHaveProperty("statusNote");
    expect(payload.visitPurpose).toBe("Discuss my new symptoms");
  });
  it("changes a routine visit to a new problem for a new abnormal reading", () => {
    expect(
      inferVisitType(
        "Routine follow-up",
        "Blood glucose random high since 2nd chemo cycle, 200-230. What to do",
      ),
    ).toBe("New symptom / problem");
    expect(inferVisitType("Routine follow-up", "Usual medication review")).toBe(
      "Routine follow-up",
    );
  });
});
describe("fallback and urgent warnings", () => {
  it("returns a reason on errors including 429", async () => {
    const error = Object.assign(new Error("private response body"), { status: 429 });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await withLibraryFallback(
        () => Promise.reject(error),
        (reason) => reason,
      ),
    ).toBe("daily limit reached");
    expect(log).toHaveBeenCalledWith("AI Coach request failed", { code: 429 });
    expect(JSON.stringify(log.mock.calls)).not.toContain("private response body");
    log.mockRestore();
  });
  it("falls back after 15 seconds and ignores a late result", async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const pending = withLibraryFallback(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("late"), 20_000)),
      (reason) => reason,
    );
    await vi.advanceTimersByTimeAsync(14_999);
    let completed = false;
    void pending.then(() => {
      completed = true;
    });
    await Promise.resolve();
    expect(completed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toBe("request timed out");
    expect(log).toHaveBeenCalledWith("AI Coach request failed", { code: "timeout" });
    log.mockRestore();
    vi.useRealTimers();
  });
  it("maps provider failures to short visible reasons", () => {
    expect(aiUnavailableReason(401)).toBe("provider authentication failed");
    expect(aiUnavailableReason(429)).toBe("daily limit reached");
    expect(aiUnavailableReason(502)).toBe("AI returned an unusable answer");
  });
  it.each(["chest pain", "trouble breathing", "sudden weakness", "confusion", "suicidal thoughts"])(
    "warns about %s and includes 112 in India",
    (symptom) => {
      expect(urgentNote({ country: "India", statusNote: symptom })).toContain("112 in India");
    },
  );
  it("gives urgent symptoms and prompt-team advice for an abnormal glucose reading", () => {
    const note = urgentNote({
      country: "India",
      statusNote: "Blood glucose random high since 2nd chemo cycle, 200-230. What to do",
    });
    expect(note).toContain("Contact your treating team soon");
    expect(note).toContain("confusion, fainting, persistent vomiting");
    expect(note).toContain("112 in India");
  });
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
  it("accepts the automatically assigned new-problem visit type", () => {
    expect(
      feedbackSchema.safeParse({ ...feedback, visit_type: "New symptom / problem" }).success,
    ).toBe(true);
  });
});
