import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, ShieldCheck, HeartHandshake, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./brand";
import { usePatient } from "./provider";
export function Welcome() {
  const { data, ready, update } = usePatient();
  const [accepted, setAccepted] = useState(false);
  if (!ready || data.meta.disclaimerAcceptedAt) return null;
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="welcome-backdrop" />
        <Dialog.Content
          className="welcome-dialog fixed left-1/2 top-1/2 z-50 max-h-[94dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <div className="brand mb-7">
            <BrandMark />
            PatientBrief
          </div>
          <Dialog.Title className="display-title mb-4">
            Care starts with
            <br />a clear conversation.
          </Dialog.Title>
          <Dialog.Description className="text-muted-foreground mb-5">
            Prepare a patient summary for your next specialist appointment — for yourself or someone
            you care for.
          </Dialog.Description>
          <div className="border-y border-border py-3 mb-5">
            <div className="welcome-feature">
              <ShieldCheck />
              <span>Your records stay on this phone</span>
            </div>
            <div className="welcome-feature">
              <HeartHandshake />
              <span>Free and open</span>
            </div>
            <div className="welcome-feature">
              <Stethoscope />
              <span>Not medical advice</span>
            </div>
          </div>
          <p className="text-base text-muted-foreground mb-4">
            PatientBrief organizes what you share. It does not diagnose, suggest treatments or
            doses, or check whether medicines are safe together. Please verify your summary with
            your doctor.
          </p>
          <label className="flex min-h-12 items-start gap-3 cursor-pointer py-2 mb-4 text-base">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-1"
            />
            <span>I understand this is not medical advice.</span>
          </label>
          <Button
            className="w-full"
            size="lg"
            disabled={!accepted}
            onClick={() =>
              update((d) => ({
                ...d,
                meta: { ...d.meta, disclaimerAcceptedAt: new Date().toISOString() },
              }))
            }
          >
            Get started
            <ArrowRight />
          </Button>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            No account. Optional AI uses only details you approve.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
