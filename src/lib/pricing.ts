/* ALG-BOOKS – Smart pricing & paper engine (pure functions, no I/O) */

export type ColorMode = "bw" | "color";
export type RoundingMode = "none" | "nearest" | "up" | "down";

export type PricingConfig = {
  paperBwOne: number;
  paperBwDuplex: number;
  paperColorOne: number;
  paperColorDuplex: number;
  wireSmallPrice: number;
  wireMediumPrice: number;
  wireLargePrice: number;
  staplePrice: number;
  plasticCoverPrice: number;
  cardboardPrice: number;
  extraMaterialsPrice: number;
  marginPercent: number;
  teacherDiscountPercent: number;
  quantityDiscountPercent: number;
  quantityDiscountThreshold: number;
  roundingMode: RoundingMode;
  roundingStep: number;
  smallMaxSheets: number;
  mediumMaxSheets: number;
};

export const DEFAULT_PRICING: PricingConfig = {
  paperBwOne: 1.25,
  paperBwDuplex: 0.9,
  paperColorOne: 5,
  paperColorDuplex: 3.75,
  wireSmallPrice: 6,
  wireMediumPrice: 9,
  wireLargePrice: 13,
  staplePrice: 3,
  plasticCoverPrice: 8,
  cardboardPrice: 5,
  extraMaterialsPrice: 0,
  marginPercent: 30,
  teacherDiscountPercent: 10,
  quantityDiscountPercent: 5,
  quantityDiscountThreshold: 5,
  roundingMode: "nearest",
  roundingStep: 1,
  smallMaxSheets: 40,
  mediumMaxSheets: 80,
};

export const BINDING_OPTIONS = [
  { key: "auto", name: "تلقائي (حسب عدد الورق)" },
  { key: "wire-small", name: "سلك صغير" },
  { key: "wire-medium", name: "سلك متوسط" },
  { key: "wire-large", name: "سلك كبير" },
  { key: "staple", name: "تدبيس" },
  { key: "none", name: "بدون تجليد" },
] as const;

export const BINDING_LABELS: Record<string, string> = {
  auto: "تلقائي",
  "wire-small": "سلك صغير",
  "wire-medium": "سلك متوسط",
  "wire-large": "سلك كبير",
  staple: "تدبيس",
  none: "بدون تجليد",
};

/** Actual physical sheets. Duplex halves the sheets, booklet packs 4 pages/sheet. */
export function sheetsFor(pages: number, duplex: boolean, booklet = false): number {
  const safePages = Math.max(0, Math.floor(pages || 0));
  if (safePages === 0) return 0;
  let sheets = duplex ? Math.ceil(safePages / 2) : safePages;
  if (booklet) sheets = Math.ceil(sheets / 2);
  return sheets;
}

export function recommendBinding(sheets: number, cfg: PricingConfig): string {
  if (sheets <= 0) return "none";
  if (sheets <= cfg.smallMaxSheets) return "wire-small";
  if (sheets <= cfg.mediumMaxSheets) return "wire-medium";
  return "wire-large";
}

export function bindingPrice(key: string, cfg: PricingConfig): number {
  switch (key) {
    case "wire-small":
      return cfg.wireSmallPrice;
    case "wire-medium":
      return cfg.wireMediumPrice;
    case "wire-large":
      return cfg.wireLargePrice;
    case "staple":
      return cfg.staplePrice;
    default:
      return 0;
  }
}

export function applyRounding(value: number, mode: RoundingMode, step: number): number {
  if (mode === "none" || step <= 0) return Math.round(value * 100) / 100;
  const quotient = value / step;
  const rounded =
    mode === "up" ? Math.ceil(quotient) : mode === "down" ? Math.floor(quotient) : Math.round(quotient);
  return Math.round(rounded * step * 100) / 100;
}

export type QuoteInput = {
  pages: number;
  colorMode: ColorMode;
  duplex: boolean;
  booklet?: boolean;
  bindingType?: string;
  quantity?: number;
  discountPercent?: number;
  plasticCover?: boolean;
  cardboardCover?: boolean;
  extraMaterials?: number;
  priceOverride?: number | null;
};

export type Quote = {
  pages: number;
  sheets: number;
  paperUnit: number;
  paperCost: number;
  bindingType: string;
  bindingLabel: string;
  bindingCost: number;
  coverCost: number;
  finishingCost: number;
  unitCost: number;
  rawUnitPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  discountPercent: number;
  discountValue: number;
  total: number;
  marginValue: number;
  roundingMode: RoundingMode;
};

export function calculateQuote(input: QuoteInput, cfg: PricingConfig): Quote {
  const pages = Math.max(0, Math.floor(input.pages || 0));
  const quantity = Math.max(1, Math.floor(input.quantity || 1));
  const duplex = Boolean(input.duplex);
  const sheets = sheetsFor(pages, duplex, Boolean(input.booklet));

  const paperUnit =
    input.colorMode === "color"
      ? duplex
        ? cfg.paperColorDuplex
        : cfg.paperColorOne
      : duplex
        ? cfg.paperBwDuplex
        : cfg.paperBwOne;
  const paperCost = round2(paperUnit * sheets);

  const requested = input.bindingType && input.bindingType !== "auto" ? input.bindingType : recommendBinding(sheets, cfg);
  const bindingCost = bindingPrice(requested, cfg);

  let coverCost = 0;
  if (input.plasticCover) coverCost += cfg.plasticCoverPrice;
  if (input.cardboardCover) coverCost += cfg.cardboardPrice;

  const finishingCost = round2(Math.max(0, input.extraMaterials ?? cfg.extraMaterialsPrice));
  const unitCost = round2(paperCost + bindingCost + coverCost + finishingCost);

  const rawUnitPrice = round2(unitCost * (1 + cfg.marginPercent / 100));
  const unitPrice =
    input.priceOverride && input.priceOverride > 0 ? round2(input.priceOverride) : rawUnitPrice;

  const baseDiscount = Math.max(0, input.discountPercent ?? 0);
  const quantityDiscount =
    quantity >= Math.max(2, cfg.quantityDiscountThreshold) ? cfg.quantityDiscountPercent : 0;
  const discountPercent = Math.min(50, baseDiscount + quantityDiscount);

  const gross = round2(unitPrice * quantity);
  const discountValue = round2((gross * discountPercent) / 100);
  const afterDiscount = gross - discountValue;
  const total = applyRounding(afterDiscount, cfg.roundingMode, cfg.roundingStep);

  return {
    pages,
    sheets,
    paperUnit,
    paperCost,
    bindingType: requested,
    bindingLabel: BINDING_LABELS[requested] ?? requested,
    bindingCost,
    coverCost,
    finishingCost,
    unitCost,
    rawUnitPrice,
    unitPrice,
    quantity,
    lineTotal: gross,
    discountPercent,
    discountValue,
    total,
    marginValue: round2(total - unitCost * quantity),
    roundingMode: cfg.roundingMode,
  };
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/** Split into valid colour/black ranges: each range is quoted separately. */
export function quoteRanges(
  ranges: { pages: number; colorMode: ColorMode; duplex: boolean; quantity?: number }[],
  cfg: PricingConfig,
): number {
  return round2(ranges.reduce((sum, r) => sum + calculateQuote(r, cfg).total, 0));
}
