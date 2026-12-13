import Link from "next/link";
import { BarChart3, Download, FileDown, Printer, TrendingUp, Users, Wallet } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { books, orderItems, subjects } from "@/db/schema";
import PrintButton from "@/components/PrintButton";
import { Badge, PageHeader, Progress, SectionCard, StatCard } from "@/components/ui";
import { getDashboard, getPrintJobs, getSales, getTeacherSales } from "@/server/commerce";
import { ORDER_STATUS, PRINT_STATUS } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [dashboard, teacherSales, salesRows, jobs] = await Promise.all([
    getDashboard(),
    getTeacherSales(),
    getSales(),
    getPrintJobs(),
  ]);

  const subjectRows = await db
    .select({
      subject: subjects.name,
      quantity: orderItems.quantity,
      total: orderItems.lineTotal,
      bookTitle: books.title,
    })
    .from(orderItems)
    .leftJoin(books, eq(orderItems.bookId, books.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id));

  const bySubject = new Map<string, { qty: number; total: number }>();
  for (const row of subjectRows) {
    const key = row.subject ?? "غير محدد";
    const current = bySubject.get(key) ?? { qty: 0, total: 0 };
    current.qty += row.quantity;
    current.total += Number(row.total);
    bySubject.set(key, current);
  }
  const subjectStats = [...bySubject.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 6);
  const maxSubject = Math.max(1, ...subjectStats.map(([, v]) => v.total));
  const maxTeacher = Math.max(1, ...teacherSales.map((t) => t.revenue));
  const maxDay = Math.max(1, ...dashboard.monthSeries.map((d) => d.value));

  const paid = salesRows.reduce((s, r) => s + Number(r.paid), 0);
  const remaining = salesRows.reduce((s, r) => s + Number(r.remaining), 0);
  const exports = [
    ["sales", "المبيعات"],
    ["orders", "الطلبات"],
    ["books", "الكتب"],
    ["teachers", "المدرسون"],
    ["inventory", "حركة المخزون"],
  ] as const;

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="التقارير والإحصائيات"
        title="مركز التقارير"
        subtitle="مبيعات، أرباح، تكاليف خامات، المدرسون والمواد الأكثر طلباً، الطلبات والطباعة والمخزون — مع تصدير فعلي للملفات."
        actions={
          <>
            <PrintButton label="طباعة / PDF" />
            {exports.map(([type, label]) => (
              <a key={type} href={`/api/reports/export?type=${type}`} className="btn btn-xs">
                <FileDown size={12} /> {label}
              </a>
            ))}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
        <StatCard label="مبيعات اليوم" value={money(dashboard.stats.todaySales)} icon={<TrendingUp size={16} />} tone="good" />
        <StatCard label="مبيعات الشهر" value={money(dashboard.stats.monthSales)} icon={<BarChart3 size={16} />} />
        <StatCard label="إجمالي المبيعات" value={money(salesRows.reduce((s, r) => s + Number(r.total), 0))} icon={<Wallet size={16} />} tone="accent" />
        <StatCard label="صافي الربح" value={money(dashboard.stats.monthProfit)} icon={<TrendingUp size={16} />} tone="good" />
        <StatCard label="تكلفة الخامات" value={money(dashboard.stats.monthCost)} icon={<BarChart3 size={16} />} tone="warn" />
        <StatCard label="مدفوعات ومتبقي" value={`${money(paid)} / ${money(remaining)}`} hint="محصّل / آجل" icon={<Wallet size={16} />} tone="bad" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="مبيعات آخر 7 أيام" icon={<TrendingUp size={15} />}>
          <div className="flex h-44 items-end justify-between gap-2">
            {dashboard.monthSeries.map((day, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[9px] font-bold text-muted">{day.value > 0 ? money(day.value) : ""}</span>
                <div
                  className="w-full max-w-10 rounded-t-lg bg-gradient-to-t from-primary/40 to-primary"
                  style={{ height: `${Math.max(3, (day.value / maxDay) * 100)}%` }}
                />
                <span className="text-[10px] text-muted">{day.label}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="المواد الأكثر طلباً" subtitle="حسب قيمة المبيعات" icon={<BarChart3 size={15} />}>
          <ul className="space-y-2">
            {subjectStats.map(([name, stats]) => (
              <li key={name}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">{name}</span>
                  <span className="text-muted">{number(stats.qty)} نسخة · {money(stats.total)}</span>
                </div>
                <div className="mt-1"><Progress value={(stats.total / maxSubject) * 100} /></div>
              </li>
            ))}
            {subjectStats.length === 0 ? <li className="text-[11px] text-muted">لا توجد بيانات مبيعات بعد.</li> : null}
          </ul>
        </SectionCard>

        <SectionCard title="المدرسون الأكثر مبيعاً" icon={<Users size={15} />}>
          <div className="space-y-2">
            {[...teacherSales].sort((a, b) => b.revenue - a.revenue).slice(0, 6).map((teacher) => (
              <div key={teacher.teacherId}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">{teacher.teacherName}</span>
                  <span className="text-muted">{number(teacher.soldCopies)} نسخة · {money(teacher.revenue)}</span>
                </div>
                <div className="mt-1"><Progress value={(teacher.revenue / maxTeacher) * 100} tone="var(--accent)" /></div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="الكتب الأكثر طباعة" subtitle="عداد الطباعة الفعلي" icon={<Printer size={15} />}>
          <div className="space-y-2">
            {dashboard.topBooks.map((row) => (
              <div key={row.book.id} className="flex items-center justify-between gap-2 text-[11px]">
                <Link href={`/books/${row.book.id}`} className="line-clamp-1 font-semibold hover:text-primary">{row.book.title}</Link>
                <span className="shrink-0 text-muted">{row.book.printCount} طباعة</span>
              </div>
            ))}
            {dashboard.topBooks.length === 0 ? <p className="text-[11px] text-muted">لا توجد عمليات.</p> : null}
          </div>
        </SectionCard>

        <SectionCard title="حالات الطلبات" subtitle="مكتملة ومعلقة" icon={<BarChart3 size={15} />}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(ORDER_STATUS).map(([key, value]) => {
              const count = dashboard.pendingOrders.filter((o) => o.status === key).length;
              return (
                <div key={key} className="rounded-xl bg-card2 p-2 text-center">
                  <p className="text-[9.5px] text-muted">{value.label}</p>
                  <p className="text-sm font-extrabold">{number(count)}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
            <Badge tone="warn">{dashboard.stats.pendingOrders} طلب قيد التنفيذ</Badge>
            <Badge tone="info">{number(jobs.filter((j) => j.confirmedAt).length)} طباعة مؤكدة</Badge>
            <Badge tone="bad">{dashboard.stats.lowStock} تنبيه مخزون</Badge>
          </div>
        </SectionCard>

        <SectionCard title="سجل عمليات الطباعة" icon={<Printer size={15} />} action={<Link href="/printing" className="text-[11px] font-bold text-primary">الكل</Link>}>
          <ul className="space-y-1">
            {jobs.slice(0, 6).map((job) => (
              <li key={job.id} className="flex items-center justify-between gap-2 text-[10.5px]">
                <span className="truncate">{job.title}</span>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="text-muted">{dateTimeAr(job.createdAt)}</span>
                  <Badge tone={(PRINT_STATUS[job.status]?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>
                    {PRINT_STATUS[job.status]?.label}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <SectionCard title="تصدير التقارير" subtitle="ملفات CSV متوافقة مع Excel" className="mt-4" icon={<Download size={15} />}>
        <div className="flex flex-wrap gap-2">
          {exports.map(([type, label]) => (
            <a key={type} href={`/api/reports/export?type=${type}`} className="btn btn-xs">
              <Download size={12} /> {label}
            </a>
          ))}
          <PrintButton label="طباعة التقرير كاملاً" />
        </div>
        <p className="mt-2 text-[10px] text-muted">
          التقارير محسوبة من قاعدة البيانات مباشرة: {number(salesRows.length)} فاتورة · {number(jobs.length)} عملية طباعة.
        </p>
      </SectionCard>
    </div>
  );
}
