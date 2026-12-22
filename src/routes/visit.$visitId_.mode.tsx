import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/components/patientbrief/provider";
import { questionAudience, questionTiers } from "@/lib/questions";

export const Route = createFileRoute("/visit/$visitId_/mode")({
  head: () => ({
    meta: [
      { title: "Visit mode — PatientBrief" },
      {
        name: "description",
        content: "Ask one large-text question at a time and save private notes during your visit.",
      },
      { property: "og:title", content: "Visit mode — PatientBrief" },
      {
        property: "og:description",
        content: "A calm, large-text question screen for doctor visits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VisitModePage,
});

function VisitModePage() {
  const { visitId } = Route.useParams();
  const { data, update } = usePatient();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const visit = data.visits.find((item) => item.id === visitId);
  const tiers = questionTiers(visit?.questions ?? []);
  const questions = [...tiers.top, ...tiers.ifTime, ...tiers.more];
  const question = questions[index];

  function changeQuestion(answer: string | undefined, notCovered: boolean | undefined) {
    if (!visit || !question) return;
    update((current) => ({
      ...current,
      visits: current.visits.map((item) =>
        item.id === visitId
          ? {
              ...item,
              questions: item.questions.map((entry) =>
                entry.id === question.id
                  ? {
                      ...entry,
                      ...(answer === undefined ? {} : { answer }),
                      ...(notCovered === undefined ? {} : { notCovered }),
                    }
                  : entry,
              ),
            }
          : item,
      ),
    }));
  }

  function finishVisit() {
    if (!visit) return;
    const saved = update((current) => ({
      ...current,
      visits: current.visits.map((item) =>
        item.id === visitId ? { ...item, completed: true } : item,
      ),
    }));
    if (saved) void navigate({ to: "/visit/$visitId/summary", params: { visitId } });
  }

  if (!visit) {
    return (
      <main className="visit-mode flex items-center justify-center text-center">
        <div>
          <h1 className="display-title">This visit could not be found.</h1>
          <Button asChild className="mt-6">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </main>
    );
  }

  if (!question) {
    return (
      <main className="visit-mode flex items-center justify-center text-center">
        <div>
          <h1 className="display-title">No questions in this visit.</h1>
          <Button asChild className="mt-6">
            <Link to="/visit/$visitId" params={{ visitId }}>
              Back to question list
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main
      className="visit-mode"
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start === null || end === undefined) return;
        const distance = end - start;
        if (distance < -60 && index < visit.questions.length - 1) setIndex(index + 1);
        if (distance > 60 && index > 0) setIndex(index - 1);
      }}
    >
      <div className="visit-mode-inner">
        {visit.redFlagNote && (
          <div
            role="alert"
            className="mb-6 border-l-4 border-destructive bg-destructive/10 text-foreground p-4"
          >
            {visit.redFlagNote}
          </div>
        )}
        <header className="flex items-center justify-between gap-4">
          <Button asChild variant="ghost" className="px-0">
            <Link to="/visit/$visitId" params={{ visitId }}>
              <X />
              Exit visit mode
            </Link>
          </Button>
          <span className="font-medium" aria-live="polite">
            {index + 1} of {visit.questions.length}
          </span>
        </header>

        <div
          className="visit-dots"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={visit.questions.length}
          aria-valuenow={index + 1}
          aria-label="Question progress"
        >
          {visit.questions.map((item, dotIndex) => (
            <span
              key={item.id}
              data-current={dotIndex === index}
              data-covered={!item.notCovered && Boolean(item.answer?.trim())}
            />
          ))}
        </div>

        <section className="visit-question" aria-labelledby="current-question">
          <p className="eyebrow mb-4">
            {tiers.top.includes(question)
              ? "Top 3 — ask these first"
              : tiers.ifTime.includes(question)
                ? "If there's time"
                : "More ideas"}
            {" · "}For {question.audience ?? questionAudience(question.theme)}
          </p>
          {index === 0 && (
            <aside className="visit-tip mb-6">
              It's okay to say: “Doctor, I have a few questions written down — may I ask them?”
            </aside>
          )}
          <h1 id="current-question">{question.text}</h1>
          <label htmlFor="visit-answer" className="answer-label">
            Answer or note
          </label>
          <textarea
            id="visit-answer"
            value={question.answer ?? ""}
            onChange={(event) => changeQuestion(event.target.value, undefined)}
            placeholder="Write the doctor's answer or anything you want to remember"
          />
          <label className="uncovered-toggle">
            <input
              type="checkbox"
              checked={question.notCovered}
              onChange={(event) => changeQuestion(undefined, event.target.checked)}
            />
            <span>Doctor didn't cover this</span>
          </label>
        </section>

        <footer className="visit-mode-controls">
          <Button
            variant="outline"
            size="lg"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <ArrowLeft />
            Back
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={index === visit.questions.length - 1}
            onClick={() => setIndex(index + 1)}
          >
            Next
            <ArrowRight />
          </Button>
          <Button size="lg" onClick={finishVisit}>
            <Check />
            Finish visit
          </Button>
        </footer>
      </div>
    </main>
  );
}
