import { useState, type ReactNode } from "react";
import { Pencil, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "./fields";
import { usePatient } from "./provider";
import { disclaimer, sentenceCase, titleCase } from "@/lib/brief";
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="paper-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Missing({ none = false }: { none?: boolean }) {
  return <p className="text-muted-foreground">{none ? "None reported" : "Not recorded"}</p>;
}
export function BriefDocument({ date, appUrl }: { date: string; appUrl: string }) {
  const { data, update } = usePatient();
  const [editingGoal, setEditingGoal] = useState(false);
  const p = data.profile;
  const conditions = data.conditions.filter(
    (x) => x.name.trim() && x.status !== "resolved" && x.status !== "in remission",
  );
  const medicines = data.medications.filter((x) => x.brandName.trim());
  const allergies = data.allergies.filter((x) => x.substance.trim());
  const procedures = data.procedures.filter((x) => x.name.trim());
  const team = data.careTeam.filter((x) => x.name.trim());
  const doctor = (id?: string) => team.find((d) => d.id === id)?.name || "Not recorded";
  return (
    <article className="patient-paper" aria-label="Patient brief summary">
      <header className="paper-header flex flex-wrap justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="eyebrow mb-1">Patient Brief</p>
          <h1 className="font-display text-3xl font-medium">
            {p.preferredName || "Name not recorded"}
          </h1>
          <p className="text-muted-foreground mt-1">
            Age: {p.ageRange || "Not recorded"} · {p.sex || "Sex not recorded"}
          </p>
          {p.abhaNumber && <p className="mt-1">ABHA: {p.abhaNumber}</p>}
        </div>
        <div className="text-right">
          <p className="font-semibold text-primary">PatientBrief</p>
          <p className="text-muted-foreground">{date}</p>
        </div>
      </header>
      <section className="goal-box">
        <div className="flex items-center justify-between gap-3">
          <h2>What I need from today's visit</h2>
          <Button
            size="icon"
            variant="ghost"
            className="no-print shrink-0"
            aria-label={editingGoal ? "Finish editing visit goal" : "Edit visit goal"}
            title={editingGoal ? "Done" : "Edit visit goal"}
            onClick={() => setEditingGoal(!editingGoal)}
          >
            {editingGoal ? <Check /> : <Pencil />}
          </Button>
        </div>
        {editingGoal && (
          <div className="no-print">
            <Field
              type="textarea"
              label="What matters most today?"
              value={data.visitGoal}
              onChange={(visitGoal) => update((d) => ({ ...d, visitGoal }))}
              placeholder="e.g. Understand the test results and ask about next steps."
            />
          </div>
        )}
        <p
          className={editingGoal ? "hidden print:block whitespace-pre-wrap" : "whitespace-pre-wrap"}
        >
          {data.visitGoal || "Not recorded"}
        </p>
      </section>
      <Section title="Active conditions">
        {conditions.length ? (
          <ul className="space-y-1">
            {conditions.map((c) => (
              <li key={c.id}>
                <strong>{c.name}</strong>
                <span className="text-muted-foreground">
                  {" "}
                  · {c.status}
                  {c.diagnosedYear ? ` · since ${c.diagnosedYear}` : ""}
                </span>
                {c.notes && <span> — {c.notes}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <Missing none={data.reviewedSections.includes("Conditions") && !data.conditions.length} />
        )}
      </Section>
      <Section title="Current medicines">
        {medicines.length ? (
          <div className="medicine-scroll">
            <table className="medicine-table">
              <thead>
                <tr>
                  <th scope="col">Brand (Generic)</th>
                  <th scope="col">Dose</th>
                  <th scope="col">Frequency</th>
                  <th scope="col">Prescribed by</th>
                  <th scope="col">Type</th>
                </tr>
              </thead>
              <tbody>
                {medicines.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{sentenceCase(m.brandName)}</strong>
                      {m.genericName && (
                        <div className="text-muted-foreground">({sentenceCase(m.genericName)})</div>
                      )}
                    </td>
                    <td>{m.dose || "Not recorded"}</td>
                    <td>{m.frequency || "Not recorded"}</td>
                    <td>{doctor(m.prescriberId)}</td>
                    <td>{m.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Missing none={data.reviewedSections.includes("Medicines") && !data.medications.length} />
        )}
      </Section>
      <section className={`paper-section ${allergies.length ? "allergy-box" : ""}`}>
        <h2>Allergies & reactions</h2>
        {allergies.length ? (
          <ul className="space-y-1">
            {allergies.map((a) => (
              <li key={a.id}>
                <strong>{a.substance}</strong> — {a.reaction || "Reaction not recorded"}
                <span> ({a.severity})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            {data.reviewedSections.includes("Allergies") && !data.allergies.length
              ? "No known allergies reported. Please verify."
              : "Not recorded — please verify."}
          </p>
        )}
      </section>
      <div className="brief-columns">
        <Section title="Past surgeries / procedures">
          {procedures.length ? (
            <ul className="space-y-1">
              {procedures.map((p) => (
                <li key={p.id}>
                  <strong>{titleCase(p.name)}</strong>
                  {p.year && ` · ${p.year}`}
                  {p.notes && <span> — {p.notes}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <Missing
              none={
                data.reviewedSections.includes("Surgeries/procedures") && !data.procedures.length
              }
            />
          )}
        </Section>
        <Section title="Care team">
          {team.length ? (
            <ul className="space-y-2">
              {team.map((d) => (
                <li key={d.id}>
                  <strong>{d.name}</strong> · {d.specialty || "Specialty not recorded"}
                  {d.hospitalOrClinic && (
                    <div className="text-muted-foreground">{d.hospitalOrClinic}</div>
                  )}
                  {d.phone && <div>{d.phone}</div>}
                </li>
              ))}
            </ul>
          ) : (
            <Missing />
          )}
        </Section>
      </div>
      <Section title="Emergency contact">
        {p.emergencyContact.name ? (
          <p>
            <strong>{p.emergencyContact.name}</strong>
            {p.emergencyContact.relation && ` · ${p.emergencyContact.relation}`}
            {p.emergencyContact.phone && ` · ${p.emergencyContact.phone}`}
          </p>
        ) : (
          <Missing />
        )}
      </Section>
      <footer className="paper-footer mt-7 border-t border-border pt-3 text-sm text-muted-foreground">
        <p>{disclaimer}</p>
        <p>Made with PatientBrief — {appUrl}</p>
      </footer>
    </article>
  );
}
