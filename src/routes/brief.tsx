import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Printer, Share2, ShieldCheck, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BriefDocument } from "@/components/patientbrief/brief-document";
import { usePatient } from "@/components/patientbrief/provider";
import { briefText, formatDate } from "@/lib/brief";
import { completion } from "@/lib/models";
export const Route = createFileRoute("/brief")({
  head: () => ({
    meta: [
      { title: "My Patient Brief — PatientBrief" },
      {
        name: "description",
        content:
          "Review, print and share your private English patient summary with your doctor and family.",
      },
      { property: "og:title", content: "My Patient Brief — PatientBrief" },
      {
        property: "og:description",
        content:
          "A clear summary of conditions, medicines, allergies and care contacts for your next appointment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BriefPage,
});
function BriefPage() {
  const { data } = usePatient();
  const [date, setDate] = useState("");
  const [appUrl, setAppUrl] = useState("");
  const [copyText, setCopyText] = useState("");
  const percent = completion(data);
  useEffect(() => {
    setDate(formatDate(new Date()));
    setAppUrl(window.location.origin);
  }, []);
  async function share() {
    const text = briefText(data, formatDate(new Date()), window.location.origin);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Patient Brief", text });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Brief copied. You can paste it into WhatsApp or any app.");
    } catch {
      setCopyText(text);
      toast("Copy the text below to share your brief.");
    }
  }
  return (
    <main className="page-width brief-page pt-7 pb-3">
      <div className="no-print flex justify-between gap-4 items-center mb-7">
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
      <div className="no-print flex flex-wrap items-start justify-between gap-5 mb-7">
        <div>
          <p className="eyebrow mb-2">Ready for the conversation</p>
          <h2 className="display-title">My Patient Brief</h2>
          <p className="text-muted-foreground mt-2">
            {percent
              ? "Check the details before sharing with your doctor."
              : "Start with what you know. Add the rest when you're ready."}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/intake">
            <Pencil />
            {percent ? "Edit my brief" : "Create my brief"}
          </Link>
        </Button>
      </div>
      {percent > 0 ? (
        <>
          <div className="no-print flex flex-wrap gap-3 mb-7">
            <Button onClick={() => window.print()}>
              <Printer />
              Print / Save as PDF
            </Button>
            <Button variant="outline" onClick={() => void share()}>
              <Share2 />
              Share on WhatsApp or any app
            </Button>
          </div>
          <BriefDocument date={date} appUrl={appUrl} />
          <p className="no-print text-sm text-muted-foreground mt-5 text-center">
            Print or save a copy before your appointment. Longer records may need more than one
            page.
          </p>
        </>
      ) : (
        <section className="py-14 border-y border-border text-center">
          <FileText className="size-14 mx-auto text-primary mb-5" />
          <h3 className="section-title">The important details, in one place.</h3>
          <p className="text-muted-foreground max-w-lg mx-auto mt-3 mb-6">
            Conditions, medicines, allergies and care contacts — a summary you can bring along.
          </p>
          <Button asChild>
            <Link to="/intake">Create my brief</Link>
          </Button>
        </section>
      )}
      {copyText && (
        <div className="no-print mt-6">
          <label htmlFor="manual-copy" className="font-medium">
            Your brief to copy
          </label>
          <textarea
            id="manual-copy"
            readOnly
            value={copyText}
            className="mt-2 min-h-60"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button variant="ghost" onClick={() => setCopyText("")}>
            Close
          </Button>
        </div>
      )}
    </main>
  );
}
