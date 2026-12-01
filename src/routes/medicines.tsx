import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Info, Pencil, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/components/patientbrief/provider";
import { ShareActions } from "@/components/patientbrief/share-actions";
import { disclaimer, formatDate, sentenceCase } from "@/lib/brief";
import { pdfFileName } from "@/lib/brief-pdf";
import {
  DUPLICATE_NOTE,
  duplicateGroups,
  groupByPrescriber,
  pharmacistText,
} from "@/lib/pharmacist";

export const Route = createFileRoute("/medicines")({
  head: () => ({
    meta: [
      { title: "Pharmacist medicine list — PatientBrief" },
      {
        name: "description",
        content:
          "A complete medicine list grouped by prescriber, ready for your pharmacist to review.",
      },
      { property: "og:title", content: "Pharmacist medicine list — PatientBrief" },
      {
        property: "og:description",
        content: "Print or share a complete medicine list grouped by prescriber.",
      },
    ],
  }),
  component: MedicinesPage,
});

const typeLabel: Record<string, string> = {
  prescription: "Prescription",
  "over-the-counter": "Over-the-counter",
  supplement: "Supplement",
  "ayurvedic/homeopathic": "Ayurvedic / homeopathic",
};

function MedicinesPage() {
  const { data } = usePatient();
  const [date, setDate] = useState("");
  const [appUrl, setAppUrl] = useState("");
  useEffect(() => {
    setDate(formatDate(new Date()));
    setAppUrl(window.location.origin);
  }, []);
  const groups = groupByPrescriber(data);
  const dupGroups = duplicateGroups(data.medications);
  const dupIds = new Set(dupGroups.flat());
  const brand = (id: string) =>
    sentenceCase(data.medications.find((m) => m.id === id)?.brandName ?? "");

  return (
    <main className="page-width brief-page pt-7 pb-3">
      <div className="no-print flex justify-between gap-4 items-center mb-7">
        <Button asChild variant="ghost" className="px-0">
          <Link to="/brief">
            <ArrowLeft />
            Back to my brief
          </Link>
        </Button>
        <span className="text-primary text-sm flex items-center gap-2">
          <ShieldCheck className="size-4" />
          Only on this device
        </span>
      </div>
      <div className="no-print flex flex-wrap items-start justify-between gap-5 mb-7">
        <div>
          <p className="eyebrow mb-2">For the chemist counter</p>
          <h2 className="display-title">Pharmacist list</h2>
          <p className="text-muted-foreground mt-2">
            Every medicine, supplement and remedy, grouped by the doctor who prescribed it.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/intake">
            <Pencil />
            Edit medicines
          </Link>
        </Button>
      </div>
      {groups.length ? (
        <>
          <ShareActions
            title="Medicine list"
            getText={() => pharmacistText(data, formatDate(new Date()), window.location.origin)}
            fileName={() =>
              pdfFileName(data.profile.preferredName, new Date()).replace(
                "PatientBrief-",
                "PatientBrief-Medicines-",
              )
            }
          />
          <article className="patient-paper" aria-label="Pharmacist medicine list">
            <header className="paper-header flex flex-wrap justify-between gap-4 border-b border-border pb-5">
              <div>
                <p className="eyebrow mb-1">Medicine list</p>
                <h1 className="font-display text-3xl font-medium">
                  Please review my complete medicine list.
                </h1>
                <p className="text-muted-foreground mt-1">
                  {data.profile.preferredName || "Name not recorded"}
                  {data.profile.ageRange && ` · Age ${data.profile.ageRange}`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-primary">PatientBrief</p>
                <p className="text-muted-foreground">{date}</p>
              </div>
            </header>
            {dupGroups.length > 0 && (
              <section className="paper-section duplicate-note" aria-label="Possible duplicates">
                <p className="flex gap-2 items-start">
                  <Info className="size-5 shrink-0 mt-1" aria-hidden />
                  <span>
                    <strong>{DUPLICATE_NOTE}</strong>
                    {dupGroups.map((ids) => (
                      <span key={ids.join()} className="block">
                        {ids.map(brand).join(" and ")}
                      </span>
                    ))}
                  </span>
                </p>
              </section>
            )}
            {groups.map((g) => (
              <section key={g.id} className="paper-section">
                <h2>{g.name}</h2>
                <div className="medicine-scroll">
                  <table className="medicine-table">
                    <thead>
                      <tr>
                        <th scope="col">Brand</th>
                        <th scope="col">Generic</th>
                        <th scope="col">Type</th>
                        <th scope="col">Pharmacy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.medicines.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <strong>{sentenceCase(m.brandName)}</strong>
                            {dupIds.has(m.id) && (
                              <span className="block text-sm">See note above</span>
                            )}
                          </td>
                          <td>{m.genericName ? sentenceCase(m.genericName) : "Not recorded"}</td>
                          <td>{typeLabel[m.type] ?? m.type}</td>
                          <td>{m.pharmacy || "Not recorded"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
            <footer className="paper-footer mt-8 border-t border-border pt-4 text-sm text-muted-foreground">
              <p>{disclaimer}</p>
              <p>Made with PatientBrief — {appUrl}</p>
            </footer>
          </article>
        </>
      ) : (
        <section className="py-14 border-y border-border text-center">
          <h3 className="section-title">No medicines added yet.</h3>
          <p className="text-muted-foreground max-w-lg mx-auto mt-3 mb-6">
            Add medicines, supplements and traditional remedies to build the list.
          </p>
          <Button asChild>
            <Link to="/intake">Add medicines</Link>
          </Button>
        </section>
      )}
    </main>
  );
}
