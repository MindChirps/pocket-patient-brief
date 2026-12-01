import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { emptyData, type PatientData } from "@/lib/models";
import { getData, replaceData, setData, storageReadFailed } from "@/lib/storage";
import { registerOffline } from "@/lib/pwa";

type PatientContext = {
  data: PatientData;
  ready: boolean;
  saved: boolean;
  update: (change: (current: PatientData) => PatientData) => boolean;
  replace: (next: PatientData) => boolean;
};
const Context = createContext<PatientContext | null>(null);
export function PatientProvider({ children }: { children: ReactNode }) {
  const [data, setState] = useState(emptyData);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(true);
  const current = useRef(data);
  useEffect(() => {
    const stored = getData();
    current.current = stored;
    setState(stored);
    setSaved(!storageReadFailed());
    setReady(true);
    void registerOffline().catch(() => {});
  }, []);
  function update(change: (current: PatientData) => PatientData) {
    const next = change(current.current);
    current.current = next;
    setState(next);
    const success = setData(next);
    setSaved(success);
    return success;
  }
  function replace(next: PatientData) {
    current.current = next;
    setState(next);
    const success = replaceData(next);
    setSaved(success);
    return success;
  }
  return (
    <Context.Provider value={{ data, ready, saved, update, replace }}>{children}</Context.Provider>
  );
}
export function usePatient() {
  const context = useContext(Context);
  if (!context) throw new Error("PatientProvider is required");
  return context;
}
