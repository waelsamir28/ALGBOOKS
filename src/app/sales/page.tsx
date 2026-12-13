import Link from "next/link";
import { Eye, ReceiptText, Search, TrendingDown, Wallet } from "lucide-react";
import { Badge, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { getSales } from "@/server/commerce";
import { SALE_STATUS, PAYMENT_METHOD } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const [{ q, status }, sales] = await Promise.all([searchParams, getSales()]);
  const term = (q ?? "").trim().toLowerCase();
  const filtered = sales.filter((sale) => {
    if (status && sale.status !== status) return false;
    if (!term) return true;
    return sale.invoiceNumber.toLowerCase().includes(term) || sale.customerName.toLowerCase().includes(term);
  });
  const totals = {
    revenue: sales.reduce((s, r) => s + Number(r.total), 0),
    paid: sales.reduce((s, r) => s + Number(r.paid), 0),
    remaining: sales.reduce((s, r) => s + Number(r.remaining), 0),
    cost: sales.reduce((s, r) => s + Number(r.cost), 0),
  };

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="المبيعات والفواتير"
        title="الفواتير والمدفوعات"
        subtitle="كل فاتورة تحتفظ بأسعارها التاريخية — تعديل التسعير لاحقاً لا يغيّر الفواتير القديمة."
        actions={
          <form action="/sales" className="relative">
            <Search size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={q} className="input !w-56 pr-8" placeholder="رقم الفاتورة / العميل" />
          </form>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي المبيعات" value={money(totals.revenue)} icon={<ReceiptText size={16} />} />
        <StatCard label="المحصّل" value={money(totals.paid)} tone="good" icon={<Wallet size={16} />} />
        <StatCard label="المتبقي (آجل)" value={money(totals.remaining)} tone="bad" icon={<TrendingDown size={16} />} />
        <StatCard label="تكلفة البضاعة" value={money(totals.cost)} tone="warn" icon={<ReceiptText size={16} />} />
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        <Link href="/sales" className={`btn btn-xs ${!status ? "btn-primary" : ""}`}>الكل</Link>
        {Object.entries(SALE_STATUS).map(([key, value]) => (
          <Link key={key} href={`/sales?status=${key}`} className={`btn btn-xs ${status === key ? "btn-primary" : ""}`}>
            {value.label}
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<ReceiptText size={32} />} title="لا توجد فواتير" description="أكّد بيعاً من سلة الطلبات لإصدار أول فاتورة." />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>الفاتورة</th>
                <th>التاريخ</th>
                <th>العميل</th>
                <th>الإجمالي</th>
                <th>المدفوع</th>
                <th>المتبقي</th>
                <th>الدفع</th>
                <th>الحالة</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sale) => (
                <tr key={sale.id}>
                  <td className="text-[11px] font-bold">{sale.invoiceNumber}</td>
                  <td className="text-[9.5px] text-muted">{dateTimeAr(sale.createdAt)}</td>
                  <td className="text-[11px]">{sale.customerName}</td>
                  <td className="text-[11px] font-bold">{money(sale.total)}</td>
                  <td className="text-[11px] text-[var(--good)]">{money(sale.paid)}</td>
                  <td className={`text-[11px] ${Number(sale.remaining) > 0 ? "text-[var(--bad)]" : "text-muted"}`}>{money(sale.remaining)}</td>
                  <td className="text-[10px]">{PAYMENT_METHOD[sale.paymentMethod]}</td>
                  <td>
                    <Badge tone={(SALE_STATUS[sale.status]?.tone as "good" | "warn" | "bad") ?? "muted"}>{SALE_STATUS[sale.status]?.label}</Badge>
                  </td>
                  <td>
                    <Link href={`/sales/${sale.id}`} className="btn btn-xs"><Eye size={12} /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[10px] text-muted">عدد الفواتير المعروضة: {number(filtered.length)}</p>
    </div>
  );
}
