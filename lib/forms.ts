// What a form's Server Action returns to useActionState.
export type FormState = {
  error?: string;
  message?: string;
  // Sent back on error so the form keeps what the user typed.
  values?: Record<string, string>;
};

export const initialFormState: FormState = {};

// Reads text fields from FormData. Missing or non-text fields become "".
export function readFields<K extends string>(formData: FormData, keys: readonly K[]): Record<K, string> {
  const fields = {} as Record<K, string>;
  for (const key of keys) {
    const value = formData.get(key);
    fields[key] = typeof value === "string" ? value : "";
  }
  return fields;
}
