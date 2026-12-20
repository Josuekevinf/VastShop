/** Reads optional string / number search params without ever emitting `undefined` keys. */
export function pickStrings<K extends string>(s: Record<string, unknown>, keys: readonly K[]): { [P in K]?: string } {
  const out: { [P in K]?: string } = {};
  for (const k of keys) {
    const v = s[k];
    if (typeof v === "string" && v !== "") out[k] = v.slice(0, 100);
    else if (typeof v === "number") out[k] = String(v);
  }
  return out;
}

export function pickNumbers<K extends string>(s: Record<string, unknown>, keys: readonly K[]): { [P in K]?: number } {
  const out: { [P in K]?: number } = {};
  for (const k of keys) {
    const n = Number(s[k]);
    if (s[k] != null && s[k] !== "" && Number.isFinite(n) && n >= 0) out[k] = Math.floor(n);
  }
  return out;
}
