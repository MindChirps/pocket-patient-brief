import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { sendFeedback } from "@/lib/coach.functions";
import { feedbackSchema } from "@/lib/ai-coach";

export function VisitFeedback({ visitType }: { visitType: string }) {
  const submit = useServerFn(sendFeedback);
  const [used, setUsed] = useState<boolean | null>(null);
  const [helped, setHelped] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function send() {
    if (used === null || helped === null) return;
    setState("sending");
    try {
      const payload = feedbackSchema.parse({
        used_in_visit: used,
        covered_something_new: helped,
        visit_type: visitType,
        comment,
        app_version: "1.0.0",
      });
      const result = await submit({ data: payload });
      setState(result.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }
  return (
    <section className="no-print mt-8 border-t border-border pt-7" aria-labelledby="feedback-title">
      <h2 id="feedback-title" className="section-title">
        How was your visit?
      </h2>
      {state === "sent" ? (
        <p role="status" className="mt-4 text-primary">
          Thank you. Your anonymous feedback has been sent.
        </p>
      ) : (
        <>
          {[
            ["Did you use PatientBrief in the visit?", used, setUsed],
            ["Did it help cover something you otherwise wouldn't have?", helped, setHelped],
          ].map(([label, value, setter]) => (
            <fieldset key={String(label)} className="mt-5">
              <legend className="font-medium">{String(label)}</legend>
              <div className="flex gap-3 mt-2">
                {[true, false].map((choice) => (
                  <Button
                    key={String(choice)}
                    variant={value === choice ? "default" : "outline"}
                    aria-pressed={value === choice}
                    disabled={state === "sending"}
                    onClick={() => (setter as (value: boolean) => void)(choice)}
                  >
                    {choice ? "Yes" : "No"}
                  </Button>
                ))}
              </div>
            </fieldset>
          ))}
          <label className="block font-medium mt-5" htmlFor="feedback-comment">
            Comment (optional)
          </label>
          <p id="feedback-privacy" className="text-sm text-muted-foreground">
            Please don't include personal health details.
          </p>
          <textarea
            id="feedback-comment"
            aria-describedby="feedback-privacy"
            maxLength={500}
            value={comment}
            disabled={state === "sending"}
            onChange={(e) => setComment(e.target.value)}
            className="mt-2"
          />
          <p className="text-sm text-muted-foreground">
            {comment.length}/500 · Only these feedback answers, visit type and app version are sent.
          </p>
          {state === "error" && (
            <p role="alert" className="mt-3">
              Feedback couldn't be sent. Please try again when you're online.
            </p>
          )}
          <Button
            className="mt-4"
            disabled={used === null || helped === null || state === "sending"}
            onClick={() => void send()}
          >
            {state === "sending" ? "Sending…" : "Send anonymous feedback"}
          </Button>
        </>
      )}
    </section>
  );
}
