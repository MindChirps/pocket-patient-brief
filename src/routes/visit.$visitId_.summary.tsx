import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/components/patientbrief/provider";
import { PlainShareButton } from "@/components/patientbrief/plain-share";
import { VisitFeedback } from "@/components/patientbrief/visit-feedback";
import { disclaimer } from "@/lib/brief";
import { visitDate, visitDoctor, visitSummaryText } from "@/lib/visits";

export const Route = createFileRoute("/visit/$visitId_/summary")({
  head: () => ({
    meta: [
      { title: "Visit summary — PatientBrief" },
      {
        name: "description",
        content:
          "Review visit answers, follow up on uncovered questions and share notes with family.",
      },
      { property: "og:title", content: "Visit summary — PatientBrief" },
      {
        property: "og:description",
        content: "Private visit questions, answers and follow-up notes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VisitSummaryPage,
});

function VisitSummaryPage() {
  const { visitId } = Route.useParams();
  const { data } = usePatient();
  const visit = data.visits.find((item) => item.id === visitId);

  if (!visit) {
    return (
      <main className="page-width py-16 text-center">
        <h1 className="display-title">This visit could not be found.</h1>
        <Button asChild className="mt-6">
          <Link to="/">Back to home</Link>
        </Button>
      </main>
    );
  }

  const uncovered = visit.questions.filter((question) => question.notCovered);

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
          <p className="eyebrow mb-2">Visit summary</p>
          <h1 className="display-title">What you discussed, in one place.</h1>
          <p className="text-muted-foreground mt-2">
            {visitDoctor(data, visit)} · {visitDate(visit.date)} · {visit.visitType}
          </p>
        </div>
        {uncovered.length > 0 && (
          <span className="status-pill">{uncovered.length} to follow up</span>
        )}
      </div>
      <div className="no-print flex flex-wrap gap-3 mb-7">
        <Button onClick={() => window.print()}>
          <Printer />
          Print
        </Button>
        <PlainShareButton
          title="Visit summary"
          label="Share with family"
          getText={() => visitSummaryText(data, visit, window.location.origin)}
        />
      </div>

      <div className="patient-paper summary-paper">
        <header className="paper-header border-b border-border pb-4">
          <p className="eyebrow mb-1">PatientBrief</p>
          <h2 className="font-display text-3xl">Visit summary</h2>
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

        {uncovered.length > 0 && (
          <section className="follow-up-box paper-section" aria-labelledby="follow-up-title">
            <h2 id="follow-up-title">Follow up on these</h2>
            <ul>
              {uncovered.map((question) => (
                <li key={question.id}>{question.text}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="paper-section" aria-labelledby="answers-title">
          <h2 id="answers-title">Questions & answers</h2>
          <div className="summary-list">
            {visit.questions.map((question, index) => (
              <article
                className="summary-answer"
                key={question.id}
                data-uncovered={question.notCovered}
              >
                <p className="font-medium">
                  {index + 1}. {question.text}
                </p>
                {question.notCovered && <p className="uncovered-label">Doctor didn't cover this</p>}
                <p className="answer-text">{question.answer?.trim() || "No note recorded"}</p>
              </article>
            ))}
          </div>
        </section>
        <p className="paper-footer text-sm text-muted-foreground mt-6">{disclaimer}</p>
      </div>
      <VisitFeedback key={visit.id} visitType={visit.visitType} />
    </main>
  );
}
