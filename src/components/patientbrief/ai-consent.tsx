import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CONSENT_FIELDS,
  defaultConsent,
  makeAiInput,
  type CoachSetup,
  type Consent,
} from "@/lib/ai-coach";
import type { PatientData } from "@/lib/models";

export function AiConsent({
  data,
  setup,
  busy,
  onApprove,
  onSkip,
}: {
  data: PatientData;
  setup: CoachSetup;
  busy: boolean;
  onApprove: (consent: Consent) => void;
  onSkip: () => void;
}) {
  const [consent, setConsent] = useState(defaultConsent);
  const preview = makeAiInput(data, setup, consent);
  return (
    <section aria-labelledby="ai-consent-title" className="mt-6 border-t border-border pt-6">
      <h2 id="ai-consent-title" className="section-title flex gap-3 items-start">
        <ShieldCheck className="text-primary shrink-0 mt-1" />
        What we'll send to suggest questions
      </h2>
      <p className="text-muted-foreground mt-3">
        Optional: send only the items you choose to OpenAI to suggest questions. Your records and
        visit answers stay on this device. Please remove any names, places or other identifying
        details from your notes first.
      </p>
      <div className="mt-5 grid gap-2">
        {CONSENT_FIELDS.map(([key, label]) => (
          <label key={key} className="flex gap-3 items-start py-2 min-h-12">
            <input
              type="checkbox"
              checked={consent[key]}
              disabled={busy}
              onChange={(e) => setConsent((current) => ({ ...current, [key]: e.target.checked }))}
            />
            <span className="min-w-0">
              <span className="font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground break-words">
                {!consent[key]
                  ? "Not sent"
                  : key === "isCaregiver"
                    ? data.profile.isCaregiver
                      ? "Family member"
                      : "Self"
                    : key === "speakerRelation"
                      ? preview.speakerRelation
                        ? {
                            self: "Self",
                            father: "Father",
                            mother: "Mother",
                            spouse: "Spouse",
                            "other family": "Other family member",
                          }[preview.speakerRelation]
                        : "Not recorded"
                      : Array.isArray(preview[key])
                        ? preview[key]?.join(", ") || "None recorded"
                        : String(preview[key] || "Not recorded")}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-sm mt-4">
        Never sent: name, date of birth, phone, ABHA number, doctors or hospitals.
      </p>
      <p className="text-sm text-muted-foreground mt-2">
        The public library questions are also sent. These are questions for your doctor, not medical
        advice.
      </p>
      <div className="flex flex-wrap gap-3 mt-5">
        <Button disabled={busy} onClick={() => onApprove(consent)}>
          {busy ? "Preparing questions…" : "Send selected items to OpenAI"}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onSkip}>
          Skip AI — use library questions only
        </Button>
      </div>
    </section>
  );
}
