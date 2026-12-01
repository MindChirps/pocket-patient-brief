import { describe, expect, it } from "vitest";
import { pdfFileName } from "./brief-pdf";

describe("pdfFileName", () => {
  it("uses preferred name and DD-MM-YYYY", () => {
    expect(pdfFileName("Amma", new Date(2026, 11, 1))).toBe("PatientBrief-Amma-01-12-2026.pdf");
  });
  it("makes names file-safe and falls back when empty", () => {
    expect(pdfFileName(" Lakshmi R. ", new Date(2026, 0, 9))).toBe(
      "PatientBrief-Lakshmi-R-09-01-2026.pdf",
    );
    expect(pdfFileName("", new Date(2026, 0, 9))).toBe("PatientBrief-Patient-09-01-2026.pdf");
  });
});
