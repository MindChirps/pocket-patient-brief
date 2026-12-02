<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## PatientBrief architecture

- All PatientBrief persistence is owned by `src/lib/storage.ts`; app screens only use the patient provider, so health records never reach server functions or Supabase. Generated, unused platform auth files remain untouched and must never be imported into PatientBrief.
- Validate versioned text-only patient records before reading/writing; preserve unreadable or future-version data instead of silently replacing it.
- Keep intake and summary at separate typed TanStack routes with shared shell/provider; browser reads and offline registration happen after hydration.
- Generate the offline worker with VitePWA and register only through the preview-guarded wrapper; cache same-origin navigation network-first and exclude OAuth.
- Keep brief formatting and plain-text sharing in browser-safe helpers; print styling uses compact spacing before type size and allows overflow pages rather than truncating health information.
- Brief PDFs are generated client-side with jsPDF + html2canvas-pro (dynamic import; html2canvas cannot parse oklch) from the .patient-paper element and shared as files; no patient data in URLs or servers (privacy promise).
- Imports and delete-all go through the provider's `replace` (storage `replaceData`), which clears a prior read failure because the user explicitly chose to overwrite.
- Pharmacist list does duplicate-generic detection only (`src/lib/pharmacist.ts`); never add drug-interaction checking (product principle).
- Step 3 visit coaching is deterministic and uses only versioned static JSON question files; visits, answers and summaries persist through the patient provider and remain excluded from URLs and server calls.
