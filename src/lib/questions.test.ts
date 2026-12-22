import { describe, expect, it } from "vitest";
import general from "@/data/questions/general.json";
import mibc from "@/data/questions/[Urothelial Bladder Carcinoma- MIBC].json";
import {
  buildQuestionList,
  moveQuestion,
  sameQuestionMeaning,
  questionTiers,
  visitPurposeReady,
} from "@/lib/questions";
import type { VisitQuestion } from "@/lib/models";

const all = [...general, ...mibc];

describe("question libraries", () => {
  it("contains 25 general and 25 MIBC draft questions with no reviewer", () => {
    expect(general).toHaveLength(25);
    expect(mibc).toHaveLength(25);
    expect(all.every((question) => question.status === "draft")).toBe(true);
    expect(all.every((question) => question.reviewedBy === null)).toBe(true);
    expect(new Set(all.map((question) => question.id)).size).toBe(50);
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
