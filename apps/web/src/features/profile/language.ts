/** Spec 0047 AC-6: coerce stored language to the supported pair. */
export function normalizedLanguage(raw: string | null | undefined): "ru" | "en" {
  return raw === "en" ? "en" : "ru";
}
