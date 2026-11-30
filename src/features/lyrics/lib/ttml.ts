// Parser TTML (Apple/BetterLyrics) → teks LRC [mm:ss.xx] baris.
// Menangani <p begin end> dan <span begin end> (word-level) — waktu kata
// pertama sebagai penanda baris.

export function ttmlToLrc(ttml: string): string {
  const out: string[] = [];
  const pRe = /<p\b[^>]*\bbegin="([\d:.]+)"[^>]*\bend="([\d:.]+)"[^>]*>(.*?)<\/p>/gs;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(ttml))) {
    const begin = m[1];
    const inner = m[3];
    const text =
      inner
        .replace(/<span\b[^>]*>/g, "")
        .replace(/<\/span>/g, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
    if (text) out.push(`[${begin}] ${text}`);
  }
  return out.join("\n");
}
