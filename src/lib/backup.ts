import { dataSchema, type PatientData } from "./models";

export function backupFileName(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `patientbrief-backup-${dd}-${mm}-${date.getFullYear()}.json`;
}

export function backupJson(data: PatientData): string {
  return JSON.stringify(data, null, 2);
}

export type BackupCounts = {
  conditions: number;
  medicines: number;
  allergies: number;
  procedures: number;
  careTeam: number;
  visits: number;
};

export function countRecords(data: PatientData): BackupCounts {
  return {
    conditions: data.conditions.length,
    medicines: data.medications.length,
    allergies: data.allergies.length,
    procedures: data.procedures.length,
    careTeam: data.careTeam.length,
    visits: data.visits.length,
  };
}

export type ParsedBackup =
  { ok: true; data: PatientData; counts: BackupCounts } | { ok: false; error: string };

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not a PatientBrief backup (it could not be read)." };
  }
  const version = (raw as { meta?: { schemaVersion?: unknown } } | null)?.meta?.schemaVersion;
  if (typeof version === "number" && version > 1) {
    return {
      ok: false,
      error: "This backup is from a newer version of PatientBrief. Please update the app first.",
    };
  }
  const result = dataSchema.safeParse(raw);
  if (!result.success) {
    return {
      ok: false,
      error: "This file is not a valid PatientBrief backup. Nothing was changed.",
    };
  }
  return { ok: true, data: result.data, counts: countRecords(result.data) };
}
