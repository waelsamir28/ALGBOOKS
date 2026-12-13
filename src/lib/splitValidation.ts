export type PartValidation = { ok: boolean; errors: string[]; warnings: string[] };

export function validatePartRanges(
  ranges: { name: string; fromPage: number; toPage: number }[],
  pageCount: number,
): PartValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (ranges.length === 0) errors.push("أضف نطاقاً واحداً على الأقل.");
  const sorted = [...ranges].sort((a, b) => a.fromPage - b.fromPage);
  for (const [i, range] of sorted.entries()) {
    if (!Number.isFinite(range.fromPage) || range.fromPage < 1)
      errors.push(`«${range.name}»: بداية الصفحة يجب أن تكون 1 أو أكبر.`);
    if (!Number.isFinite(range.toPage) || range.toPage < range.fromPage)
      errors.push(`«${range.name}»: نهاية الصفحة أصغر من بدايتها.`);
    if (pageCount > 0 && range.toPage > pageCount)
      errors.push(`«${range.name}»: النهاية ${range.toPage} تتجاوز عدد صفحات الملف (${pageCount}).`);
    if (i > 0 && range.fromPage <= sorted[i - 1].toPage)
      errors.push(`تداخل بين «${sorted[i - 1].name}» و«${range.name}».`);
  }
  const covered = new Set<number>();
  for (const range of sorted) {
    for (let p = range.fromPage; p <= range.toPage; p++) covered.add(p);
  }
  const missing: number[] = [];
  for (let p = 1; p <= pageCount; p++) if (!covered.has(p)) missing.push(p);
  if (pageCount > 0 && missing.length > 0) {
    warnings.push(
      `${missing.length} صفحة غير مشمولة في أي جزء (${missing.slice(0, 8).join(", ")}${missing.length > 8 ? "…" : ""}).`,
    );
  }
  return { ok: errors.length === 0, errors, warnings };
}
