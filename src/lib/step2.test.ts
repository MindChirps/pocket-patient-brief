import { describe, expect, it } from "vitest";
import { emptyData, type Medication } from "./models";
import {
  duplicateGroups,
  groupByPrescriber,
  normalizeGeneric,
  pharmacistText,
  DUPLICATE_NOTE,
} from "./pharmacist";
import { backupFileName, backupJson, parseBackup } from "./backup";

const med = (
  id: string,
  brandName: string,
  genericName: string,
  prescriberId?: string,
): Medication => ({
  id,
  brandName,
  genericName,
  dose: "",
  frequency: "",
  type: "prescription",
  ...(prescriberId ? { prescriberId } : {}),
});

describe("pharmacist list", () => {
  it("flags same generic ignoring case and strength", () => {
    expect(normalizeGeneric("Telmisartan 40mg")).toBe("telmisartan");
    const meds = [
      med("a", "Telma 40", "Telmisartan 40mg"),
      med("b", "Telsar", "TELMISARTAN 80 MG"),
      med("c", "Ecosprin", "Aspirin"),
    ];
    expect(duplicateGroups(meds)).toEqual([["a", "b"]]);
  });
  it("does not flag different generics or empty generics", () => {
    expect(
      duplicateGroups([med("a", "X", ""), med("b", "Y", ""), med("c", "Z", "Metformin")]),
    ).toEqual([]);
  });
  it("groups by prescriber with unassigned last", () => {
    const d = emptyData();
    d.careTeam = [
      { id: "d1", name: "Dr Iyer", specialty: "Cardiology", phone: "", hospital: "" } as never,
    ];
    d.medications = [med("a", "Self", ""), med("b", "Plavix", "Clopidogrel", "d1")];
    const g = groupByPrescriber(d);
    expect(g.map((x) => x.id)).toEqual(["d1", "none"]);
    expect(
      pharmacistText(
        { ...d, medications: [...d.medications, med("c", "Clopilet", "clopidogrel 75")] },
        "01/12/2026",
        "x",
      ),
    ).toContain(DUPLICATE_NOTE);
  });
});

describe("backup", () => {
  it("names file with DD-MM-YYYY", () => {
    expect(backupFileName(new Date(2026, 11, 1))).toBe("patientbrief-backup-01-12-2026.json");
  });
  it("round-trips and counts records", () => {
    const d = emptyData();
    d.medications = [med("a", "Telma", "")];
    const r = parseBackup(backupJson(d));
    expect(r.ok && r.counts.medicines).toBe(1);
  });
  it("rejects invalid and newer-version files", () => {
    expect(parseBackup("not json").ok).toBe(false);
    expect(parseBackup('{"foo":1}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...emptyData(), meta: { schemaVersion: 2 } })).ok).toBe(
      false,
    );
  });
});
