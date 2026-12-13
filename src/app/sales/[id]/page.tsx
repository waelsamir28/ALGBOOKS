import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { orderItems, orders, payments, sales } from "@/db/schema";
import PrintButton from "@/components/PrintButton";
import { Badge } from "@/components/ui";
import { getSettings } from "@/server/data";
import { PAYMENT_METHOD, SALE_STATUS } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InvoicePage({ params }: { params: Promise<{ id: number }> }) {
  const { id } = await params;
  const [sale] = await db.select().from(sales).where(eq(sales.id, Number(id))).limit(1);
  if (!sale) notFound();
  const [settings, items, paymentRows] = await Promise.all([
    getSettings(),
    sale.orderId
      ? db.select().from(orderItems).where(eq(orderItems.orderId, sale.orderId))
      : Promise.resolve([]),
    db.select().from(payments).where(eq(payments.saleId, sale.id)),
  ]);
  const [order] = sale.orderId
    ? await db.select().from(orders).where(eq(orders.id, sale.orderId)).limit(1)
    : [undefined];

  return (
    <div className="fade-in mx-auto max-w-4xl">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-accent">فاتورة ضريبية / مبيعات</p>
          <h1 className="text-xl font-extrabold">{sale.invoiceNumber}</h1>
        </div>
        <div className="flex gap-2">
          <PrintButton />
          {sale.orderId ? (
            <Link href={`/orders/${sale.orderId}`} className="btn">تفاصيل الطلب <ArrowRight size={14} /></Link>
          ) : null}
          <Link href="/sales" className="btn">الفواتير</Link>
        </div>
      </div>

      <div className="card print-area p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="text-lg font-black text-primary">{settings.libraryName}</h2>
            <p className="text-[11px] text-muted">خدمات طباعة وتجهيز المذكرات التعليمية</p>
            <p className="text-[11px] text-muted" dir="ltr">{settings.libraryPhone}</p>
            <p className="text-[10px] text-muted">العام الدراسي {settings.academicYear}</p>
          </div>
          <div className="text-left">
            <p className="text-xs font-bold">فاتورة مبيعات</p>
            <p className="text-[11px]">{sale.invoiceNumber}</p>
            <p className="text-[10px] text-muted">{dateTimeAr(sale.createdAt)}</p>
            <div className="mt-1 flex justify-end">
              <Badge tone={(SALE_STATUS[sale.status]?.tone as "good" | "warn" | "bad") ?? "muted"}>{SALE_STATUS[sale.status]?.label}</Badge>
            </div>
          </div>
        </div>

        <div className="grid gap-2 border-b border-line py-3 text-[11px] sm:grid-cols-3">
          <p><span className="text-muted">العميل: </span><strong>{sale.customerName}</strong></p>
          {order ? <p><span className="text-muted">الطلب: </span><strong>{order.orderNumber}</strong></p> : null}
          <p><span className="text-muted">طريقة الدفع: </span><strong>{PAYMENT_METHOD[sale.paymentMethod]}</strong></p>
        </div>

        <div className="table-wrap my-3">
          <table className="data">
            <thead>
              <tr>
                <th>#</th>
                <th>الصنف</th>
                <th>الصفحات</th>
                <th>الورق</th>
                <th>الكمية</th>
                <th>سعر الوحدة</th>
                <th>الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td className="text-[10px]">{index + 1}</td>
                  <td className="text-[11px]">{item.title}</td>
                  <td className="tabular-nums text-[10px]">{number(item.pages)}</td>
                  <td className="tabular-nums text-[10px]">{number(item.sheets)}</td>
                  <td className="tabular-nums text-[10px]">{item.quantity}</td>
                  <td className="text-[10px]">{money(item.unitPrice)}</td>
                  <td className="text-[11px] font-bold">{money(item.lineTotal)}</td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr><td colSpan={7} className="py-4 text-center text-[11px] text-muted">لا توجد أصناف مسجلة لهذه الفاتورة.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
          <div className="w-full max-w-xs space-y-1 text-[11px]">
            {paymentRows.map((payment) => (
              <p key={payment.id} className="flex justify-between border-b border-line pb-1">
                <span className="text-muted">دفعة {dateTimeAr(payment.paidAt)}</span>
                <span className="font-bold">{money(payment.amount)}</span>
              </p>
            ))}
          </div>
          <dl className="w-full max-w-xs space-y-1 text-[11.5px]">
            <div className="flex justify-between"><dt className="text-muted">الإجمالي</dt><dd className="font-bold">{money(sale.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">الخصم</dt><dd className="font-bold text-[var(--good)]">- {money(sale.discount)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">المدفوع</dt><dd className="font-bold text-[var(--good)]">{money(sale.paid)}</dd></div>
            <div className="flex justify-between border-t border-line pt-1"><dt className="font-bold text-[var(--bad)]">المتبقي</dt><dd className="font-extrabold text-[var(--bad)]">{money(sale.remaining)}</dd></div>
          </dl>
        </div>

        <div className="mt-6 flex items-end justify-between border-t border-line pt-3 text-[9.5px] text-muted">
          <span>شكراً لتعاملكم مع {settings.libraryName} — الدعم الفني {settings.libraryPhone}</span>
          <span className="text-center">
            <span className="mb-6 block">التوقيع</span>
            ......................
          </span>
          <span>ALG-BOOKS · {sale.invoiceNumber}</span>
        </div>
      </div>
    </div>
  );
}
