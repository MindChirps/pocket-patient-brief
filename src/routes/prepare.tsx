import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/patientbrief/fields";
import { usePatient } from "@/components/patientbrief/provider";
import { buildQuestionList, VISIT_TYPES, WORRY_OPTIONS } from "@/lib/questions";
import { todayInputValue } from "@/lib/visits";
import type { Visit } from "@/lib/models";

export const Route = createFileRoute("/prepare")({
  head: () => ({
    meta: [
      { title: "Prepare for a visit — PatientBrief" },
      {
        name: "description",
        content:
          "Choose your doctor, visit type and concerns to build a private list of library questions.",
      },
      { property: "og:title", content: "Prepare for a visit — PatientBrief" },
      {
        property: "og:description",
        content: "Build a thoughtful doctor-visit question list without AI or online storage.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PreparePage,
});

function PreparePage() {
  const { data, update } = usePatient();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [doctorChoice, setDoctorChoice] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [date, setDate] = useState("");
  const [visitType, setVisitType] = useState("");
  const [conditionChoice, setConditionChoice] = useState("");
  const [otherCondition, setOtherCondition] = useState("");
  const [situation, setSituation] = useState("");
  const [worries, setWorries] = useState<string[]>([]);
  const [otherWorry, setOtherWorry] = useState("");

  useEffect(() => setDate(todayInputValue()), []);

  const customDoctor = doctorChoice === "__other";
  const doctorReady = Boolean(doctorChoice) && (!customDoctor || Boolean(doctorName.trim()));
  const customCondition = conditionChoice === "__other";
  const condition = customCondition ? otherCondition.trim() : conditionChoice;

  function toggleWorry(worry: string) {
    setWorries((current) => {
      if (current.includes(worry)) return current.filter((item) => item !== worry);
      return current.length < 3 ? [...current, worry] : current;
    });
  }

  function buildList() {
    if (!condition || !visitType || !doctorReady || !date) return;
    const id = crypto.randomUUID();
    const goals = worries.map((worry) =>
      worry === "Other" && otherWorry.trim() ? `Other: ${otherWorry.trim()}` : worry,
    );
    const visit: Visit = {
      id,
      date,
      ...(customDoctor ? { doctorName: doctorName.trim() } : { doctorId: doctorChoice }),
      visitType,
      condition,
      situation: situation.trim(),
      goalsForVisit: goals,
      questions: buildQuestionList({ condition, visitType, worries: goals }),
      completed: false,
    };
    const saved = update((current) => ({ ...current, visits: [visit, ...current.visits] }));
    if (!saved) {
      toast.error("The visit could not be saved on this device.");
      return;
    }
    void navigate({ to: "/visit/$visitId", params: { visitId: id } });
  }

  return (
    <main className="page-width pt-7 pb-14">
      <div className="flex justify-between gap-4 items-center mb-7">
        <Button asChild variant="ghost" className="px-0">
          <Link to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </Button>
        <span className="text-primary text-sm flex items-center gap-2">
          <ShieldCheck className="size-4" />
          Only on this device
        </span>
      </div>
      <p className="eyebrow mb-2">Prepare for a visit</p>
      <h1 className="display-title">A few questions, ready for the doctor.</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl">
        Three short steps. Your list comes only from the written question library — no AI and
        nothing sent online.
      </p>

      <div className="coach-progress mt-8 mb-8" aria-label={`Step ${step} of 3`}>
        <div className="flex justify-between text-sm mb-2">
          <span>
            Step {step} of 3:{" "}
            {step === 1 ? "Doctor and date" : step === 2 ? "Type of visit" : "Your concerns"}
          </span>
          <span>{Math.round((step / 3) * 100)}%</span>
        </div>
        <div className="progress-track">
          <progress value={step} max={3} aria-label="Coach setup progress" />
        </div>
      </div>

      <section className="settings-card coach-card">
        {step === 1 && (
          <>
            <h2 className="section-title">Which doctor or specialty will you see?</h2>
            <div className="form-grid mt-6">
              <Field
                label="Doctor or specialty"
                value={doctorChoice}
                onChange={setDoctorChoice}
                required
              >
                <option value="">Choose a doctor or specialty</option>
                {data.careTeam.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                    {doctor.specialty ? ` — ${doctor.specialty}` : ""}
                  </option>
                ))}
                <option value="__other">Another doctor / specialty</option>
              </Field>
              <Field
                label="Appointment date"
                type="date"
                value={date}
                onChange={setDate}
                required
              />
              {customDoctor && (
                <Field
                  label="Doctor or specialty name"
                  value={doctorName}
                  onChange={setDoctorName}
                  placeholder="For example, Dr Sharma — Urology"
                  required
                />
              )}
            </div>
            <div className="flex justify-end mt-7">
              <Button disabled={!doctorReady || !date} onClick={() => setStep(2)}>
                Next: type of visit
                <ArrowRight />
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="section-title">What kind of visit is this?</h2>
            <div className="visit-type-grid mt-6" role="group" aria-label="Visit type">
              {VISIT_TYPES.map((type) => (
                <button
                  type="button"
                  key={type}
                  className="choice-card"
                  aria-pressed={visitType === type}
                  onClick={() => setVisitType(type)}
                >
                  <span>{type}</span>
                  {visitType === type && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-between gap-3 mt-7">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft />
                Back
              </Button>
              <Button disabled={!visitType} onClick={() => setStep(3)}>
                Next: your concerns
                <ArrowRight />
              </Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="section-title">What would you like to discuss?</h2>
            <div className="form-grid mt-6">
              <Field
                label="Condition"
                value={conditionChoice}
                onChange={setConditionChoice}
                required
              >
                <option value="">Choose a condition</option>
                {data.conditions
                  .filter((item) => item.name.trim())
                  .map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                <option value="__other">Another condition</option>
              </Field>
              {customCondition && (
                <Field
                  label="Type the condition"
                  value={otherCondition}
                  onChange={setOtherCondition}
                  placeholder="For example, asthma"
                  required
                />
              )}
            </div>
            <div className="mt-5">
              <Field
                label="Where things stand (optional)"
                value={situation}
                onChange={setSituation}
                type="textarea"
                maxLength={200}
                placeholder="A short note about what has happened so far"
                hint={`${situation.length}/200 characters. This note stays on this device.`}
              />
            </div>
            <fieldset className="mt-6">
              <legend className="font-medium">What is worrying you? Choose up to three.</legend>
              <div className="worry-chips mt-3">
                {WORRY_OPTIONS.map((worry) => {
                  const selected = worries.includes(worry);
                  return (
                    <button
                      key={worry}
                      type="button"
                      className="worry-chip"
                      aria-pressed={selected}
                      disabled={!selected && worries.length >= 3}
                      onClick={() => toggleWorry(worry)}
                    >
                      {selected && <Check aria-hidden="true" />}
                      {worry}
                    </button>
                  );
                })}
              </div>
              {worries.includes("Other") && (
                <div className="mt-4">
                  <Field
                    label="Your other worry"
                    value={otherWorry}
                    onChange={setOtherWorry}
                    maxLength={80}
                    placeholder="Write it in your own words"
                  />
                </div>
              )}
            </fieldset>
            <div className="flex flex-wrap justify-between gap-3 mt-7">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft />
                Back
              </Button>
              <Button disabled={!condition} onClick={buildList}>
                Build my question list
                <ArrowRight />
              </Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
