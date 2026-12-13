"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Layers3, Loader2, Plus, Scissors, Trash2 } from "lucide-react";
import { BINDING_OPTIONS, calculateQuote, type PricingConfig } from "@/lib/pricing";
import { validatePartRanges } from "@/lib/splitValidation";
import { money, number } from "@/lib/format";
import { round2 } from "@/lib/pricing";

type BookOption = {
  id: number;
  title: string;
  pageCount: number;
  hasFile: boolean;
  partsCount: number;
  teacherName: string | null;
  subjectName: string | null;
  gradeName: string | null;
  isColored: boolean;
};

type Row = {
  key: string;
  name: string;
  fromPage: number;
  toPage: number;
  colorMode: "bw" | "color";
  duplex: boolean;
  bindingType: string;
  priceOverride: string;
  notes: string;
  addLibraryCover: boolean;
};

let counter = 0;
const newRow = (from: number, to: number, name: string): Row => ({
  key: `row-${++counter}`,
  name,
  fromPage: from,
  toPage: to,
  colorMode: "bw",
  duplex: true,
  bindingType: "auto",
  priceOverride: "",
  notes: "",
  addLibraryCover: false,
});

export default function SplitterClient({
  books,
  pricing,
  libraryName,
  libraryPhone,
  academicYear,
  initialBookId,
}: {
  books: BookOption[];
  pricing: PricingConfig;
  libraryName: string;
  libraryPhone: string;
  academicYear: string;
  initialBookId?: number;
}) {
  const router = useRouter();
  const [bookId, setBookId] = useState<string>(initialBookId ? String(initialBookId) : String(books[0]?.id ?? ""));
  const book = books.find((b) => String(b.id) === bookId);
  const [rows, setRows] = useState<Row[]>([newRow(1, Math.ceil((books[0]?.pageCount ?? 100) / 2), "الجزء الأول")]);
  const [partCount, setPartCount] = useState(2);
  const [cover, setCover] = useState({
    libraryName,
    phone: libraryPhone,
    studentName: "",
    teacherName: "",
    subject: "",
    partName: "",
    academicYear,
    colored: false,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function selectBook(value: string) {
    setBookId(value);
    const next = books.find((b) => String(b.id) === value);
    if (next) {
      setRows([newRow(1, Math.ceil(next.pageCount / 2), "الجزء الأول"), newRow(Math.ceil(next.pageCount / 2) + 1, next.pageCount, "الجزء الثاني")]);
      setPartCount(2);
    }
  }

  function autoSplit() {
    if (!book) return;
    const count = Math.max(1, Math.min(30, partCount));
    const per = Math.ceil(book.pageCount / count);
    const next: Row[] = [];
    for (let i = 0; i < count; i++) {
      const from = i * per + 1;
      const to = Math.min(book.pageCount, from + per - 1);
      if (from > book.pageCount) break;
      next.push({
        ...newRow(from, to, `الجزء ${i + 1}`),
        colorMode: book.isColored ? "color" : "bw",
      });
    }
    setRows(next);
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const validation = useMemo(
    () => validatePartRanges(rows.map((r) => ({ name: r.name, fromPage: Number(r.fromPage), toPage: Number(r.toPage) })), book?.pageCount ?? 0),
    [rows, book],
  );

  const quotes = useMemo(
    () =>
      rows.map((row) =>
        calculateQuote(
          {
            pages: Math.max(0, Number(row.toPage) - Number(row.fromPage) + 1),
            colorMode: row.colorMode,
            duplex: row.duplex,
            bindingType: row.bindingType,
            quantity: 1,
            priceOverride: row.priceOverride ? Number(row.priceOverride) : undefined,
          },
          pricing,
        ),
      ),
    [rows, pricing],
  );

  const total = round2(quotes.reduce((s, q) => s + q.total, 0));

  async function submit() {
    if (!book || !validation.ok) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/pdf/split", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: book.id,
          parts: rows.map((row) => ({
            name: row.name,
            fromPage: Number(row.fromPage),
            toPage: Number(row.toPage),
            colorMode: row.colorMode,
            duplex: row.duplex,
            bindingType: row.bindingType,
            notes: row.notes,
            priceOverride: row.priceOverride ? Number(row.priceOverride) : 0,
            addLibraryCover: row.addLibraryCover,
            libraryCoverName: row.addLibraryCover ? cover.libraryName : "",
            studentName: cover.studentName,
          })),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; created?: number; files?: number; warnings?: string[]; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "فشل التقسيم.");
      setMessage({
        ok: true,
        text: `تم إنشاء ${data.created} جزء${data.files ? ` و${data.files} ملف PDF مستقل` : " (بدون ملفات — لا يوجد PDF أصلي)"}.${
          data.warnings?.length ? " " + data.warnings.join(" ") : ""
        }`,
      });
      router.refresh();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "خطأ غير متوقع" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="card p-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_120px_120px_auto] sm:items-end">
            <label>
              <span className="label">اختر الكتاب</span>
              <select className="select" value={bookId} onChange={(e) => selectBook(e.target.value)}>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} — {b.pageCount} صفحة
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">عدد الأجزاء</span>
              <input
                type="number"
                min={1}
                max={30}
                className="input"
                value={partCount}
                onChange={(e) => setPartCount(Number(e.target.value))}
              />
            </label>
            <div>
              <span className="label">خطة التقسيم</span>
              <button type="button" onClick={autoSplit} className="btn w-full">
                <Scissors size={13} /> تقسيم متساوٍ
              </button>
            </div>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                const last = rows[rows.length - 1];
                setRows([...rows, newRow(Math.min((last?.toPage ?? 0) + 1, book?.pageCount ?? 1), book?.pageCount ?? 1, `الجزء ${rows.length + 1}`)]);
              }}
            >
              <Plus size={14} /> نطاق
            </button>
          </div>
          {book ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="badge badge-info">{book.pageCount} صفحة</span>
              <span className="badge badge-muted">{book.gradeName ?? "—"}</span>
              <span className="badge badge-muted">{book.subjectName ?? "—"}</span>
              <span className="badge badge-muted">{book.teacherName ?? "بدون مدرس"}</span>
              <span className="badge badge-muted">{book.partsCount} جزء حالي</span>
              {book.hasFile ? <span className="badge badge-good">PDF مرفق — سيتم توليد ملفات</span> : <span className="badge badge-warn">لا يوجد PDF أصلي — سيتم حفظ بيانات الأجزاء فقط</span>}
              <Link href={`/books/${book.id}`} className="mr-auto font-bold text-primary">تفاصيل الكتاب</Link>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          {rows.map((row, i) => {
            const quote = quotes[i];
            return (
              <div key={row.key} className="card p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <input
                    className="input !w-auto flex-1 !py-1.5 text-xs font-bold"
                    value={row.name}
                    onChange={(e) => update(row.key, { name: e.target.value })}
                    aria-label="اسم الجزء"
                  />
                  <span className="badge badge-info shrink-0">{number(quote.sheets)} ورقة</span>
                  <span className="badge badge-accent shrink-0">{quote.bindingLabel}</span>
                  <span className="shrink-0 text-xs font-extrabold text-primary">{money(quote.unitPrice)}</span>
                  <button
                    type="button"
                    className="btn btn-xs btn-danger shrink-0"
                    onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                    disabled={rows.length === 1}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  <label>
                    <span className="label">من صفحة</span>
                    <input
                      type="number"
                      min={1}
                      className="input !py-1.5 text-xs"
                      value={row.fromPage}
                      onChange={(e) => update(row.key, { fromPage: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    <span className="label">إلى صفحة</span>
                    <input
                      type="number"
                      min={1}
                      className="input !py-1.5 text-xs"
                      value={row.toPage}
                      onChange={(e) => update(row.key, { toPage: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    <span className="label">الطباعة</span>
                    <select
                      className="select !py-1.5 text-xs"
                      value={row.colorMode}
                      onChange={(e) => update(row.key, { colorMode: e.target.value as "bw" | "color" })}
                    >
                      <option value="bw">أبيض وأسود</option>
                      <option value="color">ألوان</option>
                    </select>
                  </label>
                  <label>
                    <span className="label">الوجه</span>
                    <select
                      className="select !py-1.5 text-xs"
                      value={row.duplex ? "on" : "off"}
                      onChange={(e) => update(row.key, { duplex: e.target.value === "on" })}
                    >
                      <option value="on">وجهين</option>
                      <option value="off">وجه واحد</option>
                    </select>
                  </label>
                  <label>
                    <span className="label">التجليد</span>
                    <select
                      className="select !py-1.5 text-xs"
                      value={row.bindingType}
                      onChange={(e) => update(row.key, { bindingType: e.target.value })}
                    >
                      {BINDING_OPTIONS.map((b) => (
                        <option key={b.key} value={b.key}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="label">سعر خاص</span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      className="input !py-1.5 text-xs"
                      value={row.priceOverride}
                      onChange={(e) => update(row.key, { priceOverride: e.target.value })}
                      placeholder="تلقائي"
                    />
                  </label>
                  <label>
                    <span className="label">غلاف المكتبة</span>
                    <label className="flex h-[34px] items-center gap-1.5 rounded-lg border border-line bg-card2 px-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={row.addLibraryCover}
                        onChange={(e) => update(row.key, { addLibraryCover: e.target.checked })}
                        className="size-4 accent-[var(--primary)]"
                      />
                      إضافة
                    </label>
                  </label>
                  <label className="col-span-2 sm:col-span-4 lg:col-span-7">
                    <span className="label">ملاحظات الطباعة</span>
                    <input
                      className="input !py-1.5 text-xs"
                      value={row.notes}
                      onChange={(e) => update(row.key, { notes: e.target.value })}
                      placeholder="ورق 80 جم – بدون إجابات…"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="space-y-3">
        <div className="card p-3">
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
            <Layers3 size={14} className="text-primary" /> خطة التقسيم
          </h2>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-muted">عدد الأجزاء</span>
              <span className="font-bold">{rows.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">إجمالي الصفحات</span>
              <span className="font-bold">{number(quotes.reduce((s, q) => s + q.pages, 0))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">إجمالي الورق</span>
              <span className="font-bold">{number(quotes.reduce((s, q) => s + q.sheets, 0))}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-1.5">
              <span className="text-muted">إجمالي التكلفة</span>
              <span className="font-bold">{money(round2(quotes.reduce((s, q) => s + q.unitCost, 0)))}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-primary-soft px-2 py-1">
              <span className="font-bold text-primary">إجمالي البيع</span>
              <span className="font-extrabold text-primary">{money(total)}</span>
            </div>
          </div>

          {validation.errors.length > 0 ? (
            <ul className="mt-2 space-y-1 rounded-xl bg-[var(--bad-soft)] p-2 text-[10px] font-semibold text-[var(--bad)]">
              {validation.errors.map((err) => (
                <li key={err} className="flex gap-1">
                  <AlertTriangle size={11} className="mt-0.5 shrink-0" /> {err}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1 rounded-xl bg-[var(--good-soft)] p-2 text-[10px] font-semibold text-[var(--good)]">
              <CheckCircle2 size={12} /> النطاقات صحيحة — لا تداخل ولا تجاوز.
            </p>
          )}
          {validation.warnings.map((w) => (
            <p key={w} className="mt-1 rounded-xl bg-[var(--warn-soft)] p-2 text-[10px] font-semibold text-[var(--warn)]">
              {w}
            </p>
          ))}

          <button type="button" className="btn btn-primary mt-2 w-full" onClick={submit} disabled={busy || !validation.ok || !book}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Scissors size={14} />}
            {busy ? "جارٍ التقسيم…" : "تنفيذ خطة التقسيم"}
          </button>
          {message ? (
            <p className={`mt-2 rounded-xl p-2 text-[10px] font-semibold ${message.ok ? "bg-[var(--good-soft)] text-[var(--good)]" : "bg-[var(--bad-soft)] text-[var(--bad)]"}`}>
              {message.text}
            </p>
          ) : null}
        </div>

        <div className="card p-3">
          <h2 className="mb-2 text-xs font-extrabold">بيانات غلاف المكتبة</h2>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            {[
              ["libraryName", "اسم المكتبة"],
              ["phone", "رقم الهاتف"],
              ["studentName", "اسم الطالب"],
              ["teacherName", "اسم المدرس"],
              ["subject", "المادة"],
              ["partName", "اسم الجزء"],
              ["academicYear", "العام الدراسي"],
            ].map(([key, label]) => (
              <label key={key} className={key === "libraryName" ? "col-span-2" : key === "academicYear" ? "col-span-2" : ""}>
                <span className="label">{label}</span>
                <input
                  className="input !py-1.5 text-[11px]"
                  value={cover[key as keyof typeof cover] as string}
                  onChange={(e) => setCover({ ...cover, [key]: e.target.value })}
                />
              </label>
            ))}
            <label className="col-span-2 flex items-center gap-1.5 pt-1 text-[11px] font-semibold">
              <input
                type="checkbox"
                checked={cover.colored}
                onChange={(e) => setCover({ ...cover, colored: e.target.checked })}
                className="size-4 accent-[var(--primary)]"
              />
              غلاف ملون
            </label>
          </div>
          <p className="mt-2 text-[9.5px] leading-relaxed text-muted">
            تُحفظ بيانات الغلاف مع الجزء وتظهر في تفاصيل الكتاب ومركز الطباعة لطباعتها مع الجزء.
          </p>
        </div>
      </aside>
    </div>
  );
}
