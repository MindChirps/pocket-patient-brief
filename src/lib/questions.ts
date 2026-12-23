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
  /** Higher values win ties after purpose, worries and condition relevance. */
  priority?: number;
  requires?: string[];
};

type Candidate = {
  question: LibraryQuestion;
  conditionSpecific: boolean;
  order: number;
};

export function compareLibraryQuality(a: LibraryQuestion, b: LibraryQuestion): number {
  return (
    (b.priority ?? 0) - (a.priority ?? 0) ||
    (a.status === b.status ? 0 : a.status === "reviewed" ? -1 : 1)
  );
}

export function visitPurposeReady(value: string): boolean {
  return value.trim().length >= 10;
}

export function questionAudience(theme: string): NonNullable<VisitQuestion["audience"]> {
  if (/cost|insurance|scheme/i.test(theme)) return "billing";
  if (/medicine/i.test(theme)) return "pharmacist";
  if (/caregiving|daily living|stoma care/i.test(theme)) return "nurse";
  return "doctor";
}

const stopWords = new Set(
  "a an the i my we our you your me us is are do does did can could should would what which how when for to of in on with about and or this that have has been at from please doctor nurse".split(
    " ",
  ),
);
function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((word) => word.length > 2 && !stopWords.has(word)),
  );
}
export function sameQuestionMeaning(
  a: { text: string; theme?: string },
  b: { text: string; theme?: string },
): boolean {
  const left = words(a.text);
  const right = words(b.text);
  if (a.text.toLowerCase().trim() === b.text.toLowerCase().trim()) return true;
  const shared = [...left].filter((word) => right.has(word)).length;
  const sameTheme = !a.theme || !b.theme || a.theme === b.theme;
  // These canonical library variants ask the same urgent-symptom question.
  const urgentSymptoms = (text: string) =>
    /symptom/i.test(text) && /urgent|medical help/i.test(text);
  if (sameTheme && urgentSymptoms(a.text) && urgentSymptoms(b.text)) return true;
  return (
    sameTheme && left.size > 0 && right.size > 0 && shared / Math.max(left.size, right.size) > 0.6
  );
}

export function questionTiers(questions: VisitQuestion[]) {
  const ordered = orderedQuestions(questions);
  const explicit = questions.some((question) => question.tier);
  const top = explicit
    ? ordered.filter((question) => question.tier === "top").slice(0, 3)
    : ordered
        .filter((question) => (question.audience ?? questionAudience(question.theme)) === "doctor")
        .slice(0, 3);
  const rest = ordered.filter((question) => !top.includes(question));
  const ifTime = (explicit ? rest.filter((question) => question.tier === "ifTime") : rest).slice(
    0,
    5,
  );
  return { top, ifTime, more: rest.filter((question) => !ifTime.includes(question)) };
}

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

export function meetsRequirements(
  question: LibraryQuestion,
  context: { condition: string; procedures?: string[]; otherConditions?: string[] },
): boolean {
  const recorded = [
    context.condition,
    ...(context.procedures ?? []),
    ...(context.otherConditions ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return (question.requires ?? []).every((requirement) => {
    if (requirement === "surgery")
      return /\bsurgery\b|\boperation\b|cystectomy|turbt|resection|bladder removal|urinary diversion|urostomy/i.test(
        recorded,
      );
    if (requirement === "stoma") return /stoma|ostomy|ileal conduit/i.test(recorded);
    return recorded.includes(requirement.toLowerCase());
  });
}

export function libraryCandidates(
  condition: string,
  context?: { procedures?: string[]; otherConditions?: string[] },
): LibraryQuestion[] {
  return [...(findConditionLibrary(condition)?.questions ?? []), ...generalQuestions]
    .filter((question) => meetsRequirements(question, { condition, ...context }))
    .slice(0, 60);
}

/** Deterministic library-only coach: worries first, then condition questions, with general questions filling gaps. */
export function buildQuestionList(input: {
  condition: string;
  visitType: string;
  worries: string[];
  visitPurpose?: string;
  situation?: string;
  allowedIds?: string[];
  procedures?: string[];
  otherConditions?: string[];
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
        (!input.allowedIds || input.allowedIds.includes(question.id)) &&
        meetsRequirements(question, input) &&
        (question.visitTypes.includes(input.visitType) ||
          (input.visitType === "New symptom / problem" &&
            question.visitTypes.includes("Routine follow-up"))),
    )
    .sort((a, b) => {
      const context = `${input.visitPurpose ?? ""} ${input.situation ?? ""}`;
      const purpose = words(context);
      const overlap = (question: LibraryQuestion) =>
        [...words(`${question.text} ${question.theme}`)].filter((word) => purpose.has(word)).length;
      const abnormal =
        /high|low|abnormal|new|worsening|glucose|\bsugar\b|bleeding|fever|pain/i.test(context);
      const relevanceScore = (question: LibraryQuestion) => {
        let score = overlap(question);
        if (abnormal && /symptom|urgent/i.test(question.text)) score += 6;
        if (abnormal && /who|whom/i.test(question.text) && /contact/i.test(question.text))
          score += 5;
        if (/chemo|treatment|medicine/i.test(context) && question.theme === "Side effects")
          score += 3;
        return score;
      };
      const relevance = relevanceScore(b.question) - relevanceScore(a.question);
      if (relevance) return relevance;
      const aWorry = input.worries.includes(a.question.theme) ? 1 : 0;
      const bWorry = input.worries.includes(b.question.theme) ? 1 : 0;
      if (aWorry !== bWorry) return bWorry - aWorry;
      if (a.conditionSpecific !== b.conditionSpecific) return a.conditionSpecific ? -1 : 1;
      const quality = compareLibraryQuality(a.question, b.question);
      if (quality) return quality;
      return a.order - b.order;
    });
  const unique = ranked.filter(
    ({ question }, index) =>
      !ranked
        .slice(0, index)
        .some(({ question: previous }) => sameQuestionMeaning(question, previous)),
  );
  const doctorFirst = unique
    .filter(({ question }) => questionAudience(question.theme) === "doctor")
    .slice(0, 3);
  const chosen = [
    ...doctorFirst,
    ...unique.filter((candidate) => !doctorFirst.includes(candidate)),
  ].slice(0, 12);
  const selected = chosen.map(({ question }): VisitQuestion => ({
    id: question.id,
    text: question.text,
    theme: question.theme,
    whyAsk: question.whyAsk,
    audience: questionAudience(question.theme),
    source: "library",
    answer: "",
    notCovered: false,
    starred: false,
  }));
  const top = selected.filter((question) => question.audience === "doctor").slice(0, 3);
  const rest = selected.filter((question) => !top.includes(question));
  return [
    ...top.map((question) => ({ ...question, tier: "top" as const })),
    ...rest.map((question, index) => ({
      ...question,
      tier: index < 5 ? ("ifTime" as const) : ("more" as const),
    })),
  ];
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

export function libraryQuestionByText(text: string): LibraryQuestion | undefined {
  return [...generalQuestions, ...conditionLibraries.flatMap((library) => library.questions)].find(
    (question) => question.text === text,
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
