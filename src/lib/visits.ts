import { disclaimer, formatDate } from "@/lib/brief";
import type { PatientData, Visit } from "@/lib/models";

export function todayInputValue(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function visitDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return formatDate(new Date(year, month - 1, day));
}

export function visitDoctor(data: PatientData, visit: Visit): string {
  const member = data.careTeam.find((doctor) => doctor.id === visit.doctorId);
  if (member) return `${member.name}${member.specialty ? ` · ${member.specialty}` : ""}`;
  return visit.doctorName || "Doctor or specialty not recorded";
}

export function questionListText(data: PatientData, visit: Visit, appUrl: string): string {
  const lines = [
    ...(visit.redFlagNote ? [visit.redFlagNote, ""] : []),
    "QUESTIONS FOR MY VISIT",
    `Doctor / specialty: ${visitDoctor(data, visit)}`,
    `Date: ${visitDate(visit.date)}`,
    `Visit: ${visit.visitType}`,
    `Condition: ${visit.condition || "Not recorded"}`,
    "",
  ];
  if (visit.bringList?.length) {
    lines.push("THINGS TO BRING");
    for (const item of visit.bringList) lines.push(`- ${item}`);
    lines.push("");
  }
  for (const question of visit.questions) {
    lines.push(`${question.starred ? "★ " : ""}${question.text}`, `Theme: ${question.theme}`, "");
  }
  lines.push(disclaimer, `Made with PatientBrief — ${appUrl}`);
  return lines.join("\n");
}

export function visitSummaryText(data: PatientData, visit: Visit, appUrl: string): string {
  const lines = [
    ...(visit.redFlagNote ? [visit.redFlagNote, ""] : []),
    "VISIT SUMMARY",
    `Doctor / specialty: ${visitDoctor(data, visit)}`,
    `Date: ${visitDate(visit.date)}`,
    `Visit: ${visit.visitType}`,
    `Condition: ${visit.condition || "Not recorded"}`,
    "",
  ];
  if (visit.bringList?.length) {
    lines.push("THINGS TO BRING");
    for (const item of visit.bringList) lines.push(`- ${item}`);
    lines.push("");
  }
  const uncovered = visit.questions.filter((question) => question.notCovered);
  if (uncovered.length) {
    lines.push("FOLLOW UP ON THESE");
    for (const question of uncovered) lines.push(`- ${question.text}`);
    lines.push("");
  }
  lines.push("QUESTIONS & ANSWERS");
  for (const question of visit.questions) {
    lines.push(question.text);
    lines.push(`Answer / note: ${question.answer?.trim() || "No note recorded"}`);
    if (question.notCovered) lines.push("Doctor didn't cover this.");
    lines.push("");
  }
  lines.push(disclaimer, `Made with PatientBrief — ${appUrl}`);
  return lines.join("\n");
}
