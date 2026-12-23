import { z } from "zod";
import { profileSchema, type PatientData, type VisitQuestion } from "./models";
import {
  VISIT_TYPES,
  buildQuestionList,
  libraryCandidates,
  libraryQuestion,
  libraryQuestionByText,
  sameQuestionMeaning,
  meetsRequirements,
} from "./questions";

const shortText = z.string().max(100);
export const aiInputSchema = z.strictObject({
  ageRange: profileSchema.shape.ageRange.optional(),
  sex: profileSchema.shape.sex.optional(),
  country: z.string().max(60).optional(),
  isCaregiver: z.boolean().optional(),
  speakerRelation: profileSchema.shape.relationToPatient,
  doctorSpecialty: shortText.optional(),
  condition: shortText.optional(),
  statusNote: z.string().max(200).optional(),
  visitPurpose: z.string().max(300).optional(),
  currentTreatment: z.string().max(200).optional(),
  procedures: z.array(shortText).max(10).optional(),
  otherConditions: z.array(shortText).max(10).optional(),
  medications: z.array(shortText).max(20).optional(),
  visitType: z.enum(VISIT_TYPES).optional(),
  worries: z.array(z.string().max(100)).max(3).optional(),
  libraryQuestions: z
    .array(z.strictObject({ id: z.string().min(1).max(80), text: z.string().min(1).max(500) }))
    .min(8)
    .max(60),
});
export type AiInput = z.infer<typeof aiInputSchema>;
export const CONSENT_FIELDS = [
  ["ageRange", "Age range"],
  ["sex", "Sex"],
  ["country", "Country"],
  ["isCaregiver", "Family member or self"],
  ["speakerRelation", "Relationship to patient"],
  ["doctorSpecialty", "Doctor specialty"],
  ["condition", "Condition"],
  ["statusNote", "Main concern / where things stand"],
  ["visitPurpose", "Visit purpose"],
  ["currentTreatment", "Current treatment"],
  ["procedures", "Procedures (names only)"],
  ["otherConditions", "Other conditions (names only)"],
  ["visitType", "Visit type"],
  ["worries", "Worries"],
  ["medications", "Medicines (generic names only)"],
] as const;
export type ConsentKey = (typeof CONSENT_FIELDS)[number][0];
export type Consent = Record<ConsentKey, boolean>;
export function defaultConsent(): Consent {
  return {
    ageRange: true,
    sex: true,
    country: true,
    isCaregiver: true,
    speakerRelation: true,
    doctorSpecialty: true,
    condition: true,
    statusNote: true,
    visitPurpose: true,
    currentTreatment: true,
    procedures: true,
    otherConditions: true,
    visitType: true,
    worries: true,
    medications: false,
  };
}
export type CoachSetup = {
  condition: string;
  situation: string;
  visitPurpose?: string;
  visitType: string;
  worries: string[];
  doctorSpecialty?: string;
  doctorName?: string;
};
/** Applied in the browser and again on the server. Never send raw free text. */
export function scrubText(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, "")
    .replace(
      /\b(?:\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{2,4})\b/gi,
      "",
    )
    .replace(/(?:\+?\d[\s().-]*){7,}\d(?![\dA-Za-z])/g, "")
    .replace(/\d{6,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function scrubInput(input: AiInput): AiInput {
  return aiInputSchema.parse(
    Object.fromEntries(
      Object.entries(input).map(([key, value]) => {
        if (
          key === "libraryQuestions" ||
          key === "ageRange" ||
          key === "sex" ||
          key === "visitType"
        )
          return [key, value];
        return [
          key,
          typeof value === "string"
            ? scrubText(value)
            : Array.isArray(value)
              ? value.map((item) => scrubText(item as string))
              : value,
        ];
      }),
    ),
  );
}
export function inferVisitType(visitType: string, concern: string): string {
  if (
    visitType === "Routine follow-up" &&
    /\b(?:new|since|started|sudden|worse|worsening|high|low|abnormal|pain|bleeding|blood|fever|vomiting|breathless|breathing|dizziness|confusion)\b/i.test(
      concern,
    )
  )
    return "New symptom / problem";
  return visitType;
}
export function makeAiInput(data: PatientData, setup: CoachSetup, consent: Consent): AiInput {
  const clean = (text: string, max = 100) => scrubText(text).slice(0, max);
  const identifiers = [
    data.profile.preferredName,
    data.profile.caregiverName,
    data.profile.emergencyContact.name,
    setup.doctorName,
    ...data.careTeam.flatMap((d) => [d.name, d.hospitalOrClinic]),
  ].filter((s): s is string => Boolean(s?.trim()));
  const privateText = (text: string, max = 100) =>
    clean(
      identifiers.reduce(
        (value, name) =>
          value.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), ""),
        text,
      ),
      max,
    );
  const treatmentPattern =
    /chemo|chemotherapy|radiation|radiotherapy|immunotherapy|targeted therapy|hormone therapy|surgery|operation|transplant|dialysis|insulin|cycle\s*\d+|(?:first|second|third|fourth|fifth|\d+(?:st|nd|rd|th))\s+(?:\w+\s+){0,2}cycle/i;
  const treatmentNotes = [
    ...data.conditions
      .filter((item) => item.status === "active" || item.name === setup.condition)
      .map((item) => item.notes ?? ""),
    ...data.medications.map((item) => item.reason ?? ""),
  ]
    .map((item) => privateText(item, 200))
    .filter((item) => treatmentPattern.test(item));
  const currentTreatment = [...new Set(treatmentNotes)].join("; ").slice(0, 200);
  const speakerRelation =
    data.profile.relationToPatient ?? (data.profile.isCaregiver ? undefined : "self");
  return aiInputSchema.parse({
    ...(consent.ageRange ? { ageRange: data.profile.ageRange } : {}),
    ...(consent.sex ? { sex: data.profile.sex } : {}),
    ...(consent.country ? { country: privateText(data.profile.country, 60) } : {}),
    ...(consent.isCaregiver ? { isCaregiver: data.profile.isCaregiver } : {}),
    ...(consent.speakerRelation && speakerRelation ? { speakerRelation } : {}),
    ...(consent.doctorSpecialty
      ? { doctorSpecialty: privateText(setup.doctorSpecialty ?? "") }
      : {}),
    ...(consent.condition ? { condition: privateText(setup.condition) } : {}),
    ...(consent.statusNote && setup.situation.trim()
      ? { statusNote: privateText(setup.situation, 200) }
      : {}),
    ...(consent.visitPurpose ? { visitPurpose: privateText(setup.visitPurpose ?? "", 300) } : {}),
    ...(consent.currentTreatment ? { currentTreatment } : {}),
    ...(consent.procedures
      ? {
          procedures: data.procedures
            .map((item) => privateText(item.name))
            .filter(Boolean)
            .slice(0, 10),
        }
      : {}),
    ...(consent.otherConditions
      ? {
          otherConditions: data.conditions
            .filter((c) => c.name !== setup.condition)
            .slice(0, 10)
            .map((c) => privateText(c.name)),
        }
      : {}),
    ...(consent.medications
      ? {
          medications: data.medications
            .map((m) => m.genericName ?? "")
            .filter(Boolean)
            .slice(0, 20)
            .map((m) => privateText(m)),
        }
      : {}),
    ...(consent.visitType ? { visitType: setup.visitType } : {}),
    ...(consent.worries ? { worries: setup.worries.map((w) => privateText(w)) } : {}),
    // The library is public static text, never user-entered questions or notes.
    libraryQuestions: libraryCandidates(consent.condition ? setup.condition : "", {
      procedures: consent.procedures ? data.procedures.map((item) => privateText(item.name)) : [],
      otherConditions: consent.otherConditions
        ? data.conditions.map((item) => privateText(item.name))
        : [],
    }).map(({ id, text }) => ({ id, text })),
  });
}
const generatedQuestionSchema = z.strictObject({
  text: z.string().trim().min(5).max(500),
  audience: z.literal("doctor"),
  whyNow: z.string().trim().max(500).default(""),
});
const supplementQuestionSchema = z.strictObject({
  libraryId: z.string().max(80).nullable().optional(),
  text: z.string().trim().min(5).max(500),
  audience: z.enum(["doctor", "nurse", "billing", "pharmacist"]),
  whyNow: z.string().trim().max(500).default(""),
});
export const aiOutputSchema = z.strictObject({
  topQuestions: z.array(generatedQuestionSchema).length(3),
  ifTime: z.array(supplementQuestionSchema).min(2).max(5),
  bringList: z.array(z.string().trim().min(1).max(100)).max(3).default([]),
  redFlagNote: z.string().min(1).max(400).nullable().default(null),
});
export type AiOutput = z.infer<typeof aiOutputSchema>;
/** Parse only the JSON object; wrappers are not patient data and are never logged. */
export function parseCoachJson(content: string): unknown {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("JSON parse error");
  try {
    return JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new Error("JSON parse error");
  }
}

