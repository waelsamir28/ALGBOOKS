export const APP_NAME = "ALG-BOOKS";
export const DEVELOPER = "م/ وائل الجمال";
export const SUPPORT_PHONE = "01222355769";

export const ORDER_STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "جديد", tone: "info" },
  processing: { label: "قيد التجهيز", tone: "warn" },
  ready: { label: "جاهز للطباعة", tone: "warn" },
  printing: { label: "قيد الطباعة", tone: "info" },
  completed: { label: "مكتمل", tone: "good" },
  delivered: { label: "تم التسليم", tone: "good" },
  cancelled: { label: "ملغي", tone: "bad" },
};

export const PRINT_STATUS: Record<string, { label: string; tone: string }> = {
  prepared: { label: "مجهز", tone: "muted" },
  opened: { label: "فُتح في Foxit", tone: "info" },
  printing: { label: "قيد الطباعة", tone: "warn" },
  confirmed: { label: "تم تأكيد الطباعة", tone: "good" },
  completed: { label: "مكتمل", tone: "good" },
  failed: { label: "فشل", tone: "bad" },
  cancelled: { label: "ملغي", tone: "bad" },
};

export const PAYMENT_METHOD: Record<string, string> = {
  cash: "نقدي",
  partial: "دفع جزئي",
  credit: "آجل",
};

export const SALE_STATUS: Record<string, { label: string; tone: string }> = {
  paid: { label: "مدفوع بالكامل", tone: "good" },
  partial: { label: "مدفوع جزئياً", tone: "warn" },
  unpaid: { label: "آجل / غير مدفوع", tone: "bad" },
};

export const MATERIAL_CATEGORIES: Record<string, string> = {
  paper: "ورق",
  wire: "سلك",
  cover: "أغلفة",
  finishing: "تشطيب",
  other: "خامات أخرى",
};

export const COVER_COLORS = [
  "#1E3A8A",
  "#2563EB",
  "#0F766E",
  "#7C2D12",
  "#4C1D95",
  "#B91C1C",
  "#065F46",
  "#111827",
];

export const DEFAULT_SETTINGS: Record<string, string> = {
  libraryName: "مكتبة ALG-BOOKS التعليمية",
  libraryPhone: SUPPORT_PHONE,
  academicYear: "2025 / 2026",
  theme: "dark",
  showBanner: "1",
  bannerTitle: "كل مذكراتك في مكان واحد",
  bannerSubtitle: "أنشئ الكتب، قسّم ملفات PDF، سعّر بدقة واطبع باحتراف — من شاشة واحدة.",
  foxitPath: "C:\\Program Files\\Foxit Software\\Foxit PDF Reader\\FoxitPDFReader.exe",
  defaultPrinter: "Microsoft Print to PDF",
  enableSpoolerMonitoring: "1",
  autoBackup: "1",
  booksPath: "ALG-BOOKS-DATA/Documents/Originals",
  thumbsPath: "ALG-BOOKS-DATA/Thumbnails",
  backupsPath: "ALG-BOOKS-DATA/Backups",
  watchFolder: "ALG-BOOKS-DATA/Watch",
};

export const NAV_ITEMS = [
  { href: "/", label: "لوحة التحكم", icon: "dashboard" },
  { href: "/library", label: "مكتبة الكتب", icon: "library" },
  { href: "/stages", label: "المراحل التعليمية", icon: "stages" },
  { href: "/grades", label: "الصفوف الدراسية", icon: "grades" },
  { href: "/subjects", label: "المواد", icon: "subjects" },
  { href: "/teachers", label: "المدرسون", icon: "teachers" },
  { href: "/splitter", label: "تقسيم PDF", icon: "split" },
  { href: "/basket", label: "سلة الطلبات", icon: "basket" },
  { href: "/printing", label: "مركز الطباعة", icon: "printer" },
  { href: "/orders", label: "الطلبات", icon: "orders" },
  { href: "/sales", label: "المبيعات والفواتير", icon: "sales" },
  { href: "/inventory", label: "المخزون والخامات", icon: "inventory" },
  { href: "/reports", label: "التقارير والإحصائيات", icon: "reports" },
  { href: "/favorites", label: "المفضلة", icon: "favorites" },
  { href: "/settings", label: "الإعدادات", icon: "settings" },
] as const;
