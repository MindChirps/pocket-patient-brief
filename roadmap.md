# Step 1

- [x] Local-only typed storage, migration hook, durability and tests
- [x] Accessible design, welcome and home
- [x] Autosaving seven-step intake and inline care-team addition
- [x] English patient brief, one-page print and native share/copy
- [x] Installable icons, manifest and guarded offline-shell configuration
- [x] Verify desktop/mobile flows, reload persistence and tests
- [x] Verify generated production worker and real offline opening — worker has no broken addresses, registers on the published site, and brief/home both open with the network cut; preview hosts correctly never register it.

## Step 2 (done)

- [x] Pharmacist list grouped by prescriber, duplicate-generic note only, print + share
- [x] My Data: backup download, validated import with preview + confirm, double-confirm delete, about/disclaimer, GitHub placeholder link
- [x] Home backup banner enabled
- [x] Point the question-library link at the real repository (github.com/MindChirps/pocket-patient-brief)

## Step 3 (done)

- [x] Add general and MIBC draft question libraries plus contributor guide
- [x] Build three-step Coach setup and deterministic 10–12 question selection
- [x] Build grouped, editable question list with star/delete/reorder and sharing
- [x] Build full-screen visit mode with answers, uncovered toggle and swipe
- [x] Build saved visit summary, follow-up section and family sharing
- [x] Enable Home visit preparation and visit history
- [x] Test selection rules and verify the full visit flow on desktop and mobile

## Step 4

- [x] Create anonymous feedback and server-only atomic daily rate limits
- [x] Add per-field consent and scrubbed, allowlisted request construction
- [x] Connect optional OpenAI tailoring with validated output and 15-second library fallback
- [x] Add urgent-symptom warning and anonymous visit feedback
- [x] Verify privacy, limits, fallbacks and the complete visit flow — 69 tests pass; real database access restrictions and atomic 20-call limit verified; browser consent, library fallback, feedback and reload persistence verified at 614px and 390px; no paid OpenAI call made
- [x] Show the exact synthetic sample request body — captured request and decoded approved payload saved in Files
- [x] Make the existing Supabase LLM_API_KEY available to the app server; Supabase Edge Function secrets are not shared with this runtime
- [x] Concern-first Coach repair: three main questions, up to five supplements, richer consent, visible AI status, new-problem visit type and one footer disclaimer; 83 tests and browser fallback checks pass
- [x] Run the supplied glucose/chemotherapy case through the real OpenAI call — succeeded with three glucose-focused questions, audiences, whyNow explanations, cross-specialty ownership and urgent warning
- [x] Replace the Coach prompt, add consented relationship wording and persist/show up to three things to bring — 91 tests and desktop/mobile browser checks pass; no paid OpenAI call made
- [ ] Published-IP verification awaits publishing

## Coach reliability repair

- [x] Inspect last failure and add private, reason-only diagnostics — the published 14:20:06 UTC failure stored only code 502, so its finer cause cannot be recovered
- [x] Structured OpenAI output, repair and one correction retry with tests — preserve the existing 3,000-token allowance and shared 12-second deadline
- [x] Required visit purpose and shared scored, tiered library/AI lists — purpose relevance and new/abnormal-symptom priorities supplement confirmed condition/type/worry rules
- [x] Verify browser fallback, persisted lists, sharing and full tests — 106 tests pass; desktop/phone, saved tiers, absent explanations and closed-section print visibility checked; OpenAI calls mocked, no paid call made
- [x] Finish supplied scoring criteria, Brief prerequisites and library cleanup — condition/type/worries/purpose, priority and reviewed ties; recorded-context gates and duplicate removal
- [x] Run and report live AI, library-only and forced-invalid-response cases — live HTTP 200, exact-case mocked repair/retry and two-failure fallback, desktop/phone lists and persistence; 110 tests pass
