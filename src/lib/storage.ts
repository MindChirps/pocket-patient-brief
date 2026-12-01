import { dataSchema, emptyData, type PatientData } from "./models";

export const STORAGE_KEY = "patientbrief:v1";
let persistRequested = false;
let readFailed = false;
export function migrate(value: unknown): PatientData {
  // Future schema upgrades belong here; never overwrite an unknown version.
  return dataSchema.parse(value);
}
export function getData(): PatientData {
  if (typeof window === "undefined") return emptyData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    readFailed = false;
    return raw ? migrate(JSON.parse(raw)) : emptyData();
  } catch {
    readFailed = true;
    return emptyData();
  }
}
export function storageReadFailed(): boolean {
  return readFailed;
}
export function setData(data: PatientData): boolean {
  if (typeof window === "undefined" || readFailed) return false;
  try {
    const valid = dataSchema.parse(data);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(valid));
    if (!persistRequested) {
      persistRequested = true;
      try {
        void navigator.storage?.persist?.().catch(() => {});
      } catch {
        /* Unsupported browser. */
      }
    }
    return true;
  } catch {
    return false;
  }
}
export function getProfile(): PatientData["profile"] {
  return getData().profile;
}
export function setProfile(profile: PatientData["profile"]): boolean {
  return setData({ ...getData(), profile });
}
/** Replaces all records (import/delete). Clears a previous read failure because the user chose to overwrite. */
export function replaceData(data: PatientData): boolean {
  if (typeof window === "undefined") return false;
  readFailed = false;
  return setData(data);
}
