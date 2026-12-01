import { useState } from "react";
import { Field } from "@/components/patientbrief/fields";
import {
  DOSE_OPTIONS,
  FOOD_OPTIONS,
  FREQUENCY_OPTIONS,
  OTHER,
  joinFrequency,
  splitFrequency,
} from "@/lib/medicine-options";

function PickOrType({
  label,
  value,
  options,
  onChange,
  hint,
  placeholder,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  hint?: string | undefined;
  placeholder: string;
}) {
  const [typing, setTyping] = useState(() => value !== "" && !options.includes(value));
  return (
    <>
      <Field
        label={label}
        value={typing ? OTHER : value}
        hint={hint}
        onChange={(v) => {
          if (v === OTHER) {
            setTyping(true);
            onChange("");
          } else {
            setTyping(false);
            onChange(v);
          }
        }}
      >
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTHER}>Other — type it in</option>
      </Field>
      {typing && (
        <Field
          label={`${label} (as written)`}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
        />
      )}
    </>
  );
}

export function MedicineSchedule({
  dose,
  frequency,
  onChange,
}: {
  dose: string;
  frequency: string;
  onChange: (patch: { dose?: string; frequency?: string }) => void;
}) {
  const { pattern, food } = splitFrequency(frequency);
  return (
    <>
      <PickOrType
        label="Dose (each time)"
        value={dose}
        options={DOSE_OPTIONS}
        onChange={(d) => onChange({ dose: d })}
        placeholder="e.g. 20 units"
        hint="Copy from the prescription. We do not suggest doses."
      />
      <PickOrType
        label="How often (morning-afternoon-night)"
        value={pattern}
        options={FREQUENCY_OPTIONS}
        onChange={(p) => onChange({ frequency: joinFrequency(p, food) })}
        placeholder="e.g. Every Monday"
        hint="1-0-1 means 1 in the morning, none in the afternoon, 1 at night."
      />
      <Field
        label="Before or after food"
        value={food}
        onChange={(f) => onChange({ frequency: joinFrequency(pattern, f) })}
      >
        <option value="">Not specified</option>
        {FOOD_OPTIONS.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Field>
    </>
  );
}
