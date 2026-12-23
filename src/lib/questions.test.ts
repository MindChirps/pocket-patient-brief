import { describe, expect, it } from "vitest";
import general from "@/data/questions/general.json";
import mibc from "@/data/questions/[Urothelial Bladder Carcinoma- MIBC].json";
import {
  buildQuestionList,
  moveQuestion,
  sameQuestionMeaning,
  questionTiers,
  visitPurposeReady,
  compareLibraryQuality,
  libraryCandidates,
  meetsRequirements,
} from "@/lib/questions";
import type { VisitQuestion } from "@/lib/models";

const all = [...general, ...mibc];

describe("question libraries", () => {
  it("keeps unique stable IDs and explained, honestly labelled library entries", () => {
    expect(general).toHaveLength(25);
    expect(mibc).toHaveLength(24);
    expect(all.every((question) => question.status === "draft")).toBe(true);
    expect(all.every((question) => question.reviewedBy === null)).toBe(true);
    expect(new Set(all.map((question) => question.id)).size).toBe(all.length);
    expect(all.every((question) => question.whyAsk.trim().length > 0)).toBe(true);
    expect(all.some((question) => question.id === "mibc-018")).toBe(false);
    for (let i = 0; i < all.length; i++) {
      for (let j = 0; j < i; j++) expect(sameQuestionMeaning(all[i]!, all[j]!)).toBe(false);
    }
  });

  it("builds 12 unique library-only questions for a condition and visit", () => {
    const questions = buildQuestionList({
      condition: "Urothelial Bladder Carcinoma- MIBC",
      visitType: "Second opinion",
      worries: ["Treatment options", "Second opinion"],
    });
    expect(questions).toHaveLength(12);
    expect(new Set(questions.map((question) => question.id)).size).toBe(12);
    expect(questions.every((question) => question.source === "library")).toBe(true);
    expect(questions.some((question) => question.id.startsWith("mibc-"))).toBe(true);
  });

  it("uses Indian cost and PM-JAY questions when those worries are selected", () => {
    const questions = buildQuestionList({
      condition: "Urothelial Bladder Carcinoma- MIBC",
      visitType: "New diagnosis",
      worries: ["Cost & insurance", "Government schemes", "Clinical trials"],
      procedures: ["Radical cystectomy"],
    });
    expect(questions.map((question) => question.id)).toEqual(
      expect.arrayContaining(["gen-008", "gen-011", "mibc-019", "mibc-020", "mibc-021"]),
    );
  });

  it("uses only general questions for an unknown condition", () => {
    const questions = buildQuestionList({
      condition: "Asthma",
      visitType: "Routine follow-up",
      worries: [],
    });
    expect(questions.length).toBeGreaterThanOrEqual(10);
    expect(questions.length).toBeLessThanOrEqual(12);
    expect(questions.every((question) => question.id.startsWith("gen-"))).toBe(true);
  });

  it("returns the same questions for the same coach inputs", () => {
    const input = { condition: "MIBC", visitType: "Test results", worries: ["Prognosis"] };
    expect(buildQuestionList(input)).toEqual(buildQuestionList(input));
  });
});

describe("question reordering", () => {
  const question = (id: string, starred = false): VisitQuestion => ({
    id,
    text: id,
    theme: "Theme",
    source: "library",
    answer: "",
    notCovered: false,
    starred,
  });

  it("moves a question within the supplied visible group", () => {
    const questions = [question("a"), question("b"), question("c")];
    expect(
      moveQuestion(questions, "b", 1, [questions[1]!, questions[0]!, questions[2]!]).map(
        (q) => q.id,
      ),
    ).toEqual(["b", "a", "c"]);
  });
});

