// ============================================================
// src/lib/utils.ts — Shared utilities
// ============================================================

/**
 * تقدير عدد التوكنز — يدعم العربية
 * 1 token ≈ 4 حروف إنجليزية، 2 حرف عربي
 */
export function estimateTokens(text: string): number {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const otherChars = text.length - arabicChars;
  return Math.ceil(arabicChars / 2 + otherChars / 4);
}

/** اقتطاع نص مع الحفاظ على الكلمات */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const truncated = text.substring(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');
  return (lastSpace > maxLength * 0.8 ? truncated.substring(0, lastSpace) : truncated) + '...';
}
