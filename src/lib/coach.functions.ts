import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestIP, setResponseStatus } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import {
  aiInputSchema,
  coachValidationReason,
  feedbackSchema,
  parseCoachJson,
  scrubInput,
  scrubText,
  urgentNote,
  validateAiOutput,
} from "./ai-coach";
import { libraryQuestion } from "./questions";
import type { Database } from "@/integrations/supabase/types";

const SYSTEM_PROMPT = `You help patients and their families in India prepare questions for a
short doctor's visit (often 5–10 minutes). You never give medical
advice, diagnoses, treatment or dosing recommendations, or opinions on
whether medicines are safe together. You only write questions.

Rules:
1. The patient's main concern is the anchor. Every topQuestion must
   directly address it.
2. Make questions specific: include the key facts from the concern
   (readings, timing, what changed), so the doctor gets context in the
   question itself. Avoid open questions like "What should we do?".
3. Order topQuestions by urgency. If the concern may be outside the
   doctor's specialty, or redFlagNote is set, the first question asks
   who should manage it and how soon.
4. Voice: if speakerRelation is "self", use "I/my". Otherwise use "my
   father's / my mother's / my husband's / my wife's / my family
   member's", consistently in every question.
5. topQuestions: exactly 3, audience "doctor".
   ifTime: 2 to 5 questions, covering what topQuestions didn't —
   include at least one for nurse, pharmacist or billing when relevant.
6. whyNow: one plain sentence that teaches the family something useful
   (a possible link, what the answer decides, what to watch). Never
   generic phrases like "is crucial" or "is important to understand".
   You may mention well-known possibilities as questions to ask (e.g.
   steroids given with chemo can raise blood sugar), never as
   conclusions.
7. bringList: up to 3 things to bring (e.g. "sugar readings with dates
   and times", "latest reports", "all medicine strips").
8. No two questions may ask the same thing. Do not mention surgery,
   stoma or treatments not present in the patient context.
9. If the concern suggests urgent symptoms or abnormal readings, set
   redFlagNote: plain words, which symptoms need urgent care, contact
   the treating team soon, emergency number 112.
10. Respectful, plain English, 8th-grade level, one idea per question.
Output ONLY valid JSON matching the schema.`;

// Strict provider schema: every property is required; nullable fields represent absence.
const questionProperties = {
  text: { type: "string" },
  audience: { type: "string", enum: ["doctor", "nurse", "billing", "pharmacist"] },
  whyNow: { type: "string" },
};
const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    topQuestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { ...questionProperties, audience: { type: "string", enum: ["doctor"] } },
        required: ["text", "audience", "whyNow"],
      },
    },
    ifTime: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { ...questionProperties, libraryId: { type: ["string", "null"] } },
        required: ["text", "audience", "whyNow", "libraryId"],
      },
    },
    bringList: { type: ["array", "null"], items: { type: "string" } },
    redFlagNote: { type: ["string", "null"] },
  },
  required: ["topQuestions", "ifTime", "bringList", "redFlagNote"],
};

export const generateQuestions = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) => aiInputSchema.parse(value))
  .handler(async ({ data }) => {
    const input = scrubInput(data);
    // Replace all submitted library text with authoritative public text.
    input.libraryQuestions = input.libraryQuestions.map(({ id }) => {
      const question = libraryQuestion(id);
      if (!question) throw new Error("Unknown library question");
      return { id, text: question.text };
    });
    if (new Set(input.libraryQuestions.map((q) => q.id)).size !== input.libraryQuestions.length)
      throw new Error("Duplicate library question");
    const key = process.env["LLM_API_KEY"];
    const rateSecret = process.env["AI_RATE_LIMIT_SECRET"];
    if (!key || !rateSecret) {
      console.error("AI Coach request failed", { code: 503 });
      return { ok: false as const, status: 503, message: "Library questions are ready instead." };
    }
    const request = getRequest();
    // Cloudflare overwrites this header at the edge. Never trust X-Forwarded-For.
    const ip =
      request.headers.get("cf-connecting-ip") ??
      getRequestIP() ??
      // The sandbox has no connecting-IP header. Built previews and production still require one.
      (import.meta.env.DEV ? "local-development" : null);
    if (!ip) {
      console.error("AI Coach request failed", { code: "missing-client-ip" });
      return { ok: false as const, status: 503, message: "Library questions are ready instead." };
    }
    const day = new Date().toISOString().slice(0, 10);
    const signingKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(rateSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const dailySalt = await crypto.subtle.sign("HMAC", signingKey, new TextEncoder().encode(day));
    const salt = Array.from(new Uint8Array(dailySalt), (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}:${salt}`));
    const ipHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: accepted, error } = await supabaseAdmin.rpc("consume_ai_request", {
      p_ip_hash: ipHash,
      p_day: day,
    });
    if (error) {
      console.error("AI Coach request failed", { code: "rate-counter-unavailable" });
      return { ok: false as const, status: 503, message: "Library questions are ready instead." };
    }
    if (!accepted) {
      console.error("AI Coach request failed", { code: 429 });
      setResponseStatus(429);
      return {
        ok: false as const,
        status: 429,
        message:
          "Today's 20 AI suggestions have been used on this connection. Your library questions are ready; try AI tomorrow.",
      };
    }
    // Both attempts share the existing deadline; the correction cannot outlive browser fallback.
    const signal = AbortSignal.timeout(12_000);
    let reason = "output validation error";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: 0.2,
            max_tokens: 3000,
            response_format: {
              type: "json_schema",
              json_schema: { name: "visit_questions", strict: true, schema: RESPONSE_SCHEMA },
            },
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: JSON.stringify(input) },
              ...(attempt
                ? [
                    {
                      role: "user",
                      content: `Validation failed: ${reason}. Return corrected JSON only, matching the schema. Provide 3 doctor questions and 2–5 supplements. Do not include markdown.`,
                    },
                  ]
                : []),
            ],
          }),
          signal,
        });
        if (!response.ok) {
          console.error("AI Coach provider request failed", { code: response.status });
          return {
            ok: false as const,
            status: response.status,
            message: "Library questions are ready instead.",
          };
        }
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new Error("provider response error");
        }
        const choice = (
          body as {
            choices?: {
              finish_reason?: string;
              message?: { content?: unknown; refusal?: unknown };
            }[];
          }
        )?.choices?.[0];
        if (choice?.finish_reason === "length") throw new Error("response truncated");
        if (choice?.message?.refusal) throw new Error("provider refused");
        const content = choice?.message?.content;
        if (typeof content !== "string") throw new Error("missing response content");
        const output = validateAiOutput(parseCoachJson(content), input);
        output.redFlagNote =
          urgentNote({
            ...input,
            statusNote: `${input.statusNote ?? ""} ${input.visitPurpose ?? ""}`,
          }) ?? output.redFlagNote;
        return { ok: true as const, output };
      } catch (error: unknown) {
        reason = signal.aborted ? "provider timed out" : coachValidationReason(error);
        console.error("AI Coach response validation failed", {
          code: 502,
          reason,
          attempt: attempt + 1,
        });
        if (signal.aborted || reason === "provider refused") break;
      }
    }
    return {
      ok: false as const,
      status: 502,
      reason,
      message: "Library questions are ready instead.",
    };
  });

export const sendFeedback = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) => feedbackSchema.parse(value))
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return { ok: false };
    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
            headers.delete("Authorization");
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    // No patient/visit ID, dates, names or answers. No select after insert.
    const { error } = await client
      .from("feedback")
      .insert({ ...data, comment: scrubText(data.comment) });
    return { ok: !error };
  });
