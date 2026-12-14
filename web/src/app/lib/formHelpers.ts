/** react-hook-form setValueAs helpers: blank inputs become null instead of "". */
export const emptyToNull = (v: unknown) => (v === "" || v === undefined ? null : v);
export const numOrNull = (v: unknown) => (v === "" || v == null ? null : Number(v));