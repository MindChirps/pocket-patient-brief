import { toast } from "sonner";
import { usePatient } from "./provider";
import { backupFileName, backupJson } from "@/lib/backup";
import { downloadFile } from "@/lib/brief-pdf";

/** Downloads a JSON backup to the device and records lastBackupAt. */
export function useDownloadBackup() {
  const { update } = usePatient();
  return () => {
    const now = new Date();
    let json = "";
    update((d) => {
      const next = { ...d, meta: { ...d.meta, lastBackupAt: now.toISOString() } };
      json = backupJson(next);
      return next;
    });
    downloadFile(new File([json], backupFileName(now), { type: "application/json" }));
    toast.success("Backup downloaded. Keep the file somewhere safe.");
  };
}
