import { z } from "zod";

const text = z.string();
export const profileSchema = z.object({
  preferredName: text,
  ageRange: z.enum(["", "under 18", "18-39", "40-64", "65-79", "80+"]),
  sex: z.enum(["", "Female", "Male", "Other", "Prefer not to say"]),
  country: text.default("India"),
  abhaNumber: text.optional(),
  isCaregiver: z.boolean().default(true),
  relationToPatient: z.enum(["self", "father", "mother", "spouse", "other family"]).optional(),
  caregiverName: text.optional(),
  emergencyContact: z.object({ name: text, relation: text, phone: text }),
});
export const conditionSchema = z.object({
  id: text,
  name: text,
  diagnosedYear: text.optional(),
  status: z.enum(["active", "in remission", "managed", "resolved"]),
  treatingDoctorId: text.optional(),
  notes: text.optional(),
});
export const medicationSchema = z.object({
  id: text,
  brandName: text,
  genericName: text.optional(),
  dose: text,
  frequency: text,
  reason: text.optional(),
  prescriberId: text.optional(),
  pharmacy: text.optional(),
  startedDate: text.optional(),
  type: z.enum(["prescription", "over-the-counter", "supplement", "ayurvedic/homeopathic"]),
});
export const allergySchema = z.object({
  id: text,
  substance: text,
  reaction: text,
  severity: z.enum(["mild", "moderate", "severe"]),
});
export const procedureSchema = z.object({
  id: text,
  name: text,
  year: text.optional(),
  notes: text.optional(),
});
export const careTeamSchema = z.object({
  id: text,
  name: text,
  specialty: text,
  hospitalOrClinic: text.optional(),
  phone: text.optional(),
});
export const visitQuestionSchema = z.object({
  id: text,
  text,
  theme: text,
  whyAsk: text.optional(),
  whyNow: text.optional(),
  audience: z.enum(["doctor", "nurse", "billing", "pharmacist"]).optional(),
  tier: z.enum(["top", "ifTime", "more"]).optional(),
  source: z.enum(["library", "ai", "mine"]),
  answer: text.optional(),
  notCovered: z.boolean(),
  starred: z.boolean(),
});
export const visitSchema = z.object({
  id: text,
  date: text,
  doctorId: text.optional(),
  doctorName: text.optional(),
  visitType: text,
  condition: text.optional(),
  situation: text.optional(),
  visitPurpose: text.optional(),
  goalsForVisit: z.array(text).max(3),
  questions: z.array(visitQuestionSchema),
  bringList: z.array(text).max(3).optional(),
  summary: text.optional(),
  redFlagNote: text.nullable().optional(),
  aiStatus: z.enum(["ai", "library", "skipped"]).optional(),
  aiUnavailableReason: text.optional(),
  completed: z.boolean(),
});
export const dataSchema = z.object({
  meta: z.object({
    schemaVersion: z.literal(1),
    disclaimerAcceptedAt: text.optional(),
    lastBackupAt: text.optional(),
    iosTipShown: z.boolean().optional(),
  }),
  profile: profileSchema,
  conditions: z.array(conditionSchema),
  medications: z.array(medicationSchema),
  allergies: z.array(allergySchema),
  procedures: z.array(procedureSchema),
  careTeam: z.array(careTeamSchema),
  visits: z.array(visitSchema),
  visitGoal: text.default(""),
  reviewedSections: z.array(text).default([]),
});
export type PatientData = z.infer<typeof dataSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type Medication = z.infer<typeof medicationSchema>;
export type Allergy = z.infer<typeof allergySchema>;
export type Procedure = z.infer<typeof procedureSchema>;
export type CareTeamMember = z.infer<typeof careTeamSchema>;
export type Visit = z.infer<typeof visitSchema>;
export type VisitQuestion = z.infer<typeof visitQuestionSchema>;
export const sectionNames = [
  "About",
  "Conditions",
  "Medicines",
  "Allergies",
  "Surgeries/procedures",
  "Care team",
  "Review",
] as const;
export function emptyData(): PatientData {
  return {
    meta: { schemaVersion: 1 },
    profile: {
      preferredName: "",
      ageRange: "",
      sex: "",
      country: "India",
      isCaregiver: true,
      emergencyContact: { name: "", relation: "", phone: "" },
    },
    conditions: [],
    medications: [],
    allergies: [],
    procedures: [],
    careTeam: [],
    visits: [],
    visitGoal: "",
    reviewedSections: [],
  };
}
export function completion(data: PatientData): number {
  const p = data.profile;
  const done = [
    Boolean(p.preferredName.trim() && p.ageRange && p.sex),
    data.conditions.some((x) => x.name.trim()) || data.reviewedSections.includes("Conditions"),
    data.medications.some((x) => x.brandName.trim()) || data.reviewedSections.includes("Medicines"),
    data.allergies.some((x) => x.substance.trim()) || data.reviewedSections.includes("Allergies"),
    data.procedures.some((x) => x.name.trim()) ||
      data.reviewedSections.includes("Surgeries/procedures"),
    data.careTeam.some((x) => x.name.trim()) || data.reviewedSections.includes("Care team"),
  ];
  return Math.round((done.filter(Boolean).length / 6) * 100);
}
export function needsBackup(data: PatientData, now: number): boolean {
  return (
    !data.meta.lastBackupAt || now - Date.parse(data.meta.lastBackupAt) >= 30 * 24 * 60 * 60 * 1000
  );
}
