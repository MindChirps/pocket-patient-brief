import { useState } from "react";
import { Download, Loader2, MessageSquareText, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { canShareFile, downloadFile, makeBriefPdf } from "@/lib/brief-pdf";

/** Print + share-as-PDF-file, with "Download PDF" / "Share as text" fallback. Nothing leaves the device except via the user's share. */
export function ShareActions({
  getText,
  fileName,
  title,
}: {
  getText: () => string;
  fileName: () => string;
  title: string;
}) {
  const [busy, setBusy] = useState(false);
  const [fallbackPdf, setFallbackPdf] = useState<File | null>(null);
  const [copyText, setCopyText] = useState("");

  async function shareText() {
    const text = getText();
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied. You can paste it into WhatsApp or any app.");
    } catch {
      setCopyText(text);
      toast("Copy the text below to share.");
    }
  }
  async function share() {
    const paper = document.querySelector<HTMLElement>(".patient-paper");
    if (!paper || busy) return;
    setBusy(true);
    try {
      const file = await makeBriefPdf(paper, fileName());
      if (canShareFile(file)) {
        try {
          await navigator.share({ files: [file], title });
        } catch (error) {
          if (!(error instanceof Error && error.name === "AbortError")) setFallbackPdf(file);
        }
      } else {
        setFallbackPdf(file);
      }
    } catch (error) {
      console.error("PDF generation failed", error);
      toast.error("Could not make the PDF. You can share as text instead.");
      await shareText();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="no-print flex flex-wrap gap-3 mb-7">
        <Button onClick={() => window.print()}>
          <Printer />
          Print / Save as PDF
        </Button>
        <Button variant="outline" onClick={() => void share()} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Share2 />}
          {busy ? "Preparing PDF…" : "Share on WhatsApp or any app"}
        </Button>
      </div>
      {fallbackPdf && (
        <div
          role="region"
          aria-label="Other ways to share"
          className="no-print mb-7 rounded-lg border border-border bg-card p-5"
        >
          <p className="mb-4">This device can't share the PDF directly. Choose another way:</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => downloadFile(fallbackPdf)}>
              <Download />
              Download PDF
            </Button>
            <Button variant="outline" onClick={() => void shareText()}>
              <MessageSquareText />
              Share as text
            </Button>
            <Button variant="ghost" onClick={() => setFallbackPdf(null)}>
              Close
            </Button>
          </div>
        </div>
      )}
      {copyText && (
        <div className="no-print mb-7">
          <label htmlFor="manual-copy" className="font-medium">
            Text to copy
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
    </>
  );
}
