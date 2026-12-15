export function safeParseUrl(input, base) {
  try { return new URL(input, base); } catch { return null; }
}
