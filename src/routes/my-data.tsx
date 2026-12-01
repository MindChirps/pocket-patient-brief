import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  ExternalLink,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usePatient } from "@/components/patientbrief/provider";
import { useDownloadBackup } from "@/components/patientbrief/backup";
import { disclaimer, formatDate } from "@/lib/brief";
import { emptyData } from "@/lib/models";
import { parseBackup, type BackupCounts } from "@/lib/backup";
import type { PatientData } from "@/lib/models";

// Placeholder until the open-source repository is published.
const QUESTION_LIBRARY_URL = "https://github.com/patientbrief/patientbrief";

export const Route = createFileRoute("/my-data")({
  head: () => ({
    meta: [
      { title: "My Data — PatientBrief" },
      {
        name: "description",
        content:
          "Back up, restore or delete your PatientBrief records. Everything stays on this device.",
      },
      { property: "og:title", content: "My Data — PatientBrief" },
      {
        property: "og:description",
        content: "Back up, restore or delete your PatientBrief records.",
      },
    ],
  }),
  component: MyDataPage,
});

const countLabels: [keyof BackupCounts, string][] = [
  ["conditions", "Conditions"],
  ["medicines", "Medicines"],
  ["allergies", "Allergies"],
  ["procedures", "Surgeries / procedures"],
  ["careTeam", "Care team"],
];

function MyDataPage() {
  const { data, replace } = usePatient();
  const downloadBackup = useDownloadBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{
    data: PatientData;
    counts: BackupCounts;
    name: string;
  } | null>(null);
  const [importError, setImportError] = useState("");
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);

  async function onFile(file: File | undefined) {
    setImportError("");
    if (!file) return;
    const result = parseBackup(await file.text());
    if (fileInput.current) fileInput.current.value = "";
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    setPending({
      data: result.data,
      counts: result.counts,
      name: result.data.profile.preferredName,
    });
  }

  function confirmImport() {
    if (!pending) return;
    const ok = replace(pending.data);
    setPending(null);
    if (ok) toast.success("Backup restored.");
    else toast.error("The backup could not be saved on this device.");
  }

  function deleteAll() {
    replace(emptyData());
    setDeleteStep(0);
    toast.success("All your data was deleted from this device.");
  }

  return (
    <main className="page-width pt-7 pb-14">
      <div className="flex justify-between gap-4 items-center mb-7">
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
      <p className="eyebrow mb-2">Settings</p>
      <h2 className="display-title">My Data</h2>
      <p className="text-muted-foreground mt-2 mb-8 max-w-2xl">
        Your records are saved only in this browser on this device. Keep a backup file somewhere
        safe, like your email or Google Drive, in case the phone is lost or changed.
      </p>

      <div className="grid gap-6">
        <section className="settings-card" aria-labelledby="backup-title">
          <h3 id="backup-title" className="section-title">
            Download backup
          </h3>
          <p className="text-muted-foreground mt-2 mb-4">
            {data.meta.lastBackupAt
              ? `Last backup: ${formatDate(new Date(data.meta.lastBackupAt))}`
              : "No backup yet."}
          </p>
          <Button onClick={downloadBackup}>
            <Download />
            Download backup
          </Button>
        </section>

        <section className="settings-card" aria-labelledby="import-title">
          <h3 id="import-title" className="section-title">
            Import backup
          </h3>
          <p className="text-muted-foreground mt-2 mb-4">
            Restore from a PatientBrief backup file. You'll see what's inside before anything
            changes.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Choose backup file"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <Upload />
            Choose backup file
          </Button>
          {importError && (
            <p role="alert" className="mt-4 flex gap-2 text-destructive">
              <AlertTriangle className="size-5 shrink-0 mt-1" />
              {importError}
            </p>
          )}
        </section>

        <section className="settings-card" aria-labelledby="delete-title">
          <h3 id="delete-title" className="section-title">
            Delete all my data
          </h3>
          <p className="text-muted-foreground mt-2 mb-4">
            Removes every record from this device. This cannot be undone. Download a backup first if
            you may need it.
          </p>
          <Button variant="destructive" onClick={() => setDeleteStep(1)}>
            <Trash2 />
            Delete all my data
          </Button>
        </section>

        <section className="settings-card" aria-labelledby="about-title">
          <h3 id="about-title" className="section-title">
            About & disclaimer
          </h3>
          <p className="mt-2">
            PatientBrief is a free, open tool that helps patients and family caregivers prepare for
            doctor visits. There is no login, no tracking, and your health information never leaves
            this device unless you choose to share it.
          </p>
          <p className="mt-3 font-medium">{disclaimer}</p>
          <p className="mt-3 text-muted-foreground">
            PatientBrief does not diagnose, suggest doses or check medicine interactions. Always
            follow your doctor's and pharmacist's advice.
          </p>
          <Button asChild variant="link" className="px-0 mt-2">
            <a href={QUESTION_LIBRARY_URL} target="_blank" rel="noreferrer">
              Help improve the question library
              <ExternalLink />
            </a>
          </Button>
        </section>
      </div>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace your data with this backup?</AlertDialogTitle>
            <AlertDialogDescription>
              Backup for {pending?.name || "unnamed patient"}. Everything currently on this device
              will be replaced.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="grid grid-cols-2 gap-2" aria-label="Backup contents">
            {pending &&
              countLabels.map(([key, label]) => (
                <li key={key} className="flex justify-between border-b border-border py-1">
                  <span>{label}</span>
                  <strong>{pending.counts[key]}</strong>
                </li>
              ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmImport}>Replace my data</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteStep > 0} onOpenChange={(o) => !o && setDeleteStep(0)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteStep === 1 ? "Delete all your data?" : "Are you absolutely sure?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteStep === 1
                ? "Your brief, medicines, conditions and care team will be removed from this device."
                : "This is permanent. Without a backup file, the data cannot be recovered."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my data</AlertDialogCancel>
            {deleteStep === 1 ? (
              <Button variant="destructive" onClick={() => setDeleteStep(2)}>
                Yes, continue
              </Button>
            ) : (
              <Button variant="destructive" onClick={deleteAll}>
                Delete everything
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