/** Enumerated paths and codes only: Zod messages can contain submitted values. */
export function coachValidationReason(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const known = new Set([
      "topQuestions",
      "ifTime",
      "bringList",
      "redFlagNote",
      "text",
      "audience",
      "whyNow",
      "libraryId",
    ]);
    const path =
      issue?.path.filter((part) => typeof part === "string" && known.has(part)).join(".") ||
      "output";
    return `${path}: ${issue?.code ?? "invalid"}`;
  }
  const allowed = [
    "JSON parse error",
    "missing topQuestions",
    "topQuestions length 0",
    "Only questions are permitted",
    "Invalid library selection",
    "Not enough unique library questions",
    "response truncated",
    "provider refused",
    "missing response content",
    "provider timed out",
    "provider response error",
  ];
  return error instanceof Error && allowed.includes(error.message)
    ? error.message
    : "output validation error";
}

function concernOutsideSpecialty(input: AiInput): boolean {
  const specialty = (input.doctorSpecialty ?? "").toLowerCase();
  if (!specialty) return false;
  const concern =
    `${input.statusNote ?? ""} ${input.visitPurpose ?? ""} ${input.condition ?? ""}`.toLowerCase();
  if (/blood glucose|blood sugar|\bglucose\b|\bdiabet/.test(concern))
    return !/endocrin|diabet|internal medicine|general|family|primary care/.test(specialty);
  if (/bladder|urothelial|urinary|stoma/.test(concern))
    return !/uro|oncol|cancer|general|internal medicine|family|primary care/.test(specialty);
  return false;
}
export function validateAiOutput(value: unknown, input: AiInput): AiOutput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("JSON parse error");
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw["topQuestions"])) throw new Error("missing topQuestions");
  if (!raw["topQuestions"].length) throw new Error("topQuestions length 0");
  const ranked = buildQuestionList({
    condition: input.condition ?? "",
    visitType: input.visitType ?? "Routine follow-up",
    worries: input.worries ?? [],
    visitPurpose: input.visitPurpose ?? "",
    situation: input.statusNote ?? "",
    allowedIds: input.libraryQuestions.map((question) => question.id),
    procedures: input.procedures ?? [],
    otherConditions: input.otherConditions ?? [],
  });
  const used: { text: string; theme?: string }[] = [];
  const repair = (items: unknown[], top: boolean) =>
    items.flatMap((item) => {
      const question = (top ? generatedQuestionSchema : supplementQuestionSchema).parse(item);
      if (!question.text.endsWith("?")) throw new Error("Only questions are permitted");
      const id = "libraryId" in question ? question.libraryId : null;
      const referenced = id ? libraryQuestion(id) : undefined;
      if (
        id &&
        (!input.libraryQuestions.some((candidate) => candidate.id === id) ||
          !referenced ||
          !meetsRequirements(referenced, {
            condition: input.condition ?? "",
            procedures: input.procedures ?? [],
            otherConditions: input.otherConditions ?? [],
          }))
      )
        throw new Error("Invalid library selection");
      const library = id
        ? libraryQuestion(id)
        : (libraryQuestionByText(question.text) ??
          ranked.find((candidate) => sameQuestionMeaning(candidate, question)));
      const candidate = { ...question, whyNow: question.whyNow || library?.whyAsk || "" };
      if (used.some((previous) => sameQuestionMeaning(previous, candidate))) return [];
      used.push(candidate);
      return [candidate];
    });
  const topQuestions = repair(raw["topQuestions"].slice(0, 3), true);
  // Only kept questions participate in subsequent deduplication.
  used.splice(0, used.length, ...topQuestions);
  const fill = (target: ReturnType<typeof repair>, count: number, top: boolean) => {
    for (const question of ranked) {
      if (target.length >= count) break;
      if (top && question.audience !== "doctor") continue;
      if (used.some((previous) => sameQuestionMeaning(previous, question))) continue;
      const candidate = {
        text: question.text,
        audience: question.audience ?? "doctor",
        whyNow: question.whyAsk ?? "",
        libraryId: question.id,
      };
      target.push(candidate as ReturnType<typeof repair>[number]);
      used.push(question);
    }
    if (target.length < count) throw new Error("Not enough unique library questions");
  };
  fill(topQuestions, 3, true);
  const ifTime = repair(Array.isArray(raw["ifTime"]) ? raw["ifTime"].slice(0, 5) : [], false);
  used.splice(0, used.length, ...topQuestions, ...ifTime);
  fill(ifTime, 2, false);
  // Top-question library IDs are intentionally not part of the provider schema.
  const output = aiOutputSchema.parse({
    topQuestions: topQuestions.map(({ text, audience, whyNow }) => ({ text, audience, whyNow })),
    ifTime,
    bringList: raw["bringList"] ?? [],
    redFlagNote: raw["redFlagNote"] ?? null,
  });
  const outsideSpecialty = concernOutsideSpecialty(input);
  const ownershipIndex = output.topQuestions.findIndex(
    (question) =>
      /who should manage|which specialist|which clinician|who should (?:i|we) (?:see|contact)/i.test(
        question.text,
      ) && /how soon|when should/i.test(question.text),
  );
  if (
    (outsideSpecialty ||
      output.redFlagNote ||
      urgentNote({
        ...input,
        statusNote: `${input.statusNote ?? ""} ${input.visitPurpose ?? ""}`,
      })) &&
    ownershipIndex !== 0
  ) {
    const glucose = /blood glucose|blood sugar|\bglucose\b/i.test(
      `${input.statusNote ?? ""} ${input.visitPurpose ?? ""}`,
    );
    const ownership = output.topQuestions[ownershipIndex] ?? {
      text: `Who should manage ${glucose ? "these blood glucose readings" : "this main concern"}, and how soon should the treating team be contacted?`,
      audience: "doctor" as const,
      whyNow: outsideSpecialty
        ? `This concern may need coordination beyond ${input.doctorSpecialty}, and the answer determines how quickly the treating team should respond.`
        : "This concern may need faster assessment than a routine visit allows, and the answer identifies the right clinician.",
    };
    output.topQuestions = [
      ownership,
      ...output.topQuestions.filter((_, index) => index !== ownershipIndex).slice(0, 2),
    ];
  }
  // The ownership safeguard must not introduce a duplicate supplement.
  output.ifTime = output.ifTime.filter(
    (question) => !output.topQuestions.some((top) => sameQuestionMeaning(top, question)),
  );
  used.splice(0, used.length, ...output.topQuestions, ...output.ifTime);
  fill(output.ifTime, 2, false);
  return output;
}
export function urgentNote(
  input: Pick<AiInput, "statusNote" | "worries" | "country">,
): string | null {
  const concern = [input.statusNote, ...(input.worries ?? [])].join(" ");
  const emergency =
    /chest pain|trouble breathing|difficulty breathing|sudden weakness|confusion|suicid(?:al|e)|kill myself/i.test(
      concern,
    );
  const emergencySuffix = input.country?.toLowerCase() === "india" ? " (112 in India)" : "";
  if (emergency)
    return `These symptoms can need urgent care: chest pain, trouble breathing, sudden weakness, confusion or thoughts of self-harm. Contact your doctor or emergency services now${emergencySuffix}. Do not wait for this question list.`;
  if (
    /blood glucose|blood sugar|\bglucose\b|\bsugar\b/i.test(concern) &&
    /high|low|raised|elevated|abnormal|\d{2,3}\s*[-–]\s*\d{2,3}/i.test(concern)
  )
    return `Your note mentions an abnormal blood glucose reading. Contact your treating team soon rather than waiting for a routine visit. Seek urgent care now${emergencySuffix} for confusion, fainting, persistent vomiting, deep or rapid breathing, or severe weakness.`;
  if (
    /\b(?:abnormal|high|low|fever|bleeding|vomiting|severe|sudden|worsening)\b/i.test(
      input.statusNote ?? "",
    )
  )
    return `Your note mentions a new or abnormal health concern. Contact your treating team soon rather than waiting for a routine visit. Seek urgent care now${emergencySuffix} for severe or rapidly worsening symptoms, fainting, confusion, chest pain or trouble breathing.`;
  return null;
}
export function asVisitQuestions(output: AiOutput): VisitQuestion[] {
  const top = output.topQuestions.map((question): VisitQuestion => ({
    id: libraryQuestionByText(question.text)?.id ?? `ai-${crypto.randomUUID()}`,
    text: question.text,
    theme: "Main concern",
    whyNow: question.whyNow,
    audience: question.audience,
    tier: "top",
    source: libraryQuestionByText(question.text) ? "library" : "ai",
    notCovered: false,
    starred: false,
    answer: "",
  }));
  const supplements = output.ifTime.map((question): VisitQuestion => {
    const library = question.libraryId ? libraryQuestion(question.libraryId) : undefined;
    const exactLibrary = library?.text === question.text ? library : undefined;
    return {
      id: exactLibrary?.id ?? `ai-${crypto.randomUUID()}`,
      text: question.text,
      theme: "If there is time",
      whyNow: question.whyNow,
      audience: question.audience,
      tier: "ifTime",
      source: exactLibrary ? "library" : "ai",
      notCovered: false,
      starred: false,
      answer: "",
    };
  });
  return [...top, ...supplements];
}
export function aiUnavailableReason(status: number): string {
  if (status === 429) return "daily limit reached";
  if (status === 401 || status === 403) return "provider authentication failed";
  if (status === 402) return "provider billing needs attention";
  if (status === 404) return "AI model unavailable";
  if (status === 408 || status === 504) return "provider timed out";
  if (status === 502) return "AI returned an unusable answer";
  if (status === 503) return "AI service unavailable";
  return `AI service error ${status}`;
}
export async function withLibraryFallback<T>(
  call: () => Promise<T>,
  fallback: (reason: string) => T,
  timeoutMs = 15_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      call(),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => {
          console.error("AI Coach request failed", { code: "timeout" });
          resolve(fallback("request timed out"));
        }, timeoutMs);
      }),
    ]);
  } catch (error: unknown) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : "request-failed";
    console.error("AI Coach request failed", { code });
    return fallback(typeof code === "number" ? aiUnavailableReason(code) : "request failed");
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export const feedbackSchema = z.strictObject({
  used_in_visit: z.boolean(),
  covered_something_new: z.boolean(),
  visit_type: z.enum(VISIT_TYPES),
  comment: z.string().max(500),
  app_version: z.literal("1.0.0"),
});
