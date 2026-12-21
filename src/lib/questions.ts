import generalJson from "@/data/questions/general.json";
import mibcJson from "@/data/questions/[Urothelial Bladder Carcinoma- MIBC].json";
import type { VisitQuestion } from "@/lib/models";

export const VISIT_TYPES = [
  "New diagnosis",
  "Second opinion",
  "Treatment change",
  "Routine follow-up",
  "Test results",
  "New symptom / problem",
] as const;

export const WORRY_OPTIONS = [
  "Treatment options",
  "Side effects",
  "Quality of life",
  "Cost & insurance",
  "Government schemes",
  "Clinical trials",
  "Prognosis",
  "Daily living & caregiving",
  "Second opinion",
  "Medicine changes",
  "Other",
] as const;

export type LibraryQuestion = {
  id: string;
  text: string;
  theme: string;
  visitTypes: string[];
  whyAsk: string;
  reviewedBy: string | null;
  status: "draft" | "reviewed";
};

type Candidate = {
  question: LibraryQuestion;
  conditionSpecific: boolean;
  order: number;
};

const generalQuestions = generalJson as LibraryQuestion[];
const conditionLibraries = [
  {
    name: "Urothelial Bladder Carcinoma- MIBC",
    aliases: ["urothelialbladdercarcinoma", "mibc", "muscleinvasivebladdercancer", "bladdercancer"],
    questions: mibcJson as LibraryQuestion[],
  },
];

function normaliseCondition(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function findConditionLibrary(condition: string) {
  const sought = normaliseCondition(condition);
  if (!sought) return undefined;
  return conditionLibraries.find((library) =>
    library.aliases.some(
      (alias) => sought.includes(alias) || (sought.length >= 6 && alias.includes(sought)),
    ),
  );
}

export function libraryCandidates(condition: string): LibraryQuestion[] {
  return [...(findConditionLibrary(condition)?.questions ?? []), ...generalQuestions].slice(0, 60);
}

/** Deterministic library-only coach: worries first, then condition questions, with general questions filling gaps. */
export function buildQuestionList(input: {
  condition: string;
  visitType: string;
  worries: string[];
}): VisitQuestion[] {
  const condition = findConditionLibrary(input.condition);
  const candidates: Candidate[] = [
    ...(condition?.questions ?? []).map((question, order) => ({
      question,
      conditionSpecific: true,
      order,
    })),
    ...generalQuestions.map((question, order) => ({
      question,
      conditionSpecific: false,
      order,
    })),
  ];
  const ranked = candidates
    .filter(
      ({ question }) =>
        question.visitTypes.includes(input.visitType) ||
        (input.visitType === "New symptom / problem" &&
          question.visitTypes.includes("Routine follow-up")),
    )
    .sort((a, b) => {
      const aWorry = input.worries.includes(a.question.theme) ? 1 : 0;
      const bWorry = input.worries.includes(b.question.theme) ? 1 : 0;
      if (aWorry !== bWorry) return bWorry - aWorry;
      if (a.conditionSpecific !== b.conditionSpecific) return a.conditionSpecific ? -1 : 1;
      return a.order - b.order;
    });
  return ranked.slice(0, 12).map(({ question }) => ({
    id: question.id,
    text: question.text,
    theme: question.theme,
    whyAsk: question.whyAsk,
    source: "library",
    answer: "",
    notCovered: false,
    starred: false,
  }));
}

export function orderedQuestions(questions: VisitQuestion[]): VisitQuestion[] {
  return questions
    .map((question, index) => ({ question, index }))
    .sort((a, b) => {
      if (a.question.starred !== b.question.starred) return a.question.starred ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ question }) => question);
}

/** Reorder using the visible starred-first order while retaining the saved array's stable order. */
export function libraryQuestion(id: string): LibraryQuestion | undefined {
  return [...generalQuestions, ...conditionLibraries.flatMap((library) => library.questions)].find(
    (question) => question.id === id,
  );
}

export function moveQuestion(
  questions: VisitQuestion[],
  id: string,
  direction: -1 | 1,
  visibleOrder = orderedQuestions(questions),
): VisitQuestion[] {
  const visible = visibleOrder;
  const visibleIndex = visible.findIndex((question) => question.id === id);
  const target = visible[visibleIndex + direction];
  if (visibleIndex < 0 || !target) return questions;
  const next = [...questions];
  const from = next.findIndex((question) => question.id === id);
  const to = next.findIndex((question) => question.id === target.id);
  if (from < 0 || to < 0) return questions;
  [next[from], next[to]] = [next[to] as VisitQuestion, next[from] as VisitQuestion];
  return next;
}
