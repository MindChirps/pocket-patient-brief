import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Play, Plus, Printer, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/components/patientbrief/provider";
import { PlainShareButton } from "@/components/patientbrief/plain-share";
import { disclaimer } from "@/lib/brief";
import type { VisitQuestion } from "@/lib/models";
import { libraryQuestion, moveQuestion, orderedQuestions } from "@/lib/questions";
import { questionListText, visitDate, visitDoctor } from "@/lib/visits";

export const Route = createFileRoute("/visit/$visitId")({
  head: () => ({
    meta: [
      { title: "My question list — PatientBrief" },
      {
        name: "description",
        content: "Review, organise, print and share your private doctor-visit question list.",
      },
      { property: "og:title", content: "My question list — PatientBrief" },
      {
        property: "og:description",
        content: "A library-based question list that stays on your device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuestionListPage,
});

function QuestionListPage() {
  const { visitId } = Route.useParams();
  const { data, update } = usePatient();
  const [ownQuestion, setOwnQuestion] = useState("");
  const maybeVisit = data.visits.find((item) => item.id === visitId);

  function changeQuestions(questions: VisitQuestion[]) {
    update((current) => ({
      ...current,
      visits: current.visits.map((item) => (item.id === visitId ? { ...item, questions } : item)),
    }));
  }

  function addOwnQuestion() {
    const text = ownQuestion.trim();
    if (!text || !maybeVisit) return;
    changeQuestions([
      ...maybeVisit.questions,
      {
        id: `mine-${crypto.randomUUID()}`,
        text,
        theme: "My questions",
        source: "mine",
        answer: "",
        notCovered: false,
        starred: false,
      },
    ]);
    setOwnQuestion("");
  }

  if (!maybeVisit) {
    return (
      <main className="page-width py-16 text-center">
        <h1 className="display-title">This visit could not be found.</h1>
        <p className="text-muted-foreground mt-3 mb-6">It may have been removed with old data.</p>
        <Button asChild>
          <Link to="/">Back to home</Link>
        </Button>
      </main>
    );
  }

  const visit = maybeVisit;
  const ordered = orderedQuestions(visit.questions);
  const starred = ordered.filter((question) => question.starred);
  const unstarred = ordered.filter((question) => !question.starred);
  const themes = [...new Set(unstarred.map((question) => question.theme))];

  function questionCard(question: VisitQuestion, visibleGroup: VisitQuestion[]) {
    const index = visibleGroup.findIndex((item) => item.id === question.id);
    const library = libraryQuestion(question.id);
    return (
      <article className="question-item" key={question.id}>
        <div className="question-item-main">
          <Button
            variant="ghost"
            size="icon"
            className="star-button no-print"
            aria-label={
              question.starred ? `Remove star: ${question.text}` : `Star question: ${question.text}`
            }
            aria-pressed={question.starred}
            onClick={() =>
              changeQuestions(
                visit.questions.map((item) =>
                  item.id === question.id ? { ...item, starred: !item.starred } : item,
                ),
              )
            }
          >
            <Star fill={question.starred ? "currentColor" : "none"} />
          </Button>
          <div className="flex-1">
            <p className="question-text">{question.text}</p>
            <div className="flex flex-wrap gap-2 mt-2 no-print">
              {question.audience && <span className="status-pill">For {question.audience}</span>}
              {library?.status === "reviewed" && (
                <span className="status-pill">Community-reviewed</span>
              )}
              {question.source === "ai" && <span className="status-pill">Suggested</span>}
            </div>
            {(question.whyNow || question.whyAsk) && (
              <details className="why-ask no-print" open={Boolean(question.whyNow)}>
                <summary>{question.whyNow ? "Why this now" : "Why ask this"}</summary>
                <p>{question.whyNow ?? question.whyAsk}</p>
              </details>
            )}
          </div>
          <div className="question-controls no-print">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Move up: ${question.text}`}
              disabled={index <= 0}
              onClick={() =>
                changeQuestions(moveQuestion(visit.questions, question.id, -1, visibleGroup))
              }
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Move down: ${question.text}`}
              disabled={index === visibleGroup.length - 1}
              onClick={() =>
                changeQuestions(moveQuestion(visit.questions, question.id, 1, visibleGroup))
              }
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete question: ${question.text}`}
              onClick={() => {
                changeQuestions(visit.questions.filter((item) => item.id !== question.id));
                toast("Question removed from this visit.");
              }}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <main className="page-width visit-print-page pt-7 pb-14">
      <div className="no-print mb-7">
        <Button asChild variant="ghost" className="px-0">
          <Link to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </Button>
      </div>
      {visit.redFlagNote && (
        <div
          role="alert"
          className="mb-6 border-l-4 border-destructive bg-destructive/10 text-foreground p-4"
        >
          {visit.redFlagNote}
        </div>
      )}
      <div className="no-print flex flex-wrap justify-between items-end gap-5 mb-7">
        <div>
          <p className="eyebrow mb-2">Your question list</p>
          <h1 className="display-title">Make the visit count.</h1>
          <p className="text-muted-foreground mt-2">
            {visitDoctor(data, visit)} · {visitDate(visit.date)} · {visit.visitType}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <span className="status-pill" data-testid="question-list-source">
            {visit.aiStatus === "ai"
              ? "AI-tailored questions"
              : visit.aiStatus === "skipped"
                ? "Library questions (AI not used)"
                : `Library questions${visit.aiUnavailableReason ? ` (AI unavailable: ${visit.aiUnavailableReason})` : ""}`}
          </span>
          <span className="status-pill">{visit.questions.length} questions</span>
        </div>
      </div>
      <div className="no-print flex flex-wrap gap-3 mb-7">
        <Button onClick={() => window.print()}>
          <Printer />
          Print
        </Button>
        <PlainShareButton
          title="Questions for my visit"
          label="Share"
          getText={() => questionListText(data, visit, window.location.origin)}
        />
        <Button asChild disabled={!visit.questions.length}>
          <Link to="/visit/$visitId/mode" params={{ visitId }}>
            <Play />
            Start visit mode
          </Link>
        </Button>
      </div>

      <section className="settings-card no-print mb-7" aria-labelledby="add-question-title">
        <h2 id="add-question-title" className="font-medium">
          Add my own question
        </h2>
        <label htmlFor="own-question" className="sr-only">
          Your own question
        </label>
        <textarea
          id="own-question"
          value={ownQuestion}
          onChange={(event) => setOwnQuestion(event.target.value)}
          placeholder="Write one question in your own words"
          className="mt-3"
        />
        <Button
          variant="outline"
          className="mt-3"
          disabled={!ownQuestion.trim()}
          onClick={addOwnQuestion}
        >
          <Plus />
          Add my own question
        </Button>
      </section>

      <div className="patient-paper question-paper">
        <header className="paper-header border-b border-border pb-4">
          <p className="eyebrow mb-1">PatientBrief</p>
          <h2 className="font-display text-3xl">Questions for my visit</h2>
          <p className="mt-2">
            {visitDoctor(data, visit)} · {visitDate(visit.date)}
          </p>
          <p>
            {visit.visitType} · {visit.condition || "Condition not recorded"}
          </p>
          {visit.situation && <p className="mt-2">Where things stand: {visit.situation}</p>}
        </header>

        {visit.bringList && visit.bringList.length > 0 && (
          <section className="paper-section" aria-labelledby="bring-list-title">
            <h2 id="bring-list-title">Things to bring</h2>
            <ul className="list-disc pl-6">
              {visit.bringList.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {starred.length > 0 && (
          <section className="paper-section" aria-labelledby="starred-title">
            <h2 id="starred-title">Starred questions</h2>
            <div className="question-list">
              {starred.map((question) => questionCard(question, starred))}
            </div>
          </section>
        )}
        {themes.map((theme) => {
          const group = unstarred.filter((question) => question.theme === theme);
          return (
            <section
              className="paper-section"
              key={theme}
              aria-labelledby={`theme-${theme.replace(/\W/g, "-")}`}
            >
              <h2 id={`theme-${theme.replace(/\W/g, "-")}`}>{theme}</h2>
              <div className="question-list">
                {group.map((question) => questionCard(question, group))}
              </div>
            </section>
          );
        })}
        {!visit.questions.length && <p className="py-8">No questions yet. Add your own above.</p>}
        <p className="paper-footer text-sm text-muted-foreground mt-6">{disclaimer}</p>
      </div>
    </main>
  );
}
