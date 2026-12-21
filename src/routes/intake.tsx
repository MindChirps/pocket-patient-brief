import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Plus, Trash2, ShieldCheck, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/patientbrief/fields";
import { MedicineSchedule } from "@/components/patientbrief/medicine-schedule";
import { usePatient } from "@/components/patientbrief/provider";
import {
  sectionNames,
  type PatientData,
  type Profile,
  type Condition,
  type Medication,
  type Allergy,
  type CareTeamMember,
} from "@/lib/models";

export const Route = createFileRoute("/intake")({
  head: () => ({
    meta: [
      { title: "Create your brief — PatientBrief" },
      {
        name: "description",
        content:
          "Add health details at your own pace. This seven-step patient intake saves only on your device.",
      },
      { property: "og:title", content: "Create your brief — PatientBrief" },
      {
        property: "og:description",
        content:
          "Organize conditions, medicines, allergies, procedures and your care team in one private brief.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntakePage,
});
type Collection = "conditions" | "medications" | "allergies" | "procedures" | "careTeam";
function RecordEditor({
  title,
  onRemove,
  children,
}: {
  title: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <fieldset className="record-editor">
      <legend className="sr-only">{title}</legend>
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-semibold">{title}</h3>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRemove}
          aria-label={`Remove ${title}`}
          title={`Remove ${title}`}
        >
          <Trash2 className="text-muted-foreground" />
        </Button>
      </div>
      {children}
    </fieldset>
  );
}
function IntakePage() {
  const { data, update, saved } = usePatient();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [inlineDoctor, setInlineDoctor] = useState("");
  const navigate = useNavigate();
  const section = sectionNames[step] || "About";
  const their = data.profile.isCaregiver ? "their" : "your";
  const p = data.profile;
  const setProfile = (patch: Partial<Profile>) =>
    update((d) => ({ ...d, profile: { ...d.profile, ...patch } }));
  function edit<K extends Collection>(
    collection: K,
    id: string,
    patch: Partial<PatientData[K][number]>,
  ) {
    update((d) => ({
      ...d,
      [collection]: d[collection].map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }
  function add<K extends Collection>(collection: K, item: PatientData[K][number]) {
    update((d) => ({
      ...d,
      [collection]: [...d[collection], item],
      reviewedSections: d.reviewedSections.filter((s) => s !== section),
    }));
  }
  function remove(collection: Collection, id: string) {
    if (!window.confirm("Remove this entry from your brief?")) return;
    update((d) => ({
      ...d,
      [collection]: d[collection].filter((item) => item.id !== id),
      ...(collection === "careTeam"
        ? {
            medications: d.medications.map((m) =>
              m.prescriberId === id ? { ...m, prescriberId: "" } : m,
            ),
            conditions: d.conditions.map((c) =>
              c.treatingDoctorId === id ? { ...c, treatingDoctorId: "" } : c,
            ),
          }
        : {}),
    }));
  }
  function move(next: number, skip = false) {
    if (!skip && step === 2 && data.medications.some((m) => !m.brandName.trim())) {
      setError(
        "Please add the brand name on each medicine, or remove the empty entry. You can also skip this step.",
      );
      return;
    }
    setError("");
    if (!skip && next > step)
      update((d) => ({ ...d, reviewedSections: [...new Set([...d.reviewedSections, section])] }));
    setStep(Math.max(0, Math.min(6, next)));
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const doctorOptions = (
    <>
      <option value="">Not recorded</option>
      {data.careTeam
        .filter((d) => d.name.trim())
        .map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
            {d.specialty ? ` — ${d.specialty}` : ""}
          </option>
        ))}
    </>
  );
  function noEntries(label: string, collection: Collection) {
    return (
      !data[collection].length && (
        <div className="mt-6 border-y border-border py-6">
          <p className="text-muted-foreground mb-3">No {label} added yet.</p>
          <label className="flex items-center gap-3 min-h-12 text-base cursor-pointer">
            <input
              type="checkbox"
              checked={data.reviewedSections.includes(section)}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  reviewedSections: e.target.checked
                    ? [...new Set([...d.reviewedSections, section])]
                    : d.reviewedSections.filter((s) => s !== section),
                }))
              }
            />
            <span>{collection === "allergies" ? "No known allergies" : `No ${label} to add`}</span>
          </label>
        </div>
      )
    );
  }
  return (
    <main className="page-width pt-7 pb-3">
      <div className="flex justify-between items-center gap-4 mb-8">
        <Button asChild variant="ghost" className="px-0">
          <Link to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </Button>
        <span
          role="status"
          className={`text-sm flex items-center gap-2 ${saved ? "text-primary" : "text-warning"}`}
        >
          <ShieldCheck className="size-4" />
          {saved ? "Saved on this device" : "Not saved"}
        </span>
      </div>
      <div className="mb-9">
        <p className="eyebrow mb-2">My Patient Brief</p>
        <h1 className="display-title">A few details. A clearer picture.</h1>
        <p className="text-muted-foreground mt-3">
          Have the prescription slips handy. You can stop anytime — it saves.
        </p>
      </div>
      <div className="intake-layout">
        <aside className="steps-desktop">
          <nav aria-label="Brief steps" className="flex flex-col gap-2">
            {sectionNames.map((s, i) => (
              <Button
                key={s}
                variant={step === i ? "secondary" : "ghost"}
                className={`step-link ${step === i ? "step-current" : ""}`}
                aria-current={step === i ? "step" : undefined}
                onClick={() => move(i, true)}
              >
                <span className="step-number">
                  {data.reviewedSections.includes(s) && step !== i ? (
                    <Check className="size-4" />
                  ) : (
                    i + 1
                  )}
                </span>
                {s}
              </Button>
            ))}
          </nav>
          <p className="text-sm text-muted-foreground mt-7 pl-3">
            Only share what you know.
            <br />
            Every step can be skipped.
          </p>
        </aside>
        <section className="min-w-0">
          <div className="flex justify-between text-sm mb-3">
            <span className="text-primary font-medium">Step {step + 1} of 7</span>
            <span className="text-muted-foreground">{section}</span>
          </div>
          <div className="progress-track mb-8">
            <progress value={step + 1} max={7} aria-label="Intake progress" />
          </div>
          <h2 className="section-title mb-2">
            {step === 0 ? `About ${p.isCaregiver ? "your family member" : "you"}` : section}
          </h2>
          <p className="text-base text-muted-foreground mb-7">
            {
              [
                "Start with the basics. Leave anything you're unsure of blank.",
                `Health conditions ${p.isCaregiver ? "they are" : "you are"} living with, in the words you know.`,
                `Add all ${their} medicines, including supplements and traditional remedies.`,
                `Record anything that causes an allergic reaction, and what happens.`,
                `Include past operations and other medical procedures.`,
                `The doctors and specialists involved in ${their} care.`,
                "Take a moment to check the details. You can always come back and change them.",
              ][step]
            }
          </p>
          {step === 0 && (
            <>
              <label className="flex min-h-16 items-center justify-between gap-4 border-y border-border py-3 mb-7 cursor-pointer">
                <span className="text-base">I'm filling this in for a family member</span>
                <Switch
                  checked={p.isCaregiver}
                  onCheckedChange={(isCaregiver) =>
                    update((current) => {
                      const profile = { ...current.profile, isCaregiver };
                      if (isCaregiver) {
                        if (profile.relationToPatient === "self") delete profile.relationToPatient;
                      } else {
                        profile.relationToPatient = "self";
                      }
                      return { ...current, profile };
                    })
                  }
                  aria-label="I'm filling this in for a family member"
                  className="h-8 w-14"
                />
              </label>
              <div className="form-grid">
                <Field
                  label="Preferred name"
                  value={p.preferredName}
                  onChange={(preferredName) => setProfile({ preferredName })}
                  placeholder="The name the doctor should use"
                />
                <Field
                  label="Age range"
                  value={p.ageRange}
                  onChange={(ageRange) => setProfile({ ageRange: ageRange as Profile["ageRange"] })}
                >
                  <option value="">Choose age range</option>
                  {["under 18", "18-39", "40-64", "65-79", "80+"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Field>
                <Field
                  label="Sex"
                  value={p.sex}
                  onChange={(sex) => setProfile({ sex: sex as Profile["sex"] })}
                >
                  <option value="">Choose an option</option>
                  {["Female", "Male", "Other", "Prefer not to say"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Field>
                <Field
                  label="Country"
                  value={p.country}
                  onChange={(country) => setProfile({ country })}
                />
                <Field
                  label="ABHA number (optional)"
                  hint="Your Ayushman Bharat Health Account number."
                  value={p.abhaNumber || ""}
                  onChange={(abhaNumber) => setProfile({ abhaNumber })}
                />
                {p.isCaregiver && (
                  <Field
                    label="Your relationship to the patient"
                    hint="Optional. Used to phrase AI questions only with your permission."
                    value={p.relationToPatient ?? ""}
                    onChange={(value) =>
                      update((current) => {
                        const profile = { ...current.profile };
                        if (value)
                          profile.relationToPatient = value as NonNullable<
                            Profile["relationToPatient"]
                          >;
                        else delete profile.relationToPatient;
                        return { ...current, profile };
                      })
                    }
                  >
                    <option value="">Choose a relationship</option>
                    <option value="father">Father</option>
                    <option value="mother">Mother</option>
                    <option value="spouse">Spouse</option>
                    <option value="other family">Other family member</option>
                  </Field>
                )}
                {p.isCaregiver && (
                  <Field
                    label="Your name (caregiver)"
                    value={p.caregiverName || ""}
                    onChange={(caregiverName) => setProfile({ caregiverName })}
                  />
                )}
              </div>
              <h3 className="font-semibold mt-8 mb-4">Emergency contact</h3>
              <div className="form-grid">
                {(
                  [
                    ["name", "Contact name"],
                    ["relation", "Relationship"],
                    ["phone", "Phone number"],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    type={key === "phone" ? "tel" : "text"}
                    value={p.emergencyContact[key]}
                    {...(key === "phone" ? { placeholder: "+91" } : {})}
                    onChange={(value) =>
                      setProfile({ emergencyContact: { ...p.emergencyContact, [key]: value } })
                    }
                  />
                ))}
              </div>
            </>
          )}
          {step === 1 && (
            <>
              {noEntries("conditions", "conditions")}
              {data.conditions.map((c, i) => (
                <RecordEditor
                  key={c.id}
                  title={`Condition ${i + 1}`}
                  onRemove={() => remove("conditions", c.id)}
                >
                  <div className="form-grid">
                    <Field
                      label="Condition name"
                      value={c.name}
                      onChange={(name) => edit("conditions", c.id, { name })}
                      placeholder="e.g. High blood pressure"
                    />
                    <Field
                      label="Year diagnosed (optional)"
                      value={c.diagnosedYear || ""}
                      maxLength={4}
                      onChange={(diagnosedYear) => edit("conditions", c.id, { diagnosedYear })}
                      placeholder="e.g. 2018"
                    />
                    <Field
                      label="Status"
                      value={c.status}
                      onChange={(status) =>
                        edit("conditions", c.id, { status: status as Condition["status"] })
                      }
                    >
                      <option value="active">Active</option>
                      <option value="managed">Managed</option>
                      <option value="in remission">In remission (signs reduced or gone)</option>
                      <option value="resolved">Resolved</option>
                    </Field>
                    <Field
                      label="Treating doctor (optional)"
                      value={c.treatingDoctorId || ""}
                      onChange={(treatingDoctorId) =>
                        edit("conditions", c.id, { treatingDoctorId })
                      }
                    >
                      {doctorOptions}
                    </Field>
                  </div>
                  <div className="mt-5">
                    <Field
                      label="Notes (optional)"
                      type="textarea"
                      value={c.notes || ""}
                      onChange={(notes) => edit("conditions", c.id, { notes })}
                    />
                  </div>
                </RecordEditor>
              ))}
              <Button
                variant="outline"
                className="mt-5"
                onClick={() =>
                  add("conditions", { id: crypto.randomUUID(), name: "", status: "active" })
                }
              >
                <Plus />
                {data.conditions.length ? "Add another condition" : "Add a condition"}
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              {noEntries("medicines", "medications")}
              {data.medications.map((m, i) => (
                <RecordEditor
                  key={m.id}
                  title={`Medicine ${i + 1}`}
                  onRemove={() => remove("medications", m.id)}
                >
                  <div className="form-grid">
                    <Field
                      label="Brand name"
                      required
                      value={m.brandName}
                      onChange={(brandName) => {
                        edit("medications", m.id, { brandName });
                        setError("");
                      }}
                      placeholder="e.g. Telma 40"
                      hint="Exactly as written on the prescription."
                    />
                    <Field
                      label="Generic name / salt (optional)"
                      value={m.genericName || ""}
                      onChange={(genericName) => edit("medications", m.id, { genericName })}
                      placeholder="e.g. Telmisartan 40mg"
                      hint="Ask your chemist if unsure"
                    />
                    <MedicineSchedule
                      dose={m.dose}
                      frequency={m.frequency}
                      onChange={(patch) => edit("medications", m.id, patch)}
                    />
                    <Field
                      label="Medicine type"
                      value={m.type}
                      onChange={(type) =>
                        edit("medications", m.id, { type: type as Medication["type"] })
                      }
                    >
                      <option value="prescription">Prescription</option>
                      <option value="over-the-counter">
                        Over-the-counter (without prescription)
                      </option>
                      <option value="supplement">Supplement</option>
                      <option value="ayurvedic/homeopathic">Ayurvedic / homeopathic</option>
                    </Field>
                    <div>
                      <Field
                        label="Prescribed by (optional)"
                        value={m.prescriberId || ""}
                        onChange={(prescriberId) => edit("medications", m.id, { prescriberId })}
                      >
                        {doctorOptions}
                        {inlineDoctor && m.prescriberId === inlineDoctor && (
                          <option value={inlineDoctor}>New doctor</option>
                        )}
                      </Field>
                      <Button
                        variant="link"
                        className="px-0 text-sm"
                        onClick={() => {
                          const id = crypto.randomUUID();
                          add("careTeam", { id, name: "", specialty: "" });
                          edit("medications", m.id, { prescriberId: id });
                          setInlineDoctor(id);
                        }}
                      >
                        <Plus />
                        Add a doctor
                      </Button>
                    </div>
                    <Field
                      label="Reason for taking (optional)"
                      value={m.reason || ""}
                      onChange={(reason) => edit("medications", m.id, { reason })}
                    />
                    <Field
                      label="Pharmacy (optional)"
                      value={m.pharmacy || ""}
                      onChange={(pharmacy) => edit("medications", m.id, { pharmacy })}
                    />
                    <Field
                      label="Started on (optional)"
                      value={m.startedDate || ""}
                      onChange={(startedDate) => edit("medications", m.id, { startedDate })}
                      placeholder="DD/MM/YYYY"
                    />
                  </div>
                  {inlineDoctor && m.prescriberId === inlineDoctor && (
                    <div className="border-t border-border mt-5 pt-5">
                      <h4 className="font-medium mb-4">New care team member</h4>
                      <div className="form-grid">
                        <Field
                          label="Doctor's name"
                          value={data.careTeam.find((d) => d.id === inlineDoctor)?.name || ""}
                          onChange={(name) => edit("careTeam", inlineDoctor, { name })}
                        />
                        <Field
                          label="Doctor's specialty"
                          value={data.careTeam.find((d) => d.id === inlineDoctor)?.specialty || ""}
                          onChange={(specialty) => edit("careTeam", inlineDoctor, { specialty })}
                        />
                      </div>
                    </div>
                  )}
                </RecordEditor>
              ))}
              {error && (
                <p role="alert" className="text-warning text-base mt-4">
                  {error}
                </p>
              )}
              <Button
                variant="outline"
                className="mt-5"
                onClick={() =>
                  add("medications", {
                    id: crypto.randomUUID(),
                    brandName: "",
                    dose: "",
                    frequency: "",
                    type: "prescription",
                  })
                }
              >
                <Plus />
                {data.medications.length ? "Add another medicine" : "Add a medicine"}
              </Button>
            </>
          )}
          {step === 3 && (
            <>
              {noEntries("allergies", "allergies")}
              {data.allergies.map((a, i) => (
                <RecordEditor
                  key={a.id}
                  title={`Allergy ${i + 1}`}
                  onRemove={() => remove("allergies", a.id)}
                >
                  <div className="form-grid">
                    <Field
                      label="Allergy to"
                      value={a.substance}
                      onChange={(substance) => edit("allergies", a.id, { substance })}
                      placeholder="e.g. Penicillin, peanuts"
                    />
                    <Field
                      label="Reaction"
                      value={a.reaction}
                      onChange={(reaction) => edit("allergies", a.id, { reaction })}
                      placeholder="e.g. Rash, swelling"
                    />
                    <Field
                      label="Severity"
                      value={a.severity}
                      onChange={(severity) =>
                        edit("allergies", a.id, { severity: severity as Allergy["severity"] })
                      }
                    >
                      <option value="mild">Mild</option>
                      <option value="moderate">Moderate</option>
                      <option value="severe">Severe</option>
                    </Field>
                  </div>
                </RecordEditor>
              ))}
              <Button
                variant="outline"
                className="mt-5"
                onClick={() =>
                  add("allergies", {
                    id: crypto.randomUUID(),
                    substance: "",
                    reaction: "",
                    severity: "mild",
                  })
                }
              >
                <Plus />
                {data.allergies.length ? "Add another allergy" : "Add an allergy"}
              </Button>
            </>
          )}
          {step === 4 && (
            <>
              {noEntries("surgeries or procedures", "procedures")}
              {data.procedures.map((r, i) => (
                <RecordEditor
                  key={r.id}
                  title={`Procedure ${i + 1}`}
                  onRemove={() => remove("procedures", r.id)}
                >
                  <div className="form-grid">
                    <Field
                      label="Surgery or procedure name"
                      value={r.name}
                      onChange={(name) => edit("procedures", r.id, { name })}
                    />
                    <Field
                      label="Year (optional)"
                      value={r.year || ""}
                      maxLength={4}
                      placeholder="e.g. 2020"
                      onChange={(year) => edit("procedures", r.id, { year })}
                    />
                  </div>
                  <div className="mt-5">
                    <Field
                      label="Notes (optional)"
                      type="textarea"
                      value={r.notes || ""}
                      onChange={(notes) => edit("procedures", r.id, { notes })}
                    />
                  </div>
                </RecordEditor>
              ))}
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => add("procedures", { id: crypto.randomUUID(), name: "" })}
              >
                <Plus />
                {data.procedures.length ? "Add another procedure" : "Add a surgery or procedure"}
              </Button>
            </>
          )}
          {step === 5 && (
            <>
              {noEntries("care team members", "careTeam")}
              {data.careTeam.map((d, i) => (
                <RecordEditor
                  key={d.id}
                  title={`Care team member ${i + 1}`}
                  onRemove={() => remove("careTeam", d.id)}
                >
                  <div className="form-grid">
                    {(
                      [
                        ["name", "Doctor’s name"],
                        ["specialty", "Specialty"],
                        ["hospitalOrClinic", "Hospital or clinic (optional)"],
                        ["phone", "Phone number (optional)"],
                      ] as const
                    ).map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        value={d[key] || ""}
                        type={key === "phone" ? "tel" : "text"}
                        onChange={(value) =>
                          edit("careTeam", d.id, { [key]: value } as Partial<CareTeamMember>)
                        }
                      />
                    ))}
                  </div>
                </RecordEditor>
              ))}
              <Button
                variant="outline"
                className="mt-5"
                onClick={() =>
                  add("careTeam", { id: crypto.randomUUID(), name: "", specialty: "" })
                }
              >
                <Plus />
                {data.careTeam.length ? "Add another care team member" : "Add a care team member"}
              </Button>
            </>
          )}
          {step === 6 && (
            <>
              <div className="border-y border-border divide-y divide-border">
                {sectionNames.slice(0, 6).map((s, i) => (
                  <div key={s} className="py-3 flex justify-between items-center gap-3">
                    <div>
                      <p className="font-medium">{s}</p>
                      <p className="text-sm text-muted-foreground">
                        {i === 0
                          ? p.preferredName || "Name not added"
                          : `${[data.conditions.filter((x) => x.name.trim()).length, data.medications.filter((x) => x.brandName.trim()).length, data.allergies.filter((x) => x.substance.trim()).length, data.procedures.filter((x) => x.name.trim()).length, data.careTeam.filter((x) => x.name.trim()).length][i - 1] || 0} entries`}
                      </p>
                    </div>
                    <Button variant="ghost" onClick={() => move(i, true)}>
                      Edit
                      <ArrowRight />
                    </Button>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-base text-muted-foreground">
                Your doctor can help check any missing or uncertain details. This is your summary,
                not a medical assessment.
              </p>
            </>
          )}
          <div className="border-t border-border mt-9 pt-6 flex flex-wrap items-center justify-between gap-3">
            {step > 0 ? (
              <Button variant="ghost" onClick={() => move(step - 1, true)}>
                <ArrowLeft />
                Back
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-3">
              {step < 6 && (
                <Button variant="ghost" onClick={() => move(step + 1, true)}>
                  Skip
                </Button>
              )}
              <Button
                onClick={() => {
                  if (step === 6) void navigate({ to: "/brief" });
                  else move(step + 1);
                }}
              >
                {step === 6 ? (
                  <>
                    <FileText />
                    View my brief
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight />
                  </>
                )}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
