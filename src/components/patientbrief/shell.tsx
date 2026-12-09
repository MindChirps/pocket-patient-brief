import { Link, useLocation } from "@tanstack/react-router";
import { Home, FileText, Database, ShieldCheck, AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { BrandMark } from "./brand";
import { Welcome } from "./welcome";
import { usePatient } from "./provider";
export function AppShell({ children }: { children: ReactNode }) {
  const { ready, saved } = usePatient();
  const pathname = useLocation({ select: (l) => l.pathname });
  return (
    <>
      <header className="app-header no-print">
        <div className="page-width flex min-h-24 items-center justify-between gap-6">
          <Link to="/" className="brand" aria-label="PatientBrief home">
            <BrandMark />
            PatientBrief
          </Link>
          <nav className="app-nav flex items-center gap-2" aria-label="Main navigation">
            <Button asChild variant="ghost" className="nav-link" data-active={pathname === "/"}>
              <Link to="/">
                <Home className="size-4" />
                Home
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="nav-link"
              data-active={
                pathname === "/brief" || pathname === "/intake" || pathname === "/medicines"
              }
            >
              <Link to="/brief">
                <FileText className="size-4" />
                My Patient Brief
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="nav-link"
              data-active={pathname === "/my-data"}
            >
              <Link to="/my-data">
                <Database className="size-4" />
                My Data
              </Link>
            </Button>
          </nav>
          <span className="desktop-privacy flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="size-4 text-primary" />
            Records on your device
          </span>
        </div>
      </header>
      {!saved && (
        <div role="alert" className="page-width backup-banner mt-5 text-warning">
          <AlertTriangle className="size-6 shrink-0" />
          <span>
            Your changes could not be saved. Browser storage may be full, blocked, or from a newer
            version. Keep this page open and print or share your brief to keep a copy.
          </span>
        </div>
      )}
      {ready ? (
        children
      ) : (
        <main className="page-width py-20" aria-busy="true">
          <p className="text-muted-foreground">Opening your PatientBrief…</p>
        </main>
      )}
      <footer className="app-footer no-print">
        <div className="page-width flex justify-between gap-6">
          <p>Patient/family-provided information. Please verify. Not medical advice.</p>
          <span className="flex items-center gap-2 shrink-0">
            <ShieldCheck className="size-4" />
            Private by design. Free for everyone.
          </span>
        </div>
      </footer>
      <Welcome />
      <Toaster position="bottom-center" />
    </>
  );
}
