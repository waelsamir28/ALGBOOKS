import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowRight, CheckCircle2, FileText, Printer, ReceiptText } from "lucide-react";
import { db } from "@/db";
import { printJobs, sales } from "@/db/schema";
import SubmitButton from "@/components/SubmitButton";
import { Badge, Field, PageHeader, SectionCard, StatCard } from "@/components/ui";
import { getOrder } from "@/server/commerce";
import { recordPayment, setPrintJobStatus, updateOrderStatus } from "@/server/actions/commerce";
import { ORDER_STATUS, PAYMENT_METHOD, PRINT_STATUS, SALE_STATUS } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: number }> }) {
  const { id } = await params;
  const order = await getOrder(Number(id));
  if (!order) notFound();

  const [sale] = await db.select().from(sales).where(eq(sales.orderId, order.id)).limit(1);
  const jobs = await db.select().from(printJobs).where(eq(printJobs.orderId, order.id));
  const state = ORDER_STATUS[order.status];
  const remaining = Number(order.total) - Number(order.paid);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow={`طلب ${order.orderNumber} · ${dateTimeAr(order.createdAt)}`}
        title={order.studentName}
        subtitle={`${order.items.length} صنف · ${number(order.items.reduce((s, i) => s + i.sheets * i.quantity, 0))} ورقة · ${order.studentPhone ?? "بدون هاتف"}`}
        actions={
          <>
            <Badge tone={(state?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>{state?.label}</Badge>
            {sale ? (
              <Link href={`/sales/${sale.id}`} className="btn btn-primary">
                <ReceiptText size={14} /> الفاتورة {sale.invoiceNumber}
              </Link>
            ) : null}
            <Link href="/orders" className="btn"><ArrowRight size={14} /> الطلبات</Link>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي الطلب" value={money(order.total)} icon={<ReceiptText size={16} />} />
        <StatCard label="المدفوع" value={money(order.paid)} tone="good" icon={<CheckCircle2 size={16} />} />
        <StatCard label="المتبقي" value={money(remaining)} tone={remaining > 0 ? "bad" : "muted"} icon={<ReceiptText size={16} />} />
        <StatCard label="عمليات الطباعة" value={number(jobs.length)} tone="accent" icon={<Printer size={16} />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <SectionCard title="أصناف الطلب" subtitle="أسعار وتكاليف مثبتة وقت البيع" icon={<FileText size={15} />}>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>المدرس</th>
                    <th>صفحات</th>
                    <th>ورق</th>
                    <th>الطباعة</th>
                    <th>الكمية</th>
                    <th>سعر الوحدة</th>
                    <th>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="text-[11px] font-semibold">{item.title}</td>
                      <td className="text-[10.5px]">{item.teacherName ?? "—"}</td>
                      <td className="tabular-nums text-[11px]">{item.pages}</td>
                      <td className="tabular-nums text-[11px]">{item.sheets}</td>
                      <td className="text-[10px]">{item.colorMode === "color" ? "ألوان" : "أبيض وأسود"} / {item.duplex ? "وجهين" : "وجه"}</td>
                      <td className="tabular-nums text-[11px]">{item.quantity}</td>
                      <td className="text-[11px]">{money(item.unitPrice)}</td>
                      <td className="text-[11px] font-bold text-primary">{money(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-3 space-y-1 text-[11.5px]">
              <div className="flex justify-between"><dt className="text-muted">الإجمالي قبل الخصم</dt><dd className="font-bold">{money(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">الخصومات</dt><dd className="font-bold text-[var(--good)]">- {money(order.discount)}</dd></div>
              <div className="flex justify-between border-t border-line pt-1"><dt className="font-bold text-primary">الإجمالي</dt><dd className="font-extrabold text-primary">{money(order.total)}</dd></div>
              {order.notes ? <p className="rounded-lg bg-card2 p-2 text-[10.5px] text-muted">ملاحظات: {order.notes}</p> : null}
            </dl>
          </SectionCard>

          <SectionCard title="عمليات الطباعة المرتبطة" subtitle="التأكيد اليدوي يحدّث العدادات والمخزون" icon={<Printer size={15} />}>
            {jobs.length === 0 ? (
              <p className="text-[11px] text-muted">لا توجد عمليات طباعة مرتبطة بهذا الطلب.</p>
            ) : (
              <div className="space-y-2">
                {jobs.map((job) => (
                  <div key={job.id} className="card-soft flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold">{job.title}</p>
                      <p className="text-[9.5px] text-muted">
                        {job.jobNumber} · {number(job.sheets)} ورق × {job.copies} · {job.printerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge tone={(PRINT_STATUS[job.status]?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>
                        {PRINT_STATUS[job.status]?.label}
                      </Badge>
                      {job.bookId ? (
                        <Link href={`/books/${job.bookId}/preview${job.partId ? `?part=${job.partId}` : ""}`} className="btn btn-xs">فتح</Link>
                      ) : null}
                      {!job.confirmedAt ? (
                        <form action={setPrintJobStatus}>
                          <input type="hidden" name="id" value={job.id} />
                          <input type="hidden" name="status" value="confirmed" />
                          <SubmitButton className="btn btn-xs btn-accent" pendingLabel="…">تمت الطباعة</SubmitButton>
                        </form>
                      ) : (
                        <span className="text-[9.5px] text-[var(--good)]">مؤكدة {dateTimeAr(job.confirmedAt)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-3">
          <SectionCard title="حالة الطلب" subtitle="تحديث سير العمل" icon={<CheckCircle2 size={15} />}>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(ORDER_STATUS).map(([key, value]) => (
                <form key={key} action={updateOrderStatus}>
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value={key} />
                  <SubmitButton
                    className={`btn btn-xs w-full ${order.status === key ? "btn-primary" : ""}`}
                    pendingLabel="…"
                  >
                    {value.label}
                  </SubmitButton>
                </form>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="بيانات الفاتورة" icon={<ReceiptText size={15} />}>
            {sale ? (
              <dl className="space-y-1.5 text-[11px]">
                <div className="flex justify-between"><dt className="text-muted">رقم الفاتورة</dt><dd className="font-bold">{sale.invoiceNumber}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">طريقة الدفع</dt><dd>{PAYMENT_METHOD[sale.paymentMethod]}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">الحالة</dt><dd>
                  <Badge tone={(SALE_STATUS[sale.status]?.tone as "good" | "warn" | "bad") ?? "muted"}>{SALE_STATUS[sale.status]?.label}</Badge>
                </dd></div>
                <div className="flex justify-between"><dt className="text-muted">مدفوع</dt><dd className="font-bold text-[var(--good)]">{money(sale.paid)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">متبقي</dt><dd className="font-bold text-[var(--bad)]">{money(sale.remaining)}</dd></div>
              </dl>
            ) : (
              <p className="text-[11px] text-muted">لا توجد فاتورة مرتبطة.</p>
            )}
          </SectionCard>

          {sale && Number(sale.remaining) > 0 ? (
            <SectionCard title="تسجيل دفعة" subtitle="المدفوعات والمتبقي" icon={<ReceiptText size={15} />}>
              <form action={recordPayment} className="space-y-2">
                <input type="hidden" name="saleId" value={sale.id} />
                <Field label="المبلغ">
                  <input name="amount" type="number" min={1} step="0.5" max={Number(sale.remaining)} defaultValue={Number(sale.remaining)} className="input" />
                </Field>
                <Field label="طريقة الدفع">
                  <select name="method" className="select">
                    {Object.entries(PAYMENT_METHOD).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </Field>
                <SubmitButton className="btn btn-accent w-full" pendingLabel="…">تسجيل الدفعة</SubmitButton>
              </form>
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
