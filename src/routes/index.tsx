import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  FileText,
  CalendarDays,
  ShieldCheck,
  Download,
  HeartHandshake,
  Smartphone,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/components/patientbrief/provider";
import { useDownloadBackup } from "@/components/patientbrief/backup";
import { DocumentArt } from "@/components/patientbrief/brand";
import { completion, needsBackup } from "@/lib/models";
import { visitDate, visitDoctor } from "@/lib/visits";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PatientBrief — Your care, together" },
      {
        name: "description",
        content:
          "Organize your patient brief and prepare for specialist appointments. Health records stay on this device.",
      },
      { property: "og:title", content: "PatientBrief — Your care, together" },
      {
        property: "og:description",
        content:
          "A free, private space for patients and family caregivers to prepare a clearer care conversation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
function HomePage() {
  const { data, update } = usePatient();
  const downloadBackup = useDownloadBackup();
  // Children render only after the provider is ready (client-side), so Date.now() is safe here.
  const backup = needsBackup(data, Date.now());
  const percent = completion(data);
  const [iosTip, setIosTip] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const safari =
      /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && navigator.standalone === true);
    if (data.meta.disclaimerAcceptedAt && ios && safari && !standalone && !data.meta.iosTipShown) {
      setIosTip(true);
      update((d) => ({ ...d, meta: { ...d.meta, iosTipShown: true } }));
    }
    const capture = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    const installed = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, [data.meta.disclaimerAcceptedAt, data.meta.lastBackupAt]);
  return (
    <main className="page-width pt-12 pb-3">
      <div className="flex items-start justify-between gap-5 mb-9">
        <div>
          <p className="eyebrow mb-3">A little preparation. A little peace of mind.</p>
          <h1 className="display-title">Your care, together.</h1>
          <p className="text-muted-foreground mt-4 max-w-2xl">
            Keep the important details in one place, so you can focus on the conversation that
            matters.
          </p>
        </div>
        <span className="status-pill mt-2 hidden md:inline-flex">
          <span className="size-2 rounded-full bg-primary" />
          Your private space
        </span>
      </div>
      <div className="home-actions">
        <section className="action-card action-card-primary">
          <DocumentArt />
          <div className="card-icon mb-5">
            <FileText className="size-7" />
          </div>
          <h2 className="section-title mb-2">My Patient Brief</h2>
          <p className="text-muted-foreground text-base max-w-80 mb-5">
            The essentials of {data.profile.isCaregiver ? "their" : "your"} health, ready for the
            doctor.
          </p>
          <div className="w-full mb-5">
            <div className="flex justify-between text-sm mb-2">
              <span>{percent ? `${percent}% complete` : "A fresh start"}</span>
              <span className="text-muted-foreground">
                {percent === 100 ? "Ready to review" : `${percent}% complete`}
              </span>
            </div>
            <div className="progress-track">
              <progress value={percent} max={100} aria-label="Patient brief completeness" />
            </div>
          </div>
          <Button asChild className="mt-auto">
            <Link to={percent ? "/brief" : "/intake"}>
              {percent ? "Open my brief" : "Create my brief"}
              <ArrowRight />
            </Link>
          </Button>
        </section>
        <section className="action-card">
          <div className="card-icon mb-5">
            <CalendarDays className="size-7" />
          </div>
          <h2 className="section-title mb-2">Prepare for a visit</h2>
          <p className="text-muted-foreground text-base max-w-80 mb-7">
            A few thoughtful questions, so nothing important goes unasked.
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground mb-5">
            <HeartHandshake className="size-4" />
            One appointment at a time.
          </p>
          <Button asChild variant="outline" className="mt-auto">
            <Link to="/prepare">
              Prepare for a visit
              <ArrowRight />
            </Link>
          </Button>
        </section>
      </div>
      <section className="mt-11">
        <div className="flex justify-between items-center gap-4 mb-4">
          <h2 className="section-title">Your visits</h2>
          {data.visits.length > 0 && (
            <Button asChild variant="link">
              <Link to="/prepare">Prepare another visit</Link>
            </Button>
          )}
        </div>
        {data.visits.length ? (
          <div>
            {data.visits.map((visit) => (
              <article className="visit-row" key={visit.id}>
                <div>
                  <h3 className="font-medium">{visitDoctor(data, visit)}</h3>
                  <p className="text-base text-muted-foreground mt-1">
                    {visitDate(visit.date)} · {visit.visitType} · {visit.questions.length} questions
                  </p>
                  {visit.condition && <p className="text-base mt-1">{visit.condition}</p>}
                </div>
                <Button asChild variant="outline" className="shrink-0">
                  <Link
                    to={visit.completed ? "/visit/$visitId/summary" : "/visit/$visitId"}
                    params={{ visitId: visit.id }}
                  >
                    {visit.completed ? "Open visit summary" : "Open question list"}
                    <ArrowRight />
                  </Link>
                </Button>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-visits">
            <CalendarDays className="size-11 text-muted-foreground shrink-0" />
            <div>
              <h3 className="font-medium">No visits yet</h3>
              <p className="text-base text-muted-foreground mt-1">
                Prepare a question list and keep your appointment notes here.
              </p>
            </div>
          </div>
        )}
      </section>
      {backup && (
        <aside className="backup-banner mt-7">
          <ShieldCheck className="size-6 text-warning shrink-0" />
          <div className="flex-1">
            <p className="text-base font-medium">
              Your data lives only on this phone — download a backup
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Save a backup file to email or Google Drive so you never lose it.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={downloadBackup}>
            <Download />
            Download backup
          </Button>
        </aside>
      )}
      {iosTip && (
        <aside className="backup-banner mt-5">
          <Smartphone className="size-6 shrink-0" />
          <p className="flex-1 text-base">
            On iPhone, tap Share → Add to Home Screen so your data isn't cleared automatically.
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dismiss iPhone tip"
            onClick={() => setIosTip(false)}
          >
            <Check />
          </Button>
        </aside>
      )}
      {install && (
        <div className="flex justify-between items-center gap-4 mt-6 border-t border-border pt-5">
          <p className="text-base">Keep PatientBrief close, on your home screen.</p>
          <Button
            variant="outline"
            onClick={async () => {
              await install.prompt();
              await install.userChoice;
              setInstall(null);
            }}
          >
            <Smartphone />
            Add to Home Screen
          </Button>
        </div>
      )}
    </main>
  );
}
