# PatientBrief question library

These static JSON files contain plain-English questions that patients and family caregivers can take to a doctor's visit. The app does not generate answers, diagnose illness, recommend treatment, or check medicine safety.

## Add or improve a question

1. Fork the repository and create a branch.
2. Edit `general.json` for questions useful across conditions, or add one JSON file for a specific condition.
3. Keep every question respectful, relevant to patients in India, and limited to one idea.
4. Include questions about affordability, government schemes such as PM-JAY, access to clinical trials, and second opinions across hospitals where relevant.
5. Do not include patient stories, names, contact details, hospital endorsements, or other private information.
6. Run the project tests and open a pull request describing the change.

New questions must use `"status": "draft"` and `"reviewedBy": null`. A qualified reviewer may mark a question as `reviewed` and add their name only after reviewing it. Do not mark your own contribution as reviewed.

## Question format

```json
{
  "id": "condition-001",
  "text": "What treatment choices do I have?",
  "theme": "Treatment options",
  "visitTypes": ["New diagnosis", "Second opinion"],
  "whyAsk": "This helps you take part in the treatment decision.",
  "reviewedBy": null,
  "status": "draft"
}
```

- `id`: unique, stable identifier; do not reuse an ID after deletion.
- `text`: one clear question, written for the patient or caregiver to ask.
- `theme`: a short grouping label. Prefer the app's existing worry labels where appropriate.
- `visitTypes`: one or more of `New diagnosis`, `Second opinion`, `Treatment change`, `Routine follow-up`, or `Test results`.
- `whyAsk`: a short, neutral explanation of how the question may help.
- `reviewedBy`: reviewer name or `null`.
- `status`: `draft` or `reviewed`.
- `priority` (optional number): higher numbers rank first when purpose keywords, worries and condition relevance tie; omitted means zero. Reviewed status breaks the next tie, then source order. Visit type filters eligibility before ranking.
- `requires` (optional string array): all requirements must match procedures or conditions recorded in the Brief. Use `["surgery"]` for surgery-specific questions and `["stoma"]` for stoma care. Purpose notes alone never unlock these questions. General condition names can also be prerequisites.

Every question must have a nonempty `whyAsk`. Check both files for questions asking the same thing before adding an entry. Retain stable IDs for surviving entries; deleted IDs must not be reused.

Condition file names should use the full condition name, for example `[Urothelial Bladder Carcinoma- MIBC].json`. Questions must never tell someone to start, stop, or change a medicine or treatment. Instead, phrase the question so the patient can discuss that choice with their own qualified care team.
