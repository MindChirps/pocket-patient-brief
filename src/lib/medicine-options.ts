// Common Indian prescription shorthand. Labels only describe what a prescription says;
// the app never suggests a dose.
export const DOSE_OPTIONS = [
  "1/2 tablet",
  "1 tablet",
  "1 1/2 tablets",
  "2 tablets",
  "1 capsule",
  "2 capsules",
  "2.5 ml",
  "5 ml (1 teaspoon)",
  "10 ml (2 teaspoons)",
  "15 ml (1 tablespoon)",
  "1 drop",
  "2 drops",
  "1 puff",
  "2 puffs",
  "1 sachet",
  "1 injection",
  "Apply thin layer",
  "As per insulin chart",
];

// Morning - Afternoon - Night
export const FREQUENCY_OPTIONS = [
  "1-0-0 (morning)",
  "0-1-0 (afternoon)",
  "0-0-1 (night)",
  "1-0-1 (morning & night)",
  "1-1-0 (morning & afternoon)",
  "0-1-1 (afternoon & night)",
  "1-1-1 (three times a day)",
  "1-1-1-1 (four times a day)",
  "1/2-0-0 (half in morning)",
  "0-0-1/2 (half at night)",
  "1/2-0-1/2 (half morning & night)",
  "1-0-1/2 (1 morning, half night)",
  "1/2-0-1 (half morning, 1 night)",
  "2-0-0 (two in morning)",
  "0-0-2 (two at night)",
  "2-0-2 (two morning & night)",
  "Every 6 hours",
  "Every 8 hours",
  "Alternate days",
  "Once a week",
  "Once a month",
  "Only when needed (SOS)",
];

export const FOOD_OPTIONS = [
  "After food",
  "Before food",
  "With food",
  "Empty stomach (early morning)",
  "At bedtime",
];

export const OTHER = "__other__";
const SEP = " · ";

export function splitFrequency(value: string): { pattern: string; food: string } {
  const parts = value.split(SEP);
  const last = parts[parts.length - 1] ?? "";
  if (parts.length > 1 && FOOD_OPTIONS.includes(last)) {
    return { pattern: parts.slice(0, -1).join(SEP), food: last };
  }
  if (FOOD_OPTIONS.includes(value)) return { pattern: "", food: value };
  return { pattern: value, food: "" };
}

export function joinFrequency(pattern: string, food: string): string {
  return [pattern.trim(), food].filter(Boolean).join(SEP);
}
