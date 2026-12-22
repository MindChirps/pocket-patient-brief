import { disclaimer, formatDate } from "@/lib/brief";
import type { PatientData, Visit } from "@/lib/models";
import { questionAudience, questionTiers } from "@/lib/questions";

function tierText(visit: Visit, withAnswers: boolean): string[] {
  const tiers = questionTiers(visit.questions);
  const lines: string[] = [];
  for (const [title, questions] of [
    ["TOP 3 — ASK THESE FIRST", tiers.top],
    ["IF THERE'S TIME", tiers.ifTime],
    ["MORE IDEAS", tiers.more],
  ] as const) {
    if (!questions.length) continue;
    lines.push(title);
    for (const audience of ["doctor", "nurse", "billing", "pharmacist"] as const) {
      const group = questions.filter(
        (question) => (question.audience ?? questionAudience(question.theme)) === audience,
      );
      if (!group.length) continue;
      lines.push(`For ${audience}`);
      for (const question of group) {
        lines.push(`${question.starred ? "★ " : ""}${question.text}`);
        if (withAnswers)
          lines.push(`Answer / note: ${question.answer?.trim() || "No note recorded"}`);
        if (withAnswers && question.notCovered) lines.push("Doctor didn't cover this.");
        lines.push("");
      }
    }
  }
  return lines;
}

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
  if (visit.visitPurpose?.trim()) lines.push(`Visit purpose: ${visit.visitPurpose}`, "");
  if (visit.situation?.trim()) lines.push(`Where things stand: ${visit.situation}`, "");
  lines.push(...tierText(visit, false));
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
  if (visit.visitPurpose?.trim()) lines.push(`Visit purpose: ${visit.visitPurpose}`, "");
  if (visit.situation?.trim()) lines.push(`Where things stand: ${visit.situation}`, "");
  lines.push("QUESTIONS & ANSWERS", ...tierText(visit, true));
  lines.push(disclaimer, `Made with PatientBrief — ${appUrl}`);
  return lines.join("\n");
}
