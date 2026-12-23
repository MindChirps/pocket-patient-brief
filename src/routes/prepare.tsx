import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { AiConsent } from "@/components/patientbrief/ai-consent";
import {
  aiUnavailableReason,
  asVisitQuestions,
  inferVisitType,
  makeAiInput,
  urgentNote,
  withLibraryFallback,
  type Consent,
} from "@/lib/ai-coach";
import { generateQuestions } from "@/lib/coach.functions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/patientbrief/fields";
import { usePatient } from "@/components/patientbrief/provider";
import {
  buildQuestionList,
  sameQuestionMeaning,
  visitPurposeReady,
  VISIT_TYPES,
  WORRY_OPTIONS,
} from "@/lib/questions";
import { todayInputValue } from "@/lib/visits";
import type { Visit, VisitQuestion } from "@/lib/models";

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
        content:
          "Prepare private library questions with optional, consent-based OpenAI suggestions.",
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
  const [visitPurpose, setVisitPurpose] = useState("");
  const [worries, setWorries] = useState<string[]>([]);
  const [otherWorry, setOtherWorry] = useState("");
  const [showConsent, setShowConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const generate = useServerFn(generateQuestions);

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

  const goals = worries.map((worry) =>
    worry === "Other" && otherWorry.trim() ? `Other: ${otherWorry.trim()}` : worry,
  );
  const selectedDoctor = data.careTeam.find((doctor) => doctor.id === doctorChoice);
  const customSpecialtyParts = doctorName.split(/\s+[—–-]\s+/);
  const customSpecialty = /\b(?:dr|doctor)\b/i.test(doctorName)
    ? customSpecialtyParts.length > 1
      ? (customSpecialtyParts.at(-1)?.trim() ?? "")
      : ""
    : doctorName.trim();
  const effectiveVisitType = inferVisitType(visitType, `${visitPurpose} ${situation}`);
  const setup = {
    condition,
    situation: situation.trim(),
    visitPurpose: visitPurpose.trim(),
    visitType: effectiveVisitType,
    worries: goals,
    doctorSpecialty: selectedDoctor?.specialty ?? customSpecialty,
    ...(customDoctor ? { doctorName: doctorName.trim() } : {}),
  };
  const localWarning = urgentNote({
    statusNote: `${visitPurpose} ${situation}`,
    worries: goals,
    country: data.profile.country,
  });

  async function buildList(consent?: Consent) {
    if (!condition || !visitType || !doctorReady || !date || !visitPurposeReady(visitPurpose))
      return;
    if (busy) return;
    setBusy(true);
    type BuildResult = {
      questions: VisitQuestion[];
      bringList: string[];
      redFlagNote: string | null;
      aiStatus: "ai" | "library" | "skipped";
      aiUnavailableReason?: string;
    };
    const libraryQuestions = buildQuestionList({
      condition,
      visitType: effectiveVisitType,
      worries: goals,
      visitPurpose: visitPurpose.trim(),
      situation: situation.trim(),
      procedures: data.procedures.map((procedure) => procedure.name),
      otherConditions: data.conditions.map((item) => item.name),
    });
    const fallbackFor = (reason: string): BuildResult => ({
      questions: libraryQuestions,
      bringList: [],
      redFlagNote: localWarning,
      aiStatus: "library",
      aiUnavailableReason: reason,
    });
    const result: BuildResult = consent
      ? await withLibraryFallback(async () => {
          const input = makeAiInput(data, setup, consent);
          const response = await generate({ data: input });
          if (!response.ok) {
            console.error("AI Coach request failed", { code: response.status });
            return fallbackFor(
              "reason" in response ? response.reason : aiUnavailableReason(response.status),
            );
          }
          return {
            questions: (() => {
              const tailored = asVisitQuestions(response.output);
              const more = libraryQuestions
                .filter(
                  (question) => !tailored.some((other) => sameQuestionMeaning(question, other)),
                )
                .slice(0, 4);
              return [
                ...tailored,
                ...more.map((question) => ({ ...question, tier: "more" as const })),
              ];
            })(),
            bringList: response.output.bringList,
            redFlagNote: localWarning ?? response.output.redFlagNote,
            aiStatus: "ai",
          };
        }, fallbackFor)
      : {
          questions: libraryQuestions,
          bringList: [],
          redFlagNote: localWarning,
          aiStatus: "skipped",
        };
    const id = crypto.randomUUID();
    const visit: Visit = {
      id,
      date,
      ...(customDoctor ? { doctorName: doctorName.trim() } : { doctorId: doctorChoice }),
      visitType: effectiveVisitType,
      condition,
      situation: situation.trim(),
      visitPurpose: visitPurpose.trim(),
      goalsForVisit: goals,
      questions: result.questions,
      bringList: result.bringList,
      redFlagNote: result.redFlagNote,
      aiStatus: result.aiStatus,
      ...(result.aiUnavailableReason ? { aiUnavailableReason: result.aiUnavailableReason } : {}),
      completed: false,
    };
    const saved = update((current) => ({ ...current, visits: [visit, ...current.visits] }));
    setBusy(false);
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
        Your question list starts with the written library. OpenAI suggestions are optional and need
        your permission.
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
                label="What's this visit about?"
                value={visitPurpose}
                onChange={setVisitPurpose}
                type="textarea"
                maxLength={300}
                required
                placeholder="Describe your main concern or the decision you want help with"
                hint={`${visitPurpose.trim().length}/300 characters. At least 10 characters. Sent to OpenAI only with your permission; leave out identifying details.`}
              />
            </div>
            <div className="mt-5">
              <Field
                label="Where things stand (optional)"
                value={situation}
                onChange={setSituation}
                type="textarea"
                maxLength={200}
                placeholder="A short note about what has happened so far"
                hint={`${situation.length}/200 characters. Sent to OpenAI only if you choose it. Leave out identifying details.`}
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
              <Button
                disabled={!condition || !visitPurposeReady(visitPurpose) || busy}
                onClick={() => setShowConsent(true)}
              >
                Build my question list
                <ArrowRight />
              </Button>
            </div>
            {localWarning && (
              <div
                role="alert"
                className="mt-6 border-l-4 border-destructive bg-destructive/10 text-foreground p-4"
              >
                {localWarning}
              </div>
            )}
            {showConsent && condition && (
              <AiConsent
                data={data}
                setup={setup}
                busy={busy}
                onApprove={(consent) => void buildList(consent)}
                onSkip={() => void buildList()}
              />
            )}
          </>
        )}
      </section>
    </main>
  );
}
