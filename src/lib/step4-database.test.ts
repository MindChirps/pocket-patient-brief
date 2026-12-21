import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function client(admin = false) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env[admin ? "SUPABASE_SERVICE_ROLE_KEY" : "SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Database test credentials unavailable");
  return createClient<Database>(url, key, {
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
}
// Live database checks run when the sandbox has its existing connection; CI without it skips these tests.
describe.skipIf(
  !process.env["SUPABASE_URL"] ||
    !process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    !process.env["SUPABASE_PUBLISHABLE_KEY"],
)("Step 4 database access rules", () => {
  it("allows exactly 20 calls and rejects the 21st atomically", async () => {
    const admin = client(true);
    const hash = `synthetic-test-${crypto.randomUUID()}`;
    const day = new Date().toISOString().slice(0, 10);
    const results = await Promise.all(
      Array.from({ length: 21 }, () =>
        admin.rpc("consume_ai_request", { p_ip_hash: hash, p_day: day }),
      ),
    );
    expect(results.every((result) => result.error === null)).toBe(true);
    expect(results.filter((result) => result.data === true)).toHaveLength(20);
    expect(results.filter((result) => result.data === false)).toHaveLength(1);
    const stored = await admin
      .from("ai_rate_limits")
      .select("count")
      .eq("ip_hash", hash)
      .eq("day", day)
      .single();
    expect(stored.data?.count).toBe(20);
  }, 30000);
  it("denies anonymous read, change and remove access to feedback", async () => {
    const anon = client();
    const id = crypto.randomUUID();
    const read = await anon.from("feedback").select("id").limit(1);
    const change = await anon.from("feedback").update({ comment: "No access" }).eq("id", id);
    const remove = await anon.from("feedback").delete().eq("id", id);
    expect(read.error !== null).toBe(true);
    expect(change.error !== null).toBe(true);
    expect(remove.error !== null).toBe(true);
  }, 15000);
  it("denies anonymous table and counter-function access", async () => {
    const anon = client();
    const read = await anon.from("ai_rate_limits").select("count").limit(1);
    const consume = await anon.rpc("consume_ai_request", {
      p_ip_hash: "synthetic-anon-denied",
      p_day: new Date().toISOString().slice(0, 10),
    });
    expect(read.error !== null).toBe(true);
    expect(consume.error !== null).toBe(true);
  }, 15000);
  it("rejects feedback with over 500 comment characters at the database boundary", async () => {
    const result = await client()
      .from("feedback")
      .insert({
        used_in_visit: false,
        covered_something_new: false,
        comment: "x".repeat(501),
        visit_type: "Second opinion",
        app_version: "1.0.0",
      });
    expect(result.error !== null).toBe(true);
  }, 15000);
  it("rejects anonymous feedback outside the approved submission shape", async () => {
    const anon = client();
    const valid = {
      used_in_visit: true,
      covered_something_new: false,
      visit_type: "Second opinion",
      comment: "Synthetic policy verification",
      app_version: "1.0.0",
    };
    const results = await Promise.all([
      anon.from("feedback").insert({ ...valid, used_in_visit: null }),
      anon.from("feedback").insert({ ...valid, visit_type: "Unsupported visit" }),
      anon.from("feedback").insert({ ...valid, app_version: "2.0.0" }),
      anon.from("feedback").insert({ ...valid, comment: null }),
    ]);
    expect(results.every((result) => result.error !== null)).toBe(true);
  }, 15000);
  it("allows anonymous feedback submission without reading back to the visitor", async () => {
    const comment = `Synthetic repeatable verification ${crypto.randomUUID()}`;
    const inserted = await client()
      .from("feedback")
      .insert({
        used_in_visit: true,
        covered_something_new: true,
        visit_type: "New symptom / problem",
        comment,
        app_version: "1.0.0",
      });
    expect(inserted.error).toBeNull();
    expect(inserted.data).toBeNull();
    const result = await client(true)
      .from("feedback")
      .select("used_in_visit,covered_something_new,visit_type,app_version")
      .eq("comment", comment)
      .limit(1)
      .single();
    expect(result.data).toEqual({
      used_in_visit: true,
      covered_something_new: true,
      visit_type: "New symptom / problem",
      app_version: "1.0.0",
    });
  }, 15000);
});
