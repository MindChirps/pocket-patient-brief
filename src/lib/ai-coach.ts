import { z } from "zod";
import { profileSchema, type PatientData, type VisitQuestion } from "./models";
import { VISIT_TYPES, libraryCandidates, libraryQuestion } from "./questions";

const shortText = z.string().max(100);
export const aiInputSchema = z.strictObject({
  ageRange: profileSchema.shape.ageRange.optional(),
  sex: profileSchema.shape.sex.optional(),
  country: z.string().max(60).optional(),
  isCaregiver: z.boolean().optional(),
  condition: shortText.optional(),
  statusNote: z.string().max(200).optional(),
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
  ["condition", "Condition"],
  ["statusNote", "Where things stand"],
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
    condition: true,
    statusNote: true,
    otherConditions: true,
    visitType: true,
    worries: true,
    medications: false,
  };
}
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
export function makeAiInput(
  data: PatientData,
  setup: { condition: string; situation: string; visitType: string; worries: string[] },
  consent: Consent,
): AiInput {
  const clean = (text: string, max = 100) => scrubText(text).slice(0, max);
  const identifiers = [
    data.profile.preferredName,
    data.profile.caregiverName,
    data.profile.emergencyContact.name,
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
  return aiInputSchema.parse({
    ...(consent.ageRange ? { ageRange: data.profile.ageRange } : {}),
    ...(consent.sex ? { sex: data.profile.sex } : {}),
    ...(consent.country ? { country: privateText(data.profile.country, 60) } : {}),
    ...(consent.isCaregiver ? { isCaregiver: data.profile.isCaregiver } : {}),
    ...(consent.condition ? { condition: privateText(setup.condition) } : {}),
    ...(consent.statusNote ? { statusNote: privateText(setup.situation, 200) } : {}),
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
    libraryQuestions: libraryCandidates(consent.condition ? setup.condition : "").map(
      ({ id, text }) => ({ id, text }),
    ),
  });
}
export const aiOutputSchema = z.strictObject({
  questions: z
    .array(
      z.strictObject({
        libraryId: z.string().max(80).nullable(),
        text: z.string().min(5).max(500),
        theme: z.string().min(1).max(80),
        whyAsk: z.string().max(500),
        source: z.enum(["library", "ai"]),
      }),
    )
    .min(8)
    .max(15),
  redFlagNote: z.string().min(1).max(400).nullable(),
});
export type AiOutput = z.infer<typeof aiOutputSchema>;
export function validateAiOutput(value: unknown, input: AiInput): AiOutput {
  const output = aiOutputSchema.parse(value);
  const ids = output.questions.flatMap((q) => (q.libraryId ? [q.libraryId] : []));
  const added = output.questions.filter((q) => q.libraryId === null);
  if (
    ids.length < 8 ||
    ids.length > 12 ||
    new Set(ids).size !== ids.length ||
    added.length > 3 ||
    ids.some((id) => !input.libraryQuestions.some((q) => q.id === id))
  )
    throw new Error("Invalid library selection");
  if (output.questions.some((q) => q.source !== (q.libraryId === null ? "ai" : "library")))
    throw new Error("Invalid question source");
  if (output.questions.some((q) => !q.text.trim().endsWith("?")))
    throw new Error("Only questions are permitted");
  return output;
}
export function urgentNote(
  input: Pick<AiInput, "statusNote" | "worries" | "country">,
): string | null {
  if (
    !/chest pain|trouble breathing|difficulty breathing|sudden weakness|confusion|suicid(?:al|e)|kill myself/i.test(
      [input.statusNote, ...(input.worries ?? [])].join(" "),
    )
  )
    return null;
  return `Please contact your doctor or emergency services now${input.country?.toLowerCase() === "india" ? " (112 in India)" : ""}. Do not wait for this question list.`;
}
export function asVisitQuestions(output: AiOutput): VisitQuestion[] {
  return output.questions.map((q) => ({
    id: q.libraryId ?? `ai-${crypto.randomUUID()}`,
    text: q.text,
    theme: q.theme,
    whyAsk: q.whyAsk,
    source: q.libraryId && libraryQuestion(q.libraryId)?.text !== q.text ? "ai" : q.source,
    notCovered: false,
    starred: false,
    answer: "",
  }));
}
export async function withLibraryFallback<T>(
  call: () => Promise<T>,
  fallback: T,
  timeoutMs = 15_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      call(),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } catch {
    return fallback;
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
