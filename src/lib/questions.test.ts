import { describe, expect, it } from "vitest";
import general from "@/data/questions/general.json";
import mibc from "@/data/questions/[Urothelial Bladder Carcinoma- MIBC].json";
import { buildQuestionList, moveQuestion } from "@/lib/questions";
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
