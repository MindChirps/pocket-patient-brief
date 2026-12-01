import type { Medication, PatientData } from "./models";
import { disclaimer, sentenceCase } from "./brief";

export const DUPLICATE_NOTE =
  "These may contain the same medicine — please ask your pharmacist or doctor.";

/** Generic name without strength, e.g. "Telmisartan 40mg" → "telmisartan". */
export function normalizeGeneric(name: string): string {
  return name
    .toLowerCase()
    .replace(/\d+(\.\d+)?\s*(mg|mcg|µg|g|ml|iu|units?|%)?/g, " ")
    .replace(/[^a-z+/ ]/g, " ")
    .replace(/\s*([+/])\s*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Groups of medicine ids sharing a generic name (duplicate check only; no interaction checking). */
export function duplicateGroups(meds: Medication[]): string[][] {
  const map = new Map<string, string[]>();
  for (const m of meds) {
    const key = normalizeGeneric(m.genericName ?? "");
    if (!key || !m.brandName.trim()) continue;
    map.set(key, [...(map.get(key) ?? []), m.id]);
  }
  return [...map.values()].filter((ids) => ids.length > 1);
}

export type PrescriberGroup = { id: string; name: string; medicines: Medication[] };

export function groupByPrescriber(data: PatientData): PrescriberGroup[] {
  const groups = new Map<string, PrescriberGroup>();
  for (const m of data.medications.filter((x) => x.brandName.trim())) {
    const doc = data.careTeam.find((d) => d.id === m.prescriberId && d.name.trim());
    const id = doc?.id ?? "none";
    const name = doc
      ? `${doc.name}${doc.specialty ? ` · ${doc.specialty}` : ""}`
      : "No prescriber / self-started";
    const g = groups.get(id) ?? { id, name, medicines: [] };
    g.medicines.push(m);
    groups.set(id, g);
  }
  return [...groups.values()].sort((a, b) =>
    a.id === "none" ? 1 : b.id === "none" ? -1 : a.name.localeCompare(b.name),
  );
}

export function pharmacistText(data: PatientData, date: string, appUrl: string): string {
  const dupIds = new Set(duplicateGroups(data.medications).flat());
  const lines = [
    `Please review my complete medicine list.`,
    `${data.profile.preferredName || "Patient"} · ${date}`,
    "",
  ];
  for (const g of groupByPrescriber(data)) {
    lines.push(`${g.name}:`);
    for (const m of g.medicines) {
      lines.push(
        `- ${sentenceCase(m.brandName)}${m.genericName ? ` (${sentenceCase(m.genericName)})` : ""}${m.pharmacy ? ` — pharmacy: ${m.pharmacy}` : ""}${dupIds.has(m.id) ? " *" : ""}`,
      );
    }
    lines.push("");
  }
  if (dupIds.size) lines.push(`* ${DUPLICATE_NOTE}`, "");
  lines.push(disclaimer, `Made with PatientBrief — ${appUrl}`);
  return lines.join("\n");
}
