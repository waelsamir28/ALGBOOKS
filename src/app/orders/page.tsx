import Link from "next/link";
import { ClipboardList, Eye, Search } from "lucide-react";
import { Badge, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { getOrders } from "@/server/commerce";
import { getSettings } from "@/server/data";
import { ORDER_STATUS } from "@/lib/constants";
import { updateOrderStatus } from "@/server/actions/commerce";
import SubmitButton from "@/components/SubmitButton";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

const FLOW = ["new", "processing", "ready", "printing", "completed", "delivered"];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }, orders, settings] = await Promise.all([searchParams, getOrders(), getSettings()]);
  const term = (q ?? "").trim().toLowerCase();
  const filtered = orders.filter((order) => {
    if (status && order.status !== status) return false;
    if (!term) return true;
    return (
      order.orderNumber.toLowerCase().includes(term) ||
      order.studentName.toLowerCase().includes(term) ||
      (order.studentPhone ?? "").includes(term) ||
      order.items.some((i) => i.title.toLowerCase().includes(term))
    );
  });

  const totals = {
    all: orders.length,
    open: orders.filter((o) => ["new", "processing", "ready", "printing"].includes(o.status)).length,
    completed: orders.filter((o) => ["completed", "delivered"].includes(o.status)).length,
    value: orders.reduce((s, o) => s + Number(o.total), 0),
  };

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="الطلبات"
        title="إدارة الطلبات"
        subtitle={`طلبات الطلاب وحالاتها من الإنشاء حتى التسليم — ${settings.libraryName}`}
        actions={
          <>
            <form action="/orders" className="relative">
              <Search size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input name="q" defaultValue={q} className="input !w-56 pr-8" placeholder="رقم الطلب / الطالب / الكتاب" />
            </form>
            <Link href="/basket" className="btn btn-primary">سلة الطلبات</Link>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي الطلبات" value={number(totals.all)} icon={<ClipboardList size={16} />} />
        <StatCard label="قيد التنفيذ" value={number(totals.open)} tone="warn" icon={<ClipboardList size={16} />} />
        <StatCard label="مكتملة / مسلّمة" value={number(totals.completed)} tone="good" icon={<ClipboardList size={16} />} />
        <StatCard label="قيمة الطلبات" value={money(totals.value)} tone="accent" icon={<ClipboardList size={16} />} />
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        <Link href="/orders" className={`btn btn-xs ${!status ? "btn-primary" : ""}`}>الكل</Link>
        {Object.entries(ORDER_STATUS).map(([key, value]) => (
          <Link key={key} href={`/orders?status=${key}`} className={`btn btn-xs ${status === key ? "btn-primary" : ""}`}>
            {value.label}
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد طلبات"
          description="أنشئ طلباً جديداً من سلة الطلبات بعد إضافة كتب أو أجزاء."
          action={<Link href="/library" className="btn btn-primary btn-xs">تصفح المكتبة</Link>}
        />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>الطالب</th>
                <th>الأصناف</th>
                <th>الإجمالي</th>
                <th>المدفوع</th>
                <th>المتبقي</th>
                <th>الحالة</th>
                <th>التاريخ</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => {
                const state = ORDER_STATUS[order.status];
                const nextStatus = FLOW[FLOW.indexOf(order.status) + 1];
                return (
                  <tr key={order.id}>
                    <td className="text-[11px] font-bold">{order.orderNumber}</td>
                    <td>
                      <Link href={`/orders/${order.id}`} className="text-[11.5px] font-bold hover:text-primary">{order.studentName}</Link>
                      <span className="block text-[9.5px] text-muted" dir="ltr">{order.studentPhone ?? ""}</span>
                    </td>
                    <td className="text-[10.5px]">
                      {order.items.length} صنف
                      <span className="block text-[9.5px] text-muted">
                        {order.items.reduce((s, i) => s + i.sheets * i.quantity, 0)} ورقة
                      </span>
                    </td>
                    <td className="text-[11px] font-bold">{money(order.total)}</td>
                    <td className="text-[11px] text-[var(--good)]">{money(order.paid)}</td>
                    <td className={`text-[11px] ${Number(order.total) - Number(order.paid) > 0 ? "text-[var(--bad)]" : "text-muted"}`}>
                      {money(Number(order.total) - Number(order.paid))}
                    </td>
                    <td>
                      <Badge tone={(state?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>{state?.label}</Badge>
                    </td>
                    <td className="text-[9.5px] text-muted">{dateTimeAr(order.createdAt)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Link href={`/orders/${order.id}`} className="btn btn-xs" title="تفاصيل"><Eye size={12} /></Link>
                        {nextStatus && order.status !== "cancelled" ? (
                          <form action={updateOrderStatus}>
                            <input type="hidden" name="id" value={order.id} />
                            <input type="hidden" name="status" value={nextStatus} />
                            <SubmitButton className="btn btn-xs btn-primary" pendingLabel="…">
                              {ORDER_STATUS[nextStatus]?.label}
                            </SubmitButton>
                          </form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
