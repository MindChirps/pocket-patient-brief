import type { ReactNode } from "react";
import type { VisitQuestion } from "@/lib/models";
import { questionAudience, questionTiers } from "@/lib/questions";

export function QuestionTiers({
  questions,
  renderQuestion,
}: {
  questions: VisitQuestion[];
  renderQuestion: (question: VisitQuestion, group: VisitQuestion[]) => ReactNode;
}) {
  const tiers = questionTiers(questions);
  const audiences = ["doctor", "nurse", "billing", "pharmacist"] as const;
  const groups = (items: VisitQuestion[]) =>
    audiences.map((audience) => {
      const group = items.filter(
        (question) => (question.audience ?? questionAudience(question.theme)) === audience,
      );
      return group.length ? (
        <div key={audience} className="mt-4" role="group" aria-label={`For ${audience}`}>
          <h3 className="font-medium mb-2">For {audience}</h3>
          <div className="question-list">
            {group.map((question) => renderQuestion(question, group))}
          </div>
        </div>
      ) : null;
    });
  return (
    <>
      <section className="paper-section" aria-label="Top 3 — ask these first">
        <h2>Top 3 — ask these first</h2>
        {groups(tiers.top)}
      </section>
      <section className="paper-section" aria-label="If there's time">
        <h2>If there's time</h2>
        {groups(tiers.ifTime)}
      </section>
      {tiers.more.length > 0 && (
        <details className="paper-section more-ideas">
          <summary className="font-medium cursor-pointer">More ideas</summary>
          <div>{groups(tiers.more)}</div>
        </details>
      )}
    </>
  );
}
