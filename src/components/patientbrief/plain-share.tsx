import { useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sharePlainText } from "@/lib/plain-share";

export function PlainShareButton({
  title,
  getText,
  label,
}: {
  title: string;
  getText: () => string;
  label: string;
}) {
  const [copyText, setCopyText] = useState("");

  async function share() {
    const text = getText();
    const result = await sharePlainText(title, text);
    if (result === "copied") toast.success("Copied. You can paste it into WhatsApp or any app.");
    if (result === "unavailable") {
      setCopyText(text);
      toast("Copy the text below to share.");
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => void share()}>
        <Share2 />
        {label}
      </Button>
      {copyText && (
        <div className="no-print w-full mt-3">
          <label htmlFor="visit-manual-copy" className="font-medium">
            Text to copy
          </label>
          <textarea
            id="visit-manual-copy"
            readOnly
            value={copyText}
            className="mt-2 min-h-60"
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button variant="ghost" onClick={() => setCopyText("")}>
            Close
          </Button>
        </div>
      )}
    </>
  );
}
