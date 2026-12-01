export type ShareResult = "shared" | "copied" | "cancelled" | "unavailable";

/** Share only when the user asks; fall back to a local clipboard copy. */
export async function sharePlainText(title: string, text: string): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "unavailable";
  }
}
