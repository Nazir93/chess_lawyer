/** Parse Content-Disposition filename for .ics downloads. */
export function filenameFromContentDisposition(
  header: string | null,
  fallback: string,
): string {
  if (!header) return fallback;
  const utf = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf?.[1]) {
    try {
      return decodeURIComponent(utf[1].trim());
    } catch {
      /* keep scanning */
    }
  }
  const plain = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(header);
  const raw = (plain?.[1] ?? plain?.[2] ?? "").trim();
  return raw || fallback;
}

export type AddToCalendarResult = "shared" | "downloaded" | "cancelled" | "failed";

export async function deliverCalendarFile(input: {
  blob: Blob;
  filename: string;
  title: string;
}): Promise<AddToCalendarResult> {
  const file = new File([input.blob], input.filename, {
    type: "text/calendar",
  });

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  if (canShareFiles && typeof navigator.share === "function") {
    try {
      await navigator.share({ files: [file], title: input.title });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      /* fall through to download */
    }
  }

  try {
    const url = URL.createObjectURL(input.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = input.filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
    return "downloaded";
  } catch {
    return "failed";
  }
}
