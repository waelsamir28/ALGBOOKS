import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  Download,
  Eye,
  FileClock,
  Heart,
  Printer,
  ReceiptText,
  Scissors,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { db } from "@/db";
import { orderItems, orders, pdfVersions, printJobs } from "@/db/schema";
import BookCover from "@/components/BookCover";
import ReplacePdf from "@/components/ReplacePdf";
import SubmitButton from "@/components/SubmitButton";
import { Badge, EmptyState, Field, PageHeader, SectionCard } from "@/components/ui";
import { addToCart } from "@/server/actions/commerce";
import { deletePart, savePart, toggleFavorite, updateBook } from "@/server/actions/books";
import { getBook, getPricingConfig } from "@/server/data";
import { isStored } from "@/server/storage";
import { calculateQuote } from "@/lib/pricing";
import { BINDING_OPTIONS } from "@/lib/pricing";
import { COVER_COLORS, ORDER_STATUS, PRINT_STATUS } from "@/lib/constants";
import { dateAr, dateTimeAr, money, number } from "@/lib/format";
import { getAcademicData } from "@/server/data";

export const dynamic = "force-dynamic";

export default async function BookDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: number }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  await searchParams;
  const bookId = Number(id);
  const [book, pricing, academic] = await Promise.all([
    getBook(bookId),
    getPricingConfig(),
    getAcademicData(),
  ]);
  if (!book) notFound();

  const [versions, jobs, related] = await Promise.all([
    db.select().from(pdfVersions).where(eq(pdfVersions.bookId, bookId)).orderBy(desc(pdfVersions.createdAt)),
    db.select().from(printJobs).where(eq(printJobs.bookId, bookId)).orderBy(desc(printJobs.createdAt)).limit(8),
    db
      .select({
        item: orderItems,
        orderNumber: orders.orderNumber,
        status: orders.status,
        createdAt: orders.createdAt,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(eq(orderItems.bookId, bookId))
      .orderBy(desc(orders.createdAt))
      .limit(8),
  ]);

  const bookQuote = calculateQuote(
    {
      pages: book.pageCount,
      colorMode: book.isColored ? "color" : "bw",
      duplex: true,
      booklet: book.isBooklet,
      bindingType: "auto",
      quantity: 1,
      discountPercent: 0,
      priceOverride: book.priceOverride || undefined,
    },
    pricing,
  );
  const hasFile = isStored(book.storageName);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow={`${book.stageName ?? "—"} / ${book.gradeName ?? "—"} / ${book.subjectName ?? "—"}`}
        title={book.title}
        subtitle={`${book.teacherName ?? "بدون مدرس"} · العام ${book.academicYear} · أضيف ${dateAr(book.createdAt)} · آخر تحديث ${dateAr(book.updatedAt)}`}
        actions={
          <>
            <Link href={`/books/${book.id}/preview`} className="btn btn-primary">
              <Eye size={15} /> معاينة PDF
            </Link>
            <Link href={`/splitter?bookId=${book.id}`} className="btn btn-accent">
              <Scissors size={15} /> تقسيم
            </Link>
            <form action={toggleFavorite}>
              <input type="hidden" name="id" value={book.id} />
              <SubmitButton className="btn" pendingLabel="…">
                <Heart size={14} fill={book.isFavorite ? "currentColor" : "none"} />
                {book.isFavorite ? "مفضّل" : "المفضلة"}
              </SubmitButton>
            </form>
            {hasFile ? (
              <a className="btn" href={`/api/pdf/file?kind=book&id=${book.id}&download=1`}>
                <Download size={14} /> تنزيل
              </a>
            ) : null}
            <ReplacePdf bookId={book.id} />
            <Link href="/library" className="btn">
              <ArrowRight size={14} /> المكتبة
            </Link>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <div className="card p-3">
            <BookCover
              title={book.title}
              teacher={book.teacherName}
              color={book.coverColor}
              isSolved={book.isSolved}
              isColored={book.isColored}
              academicYear={book.academicYear}
              pages={book.pageCount}
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {book.isSolved ? <Badge tone="good">محلول</Badge> : <Badge tone="muted">بدون إجابات</Badge>}
              {book.isColored ? <Badge tone="accent">ألوان</Badge> : <Badge tone="muted">أبيض وأسود</Badge>}
              {book.isBooklet ? <Badge tone="warn">Booklet</Badge> : null}
              <Badge tone="info">{book.parts.length} جزء</Badge>
              {hasFile ? <Badge tone="good">PDF مرفق</Badge> : <Badge tone="bad">بدون ملف</Badge>}
            </div>
          </div>

          <SectionCard title="ملخص التسعير" subtitle="محرك التسعير الذكي" icon={<ReceiptText size={15} />}>
            <dl className="space-y-1.5 text-[11.5px]">
              {[
                ["عدد الصفحات", number(bookQuote.pages)],
                ["الورق الفعلي (وجهين)", `${number(bookQuote.sheets)} ورقة`],
                ["نوع الطباعة", book.isColored ? "ألوان" : "أبيض وأسود"],
                ["السلك المقترح", bookQuote.bindingLabel],
                ["تكلفة الورق", money(bookQuote.paperCost)],
                ["تكلفة السلك", money(bookQuote.bindingCost)],
                ["التشطيب والإضافات", money(bookQuote.finishingCost)],
                ["التكلفة للنسخة", money(bookQuote.unitCost)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-2 border-b border-line pb-1 last:border-none">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-bold tabular-nums">{value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between rounded-xl bg-primary-soft px-2 py-1.5">
                <dt className="font-bold text-primary">سعر البيع</dt>
                <dd className="text-sm font-extrabold text-primary">{money(bookQuote.unitPrice)}</dd>
              </div>
              <p className="pt-1 text-[10px] text-muted">
                هامش الربح {number(pricing.marginPercent)}% · تقريب {pricing.roundingMode} كل {number(pricing.roundingStep)} ج.م
              </p>
            </dl>
          </SectionCard>

          <SectionCard title="ملاحظات الطباعة" icon={<Printer size={15} />}>
            <p className="text-[11.5px] leading-relaxed text-muted">
              {book.printingNotes || "لا توجد ملاحظات طباعة مسجلة لهذا الكتاب."}
            </p>
            {book.description ? <p className="mt-2 text-[11px] leading-relaxed">{book.description}</p> : null}
            <div className="mt-2 flex flex-wrap gap-1 text-[10px] text-muted">
              <span className="badge badge-muted">طبع {number(book.printCount)} مرة</span>
              <span className="badge badge-muted">{book.originalFileName ?? "بدون ملف أصلي"}</span>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard
            title="أجزاء الكتاب"
            subtitle="كل جزء بملف PDF مستقل وسعر مستقل"
            icon={<Scissors size={15} />}
            action={<Link href={`/splitter?bookId=${book.id}`} className="btn btn-xs btn-primary">تقسيم جديد</Link>}
          >
            {book.parts.length === 0 ? (
              <EmptyState
                title="لا توجد أجزاء بعد"
                description="استخدم محرك التقسيم لإنشاء أجزاء بنطاقات صفحات وأسعار مستقلة."
                action={<Link href={`/splitter?bookId=${book.id}`} className="btn btn-xs btn-accent">تقسيم الكتاب</Link>}
              />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>الجزء</th>
                      <th>الصفحات</th>
                      <th>ورق</th>
                      <th>الطباعة</th>
                      <th>التجليد</th>
                      <th>السعر</th>
                      <th>طُبع</th>
                      <th>إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {book.parts.map((part) => {
                      const quote = calculateQuote(
                        {
                          pages: part.toPage - part.fromPage + 1,
                          colorMode: part.colorMode,
                          duplex: part.duplex,
                          bindingType: part.bindingType,
                          quantity: 1,
                          discountPercent: 0,
                          priceOverride: part.priceOverride || undefined,
                        },
                        pricing,
                      );
                      return (
                        <tr key={part.id}>
                          <td>
                            <span className="block text-[11.5px] font-bold">{part.name}</span>
                            {part.addLibraryCover ? (
                              <span className="text-[9.5px] text-accent">+ غلاف مكتبة{part.libraryCoverName ? `: ${part.libraryCoverName}` : ""}</span>
                            ) : null}
                            {part.studentName ? <span className="block text-[9.5px] text-muted">الطالب: {part.studentName}</span> : null}
                          </td>
                          <td className="tabular-nums text-[11px]">
                            {part.fromPage}–{part.toPage}
                          </td>
                          <td className="tabular-nums text-[11px]">{quote.sheets}</td>
                          <td className="text-[11px]">{part.colorMode === "color" ? "ألوان" : "أبيض وأسود"} / {part.duplex ? "وجهين" : "وجه"}</td>
                          <td className="text-[11px]">{quote.bindingLabel}</td>
                          <td className="text-[11px] font-bold text-primary">{money(quote.unitPrice)}</td>
                          <td className="tabular-nums text-[11px]">{part.printCount}</td>
                          <td>
                            <div className="flex gap-1">
                              <Link href={`/books/${book.id}/preview?part=${part.id}`} className="btn btn-xs" title="معاينة">
                                <Eye size={12} />
                              </Link>
                              {isStored(part.storageName) ? (
                                <a href={`/api/pdf/file?kind=part&id=${part.id}&download=1`} className="btn btn-xs" title="تنزيل">
                                  <Download size={12} />
                                </a>
                              ) : null}
                              <form action={addToCart}>
                                <input type="hidden" name="bookId" value={book.id} />
                                <input type="hidden" name="partId" value={part.id} />
                                <input type="hidden" name="quantity" value="1" />
                                <input type="hidden" name="colorMode" value={part.colorMode} />
                                <input type="hidden" name="duplex" value={part.duplex ? "on" : "off"} />
                                <input type="hidden" name="bindingType" value={part.bindingType} />
                                <SubmitButton className="btn btn-xs btn-primary" pendingLabel="…">
                                  <ShoppingBasket size={12} />
                                </SubmitButton>
                              </form>
                              <form action={deletePart}>
                                <input type="hidden" name="id" value={part.id} />
                                <input type="hidden" name="bookId" value={book.id} />
                                <SubmitButton className="btn btn-xs btn-danger" pendingLabel="…">
                                  <Trash2 size={12} />
                                </SubmitButton>
                              </form>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="إضافة جزء يدوياً" subtitle="نطاق صفحات + إعدادات طباعة" icon={<Scissors size={15} />}>
              <form action={savePart} className="grid grid-cols-2 gap-2">
                <input type="hidden" name="bookId" value={book.id} />
                <Field label="اسم الجزء" className="col-span-2">
                  <input name="name" className="input" placeholder={`الجزء ${book.parts.length + 1}`} required />
                </Field>
                <Field label="من صفحة">
                  <input name="fromPage" type="number" min={1} defaultValue={1} className="input" required />
                </Field>
                <Field label="إلى صفحة">
                  <input name="toPage" type="number" min={1} max={book.pageCount} defaultValue={book.pageCount} className="input" required />
                </Field>
                <Field label="نوع الطباعة">
                  <select name="colorMode" className="select" defaultValue={book.isColored ? "color" : "bw"}>
                    <option value="bw">أبيض وأسود</option>
                    <option value="color">ألوان</option>
                  </select>
                </Field>
                <Field label="التجليد">
                  <select name="bindingType" className="select" defaultValue="auto">
                    {BINDING_OPTIONS.map((b) => (
                      <option key={b.key} value={b.key}>{b.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="سعر خاص (اختياري)">
                  <input name="priceOverride" type="number" min={0} step="0.5" className="input" placeholder="0" />
                </Field>
                <Field label="اسم الطالب (اختياري)">
                  <input name="studentName" className="input" placeholder="اسم الطالب" />
                </Field>
                <label className="col-span-1 flex items-center gap-1.5 text-[11px] font-semibold">
                  <input type="checkbox" name="duplex" defaultChecked className="size-4 accent-[var(--primary)]" /> وجهين
                </label>
                <label className="col-span-1 flex items-center gap-1.5 text-[11px] font-semibold">
                  <input type="checkbox" name="addLibraryCover" className="size-4 accent-[var(--primary)]" /> غلاف مكتبة
                </label>
                <Field label="ملاحظات" className="col-span-2">
                  <input name="notes" className="input" placeholder="ملاحظات الطباعة" />
                </Field>
                <div className="col-span-2">
                  <SubmitButton className="btn btn-primary w-full">
                    <Scissors size={14} /> إضافة الجزء
                  </SubmitButton>
                </div>
              </form>
              <p className="mt-2 text-[10px] text-muted">
                لإنتاج ملفات PDF فعلية للأجزاء استخدم محرك التقسيم — سيتم توليد ملف مستقل لكل جزء عند توفر ملف PDF أصلي.
              </p>
            </SectionCard>

            <SectionCard title="تعديل بيانات الكتاب" subtitle="البيانات الوصفية والتعليمية" icon={<FileClock size={15} />}>
              <form action={updateBook} className="grid grid-cols-2 gap-2" id="edit">
                <input type="hidden" name="id" value={book.id} />
                <Field label="اسم الكتاب" className="col-span-2">
                  <input name="title" defaultValue={book.title} className="input" required />
                </Field>
                <Field label="المدرس">
                  <select name="teacherId" defaultValue={book.teacherId ?? ""} className="select">
                    <option value="">بدون</option>
                    {academic.teachers.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="المادة">
                  <select name="subjectId" defaultValue={book.subjectId ?? ""} className="select">
                    <option value="">بدون</option>
                    {academic.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="الصف">
                  <select name="gradeId" defaultValue={book.gradeId ?? ""} className="select">
                    <option value="">بدون</option>
                    {academic.grades.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="عدد الصفحات">
                  <input name="pageCount" type="number" min={1} defaultValue={book.pageCount} className="input" />
                </Field>
                <Field label="العام الدراسي">
                  <input name="academicYear" defaultValue={book.academicYear} className="input" />
                </Field>
                <Field label="الحالة">
                  <select name="status" defaultValue={book.status} className="select">
                    <option value="active">نشط</option>
                    <option value="draft">مسودة</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </Field>
                <Field label="لون الغلاف" className="col-span-2">
                  <div className="flex flex-wrap gap-1.5">
                    {COVER_COLORS.map((c) => (
                      <label key={c} className="cursor-pointer">
                        <input type="radio" name="coverColor" value={c} defaultChecked={book.coverColor === c} className="peer sr-only" />
                        <span className="block size-6 rounded-full border-2 border-transparent peer-checked:border-accent" style={{ background: c }} />
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="ملاحظات الطباعة" className="col-span-2">
                  <textarea name="printingNotes" rows={2} defaultValue={book.printingNotes ?? ""} className="textarea" />
                </Field>
                <div className="col-span-2 flex flex-wrap gap-3">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <input type="checkbox" name="isSolved" defaultChecked={book.isSolved} className="size-4 accent-[var(--primary)]" /> محلول
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <input type="checkbox" name="isColored" defaultChecked={book.isColored} className="size-4 accent-[var(--primary)]" /> ملون
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <input type="checkbox" name="isBooklet" defaultChecked={book.isBooklet} className="size-4 accent-[var(--primary)]" /> Booklet
                  </label>
                </div>
                <div className="col-span-2">
                  <SubmitButton className="btn btn-primary w-full">حفظ التعديلات</SubmitButton>
                </div>
              </form>
            </SectionCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="سجل إصدارات PDF" subtitle="لا تُحذف النسخ القديمة" icon={<FileClock size={15} />}>
              <ul className="space-y-2">
                {versions.map((version) => (
                  <li key={version.id} className="card-soft flex items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold">{version.fileName}</p>
                      <p className="text-[9.5px] text-muted">
                        {number(version.pageCount)} صفحة · {dateTimeAr(version.createdAt)}
                      </p>
                      {version.note ? <p className="text-[9px] text-muted">{version.note}</p> : null}
                    </div>
                    {version.isCurrent ? <Badge tone="good">الحالية</Badge> : <Badge tone="muted">سابقة</Badge>}
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title="سجل الطباعة والمبيعات" subtitle="مرتبط بالكتاب" icon={<Printer size={15} />}>
              <div className="space-y-3">
                <div>
                  <p className="mb-1 text-[10px] font-bold text-muted">عمليات الطباعة</p>
                  {jobs.length === 0 ? (
                    <p className="text-[11px] text-muted">لا توجد عمليات طباعة.</p>
                  ) : (
                    <ul className="space-y-1">
                      {jobs.map((job) => (
                        <li key={job.id} className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="truncate">
                            {job.jobNumber} · {number(job.sheets)} ورق
                          </span>
                          <Badge tone={(PRINT_STATUS[job.status]?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>
                            {PRINT_STATUS[job.status]?.label}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="mb-1 text-[10px] font-bold text-muted">طلبات مرتبطة</p>
                  {related.length === 0 ? (
                    <p className="text-[11px] text-muted">لم يُطلب هذا الكتاب بعد.</p>
                  ) : (
                    <ul className="space-y-1">
                      {related.map((row) => (
                        <li key={row.item.id} className="flex items-center justify-between gap-2 text-[10.5px]">
                          <Link href={`/orders/${row.item.orderId}`} className="truncate font-semibold hover:text-primary">
                            {row.orderNumber} · {row.item.quantity} نسخة
                          </Link>
                          <span className="flex items-center gap-1">
                            <span className="font-bold">{money(row.item.lineTotal)}</span>
                            <Badge tone={(ORDER_STATUS[row.status]?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>
                              {ORDER_STATUS[row.status]?.label}
                            </Badge>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </div>
  );
}