describe("reliable fallback rules", () => {
  it("ranks higher priority first and reviewed status next without outranking relevance", () => {
    const question = general[0]!;
    expect(
      compareLibraryQuality(
        { ...question, status: "draft", priority: 2 },
        { ...question, status: "reviewed", priority: 1 },
      ),
    ).toBeLessThan(0);
    expect(
      compareLibraryQuality({ ...question, status: "reviewed" }, { ...question, status: "draft" }),
    ).toBeLessThan(0);
    expect(
      compareLibraryQuality({ ...question, status: "draft" }, { ...question, status: "draft" }),
    ).toBe(0);
  });
  it("unlocks prerequisites only from Brief procedures or conditions on every selection path", () => {
    const stoma = {
      ...mibc.find((question) => question.id === "mibc-023")!,
      status: "draft" as const,
    };
    const surgery = {
      ...mibc.find((question) => question.id === "mibc-022")!,
      status: "draft" as const,
    };
    expect(meetsRequirements(stoma, { condition: "Bladder cancer" })).toBe(false);
    expect(
      meetsRequirements(stoma, { condition: "Bladder cancer", procedures: ["Cystectomy"] }),
    ).toBe(false);
    expect(
      meetsRequirements(stoma, { condition: "Bladder cancer", otherConditions: ["Urostomy"] }),
    ).toBe(true);
    expect(meetsRequirements(surgery, { condition: "Bladder cancer", procedures: ["TURBT"] })).toBe(
      true,
    );
    const plain = buildQuestionList({
      condition: "Bladder cancer",
      visitType: "Routine follow-up",
      worries: ["Daily living & caregiving"],
      visitPurpose: "Questions about stoma after surgery",
    });
    expect(plain.some((question) => question.id === stoma.id || question.id === surgery.id)).toBe(
      false,
    );
    const matched = buildQuestionList({
      condition: "Bladder cancer",
      visitType: "Routine follow-up",
      worries: ["Daily living & caregiving"],
      procedures: ["Cystectomy", "Ileal conduit stoma"],
    });
    expect(matched.map((question) => question.id)).toEqual(
      expect.arrayContaining([stoma.id, surgery.id]),
    );
    expect(libraryCandidates("Bladder cancer").some((question) => question.id === stoma.id)).toBe(
      false,
    );
    expect(
      libraryCandidates("Bladder cancer", { procedures: ["Stoma"] }).some(
        (question) => question.id === stoma.id,
      ),
    ).toBe(true);
  });
  it("requires at least ten trimmed characters of visit purpose", () => {
    expect(visitPurposeReady("123456789")).toBe(false);
    expect(visitPurposeReady(" 123456789 ")).toBe(false);
    expect(visitPurposeReady("1234567890")).toBe(true);
  });
  it("uses condition, visit type and worries, and puts purpose overlap first", () => {
    const questions = buildQuestionList({
      condition: "MIBC",
      visitType: "New diagnosis",
      worries: ["Cost & insurance"],
      visitPurpose: "Discuss the likely total cost of the treatment plan",
    });
    expect(questions.some((question) => question.id === "gen-008")).toBe(true);
    const tiers = questionTiers(questions);
    expect(tiers.top).toHaveLength(3);
    expect(tiers.top.every((question) => question.audience === "doctor")).toBe(true);
    expect(tiers.ifTime.length).toBeLessThanOrEqual(5);
    expect(tiers.more.length).toBeGreaterThan(0);
    expect(questions.find((question) => question.id === "gen-008")?.audience).toBe("billing");
    expect([...tiers.top, ...tiers.ifTime, ...tiers.more]).toHaveLength(questions.length);
  });
  it("excludes surgery and stoma questions not present in visit context", () => {
    const questions = buildQuestionList({
      condition: "MIBC",
      visitType: "Routine follow-up",
      worries: [],
      visitPurpose: "Blood glucose high since chemotherapy cycle two",
    });
    expect(questions.some((question) => /stoma|surgery|cystectomy/i.test(question.text))).toBe(
      false,
    );
    const top = questionTiers(questions).top;
    expect(top.every((question) => /symptom|side effect|contact/i.test(question.text))).toBe(true);
    expect(top.some((question) => /sexual|intimacy/i.test(question.text))).toBe(false);
  });
  it("deduplicates only the same theme with more than 60 percent word overlap", () => {
    const first = {
      text: "Which medicine changes should be made before travel?",
      theme: "Medicine changes",
    };
    expect(
      sameQuestionMeaning(first, {
        text: "Before travel, which changes should be made to my medicine?",
        theme: first.theme,
      }),
    ).toBe(true);
    expect(
      sameQuestionMeaning(first, {
        text: "Before travel, which changes should be made to my medicine?",
        theme: "Daily living",
      }),
    ).toBe(false);
    expect(
      sameQuestionMeaning(first, {
        text: "Which reports should I bring to the doctor?",
        theme: first.theme,
      }),
    ).toBe(false);
  });
});
