import type { PatientData } from "./models";
export const disclaimer = "Patient/family-provided summary. Please verify. Not medical advice.";
export function formatDate(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}
export function briefText(data: PatientData, date: string, appUrl: string): string {
  const p = data.profile;
  const doctor = (id?: string) => data.careTeam.find((x) => x.id === id)?.name || "Not recorded";
  const list = (values: string[], section: string) =>
    `\n${section.toUpperCase()}\n${values.length ? values.join("\n") : "Not recorded"}`;
  return [
    "PATIENT BRIEF",
    `${p.preferredName || "Name not recorded"} | ${p.ageRange || "Age not recorded"} | ${p.sex || "Sex not recorded"}`,
    ...(p.abhaNumber ? [`ABHA: ${p.abhaNumber}`] : []),
    `Updated: ${date}`,
    list([data.visitGoal || "Not recorded"], "What I need from today's visit"),
    list(
      data.conditions
        .filter((x) => x.name.trim() && x.status !== "resolved" && x.status !== "in remission")
        .map(
          (x) =>
            `${x.name} (${x.status})${x.diagnosedYear ? ` — since ${x.diagnosedYear}` : ""}${x.notes ? `; ${x.notes}` : ""}`,
        ),
      "Active conditions",
    ),
    list(
      data.medications
        .filter((x) => x.brandName.trim())
        .map(
          (x) =>
            `${sentenceCase(x.brandName)}${x.genericName ? ` (${sentenceCase(x.genericName)})` : ""} | ${x.dose || "Dose not recorded"} | ${x.frequency || "Frequency not recorded"} | ${doctor(x.prescriberId)} | ${x.type}`,
        ),
      "Current medicines",
    ),
    list(
      data.allergies
        .filter((x) => x.substance.trim())
        .map((x) => `${x.substance}: ${x.reaction || "Reaction not recorded"} (${x.severity})`),
      "Allergies",
    ),
    list(
      data.procedures
        .filter((x) => x.name.trim())
        .map(
          (x) =>
            `${titleCase(x.name)}${x.year ? ` (${x.year})` : ""}${x.notes ? ` — ${x.notes}` : ""}`,
        ),
      "Past surgeries/procedures",
    ),
    list(
      data.careTeam
        .filter((x) => x.name.trim())
        .map(
          (x) =>
            `${x.name} — ${x.specialty || "Specialty not recorded"}${x.hospitalOrClinic ? `, ${x.hospitalOrClinic}` : ""}${x.phone ? `, ${x.phone}` : ""}`,
        ),
      "Care team",
    ),
    list(
      [
        p.emergencyContact.name
          ? `${p.emergencyContact.name} (${p.emergencyContact.relation || "Relation not recorded"}) — ${p.emergencyContact.phone || "Phone not recorded"}`
          : "Not recorded",
      ],
      "Emergency contact",
    ),
    `\n${disclaimer}\nMade with PatientBrief — ${appUrl}`,
  ].join("\n");
}

/** Sentence case for medicine names; letter+digit codes like D3 or B12 stay upper case. */
export function sentenceCase(value: string): string {
  const lower = value.trim().replace(/\s+/g, " ").toLowerCase();
  const fixed = lower.replace(
    /\b([a-z]{1,2})(\d+)\b/g,
    (_, l: string, d: string) => l.toUpperCase() + d,
  );
  return fixed.charAt(0).toUpperCase() + fixed.slice(1);
}

/** Capitalises every word; a single all-caps word (an abbreviation like CABG) is kept. */
export function titleCase(value: string): string {
  const words = value.trim().replace(/\s+/g, " ").split(" ");
  if (words.length === 1 && /^[A-Z0-9]{2,6}$/.test(words[0] ?? "")) return words[0] ?? "";
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}
