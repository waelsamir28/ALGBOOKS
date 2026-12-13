import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Boxes,
  ClipboardList,
  Layers3,
  Printer,
  ReceiptText,
  ShoppingBasket,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import BookCover from "@/components/BookCover";
import DashboardBanner from "@/components/DashboardBanner";
import { Badge, Card, PageHeader, Progress, SectionCard, StatCard } from "@/components/ui";
import { getDashboard } from "@/server/commerce";
import { getSettings } from "@/server/data";
import { ORDER_STATUS, PRINT_STATUS, DEVELOPER, SUPPORT_PHONE } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

const TONE = { good: "good", warn: "warn", bad: "bad", info: "info", muted: "muted" } as const;

export default async function DashboardPage() {
  const [data, settings] = await Promise.all([getDashboard(), getSettings()]);
  const { stats } = data;
  const maxSale = Math.max(1, ...data.monthSeries.map((d) => d.value));

  return (
    <div className="fade-in">
      {settings.showBanner !== "0" ? (
        <DashboardBanner
          title={settings.bannerTitle || "كل مذكراتك في مكان واحد"}
          subtitle={settings.bannerSubtitle}
          libraryName={settings.libraryName}
          academicYear={settings.academicYear}
        />
      ) : null}

      <PageHeader
        eyebrow={`${settings.libraryName} · ${settings.academicYear}`}
        title="لوحة التحكم"
        subtitle="نظرة شاملة على المكتبة والطلبات والطباعة والمخزون — محدّثة لحظياً من قاعدة البيانات."
        actions={
          <>
            <Link href="/library?import=1" className="btn btn-primary">
              <BookOpen size={15} /> إضافة كتاب
            </Link>
            <Link href="/basket" className="btn btn-accent">
              <ShoppingBasket size={15} /> فتح سلة الطلبات
            </Link>
            <Link href="/reports" className="btn">
              تقرير اليوم <ArrowLeft size={14} />
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        <StatCard label="إجمالي الكتب" value={number(stats.books)} hint={`${stats.parts} جزء`} icon={<BookOpen size={16} />} />
        <StatCard label="أجزاء الكتب" value={number(stats.parts)} hint="أجزاء مفعّلة" icon={<Layers3 size={16} />} tone="primary" />
        <StatCard label="مبيعات اليوم" value={money(stats.todaySales)} hint="فواتير اليوم" icon={<TrendingUp size={16} />} tone="good" />
        <StatCard label="طلبات اليوم" value={number(stats.todayOrders)} hint={`${stats.pendingOrders} قيد التنفيذ`} icon={<ClipboardList size={16} />} tone="accent" />
        <StatCard label="عمليات الطباعة" value={number(stats.todayPrints)} hint="اليوم" icon={<Printer size={16} />} />
        <StatCard label="مبيعات الشهر" value={money(stats.monthSales)} hint="الشهر الحالي" icon={<ReceiptText size={16} />} tone="good" />
        <StatCard label="تكلفة الخامات" value={money(stats.monthCost)} hint="خلال الشهر" icon={<Boxes size={16} />} tone="warn" />
        <StatCard label="صافي الربح" value={money(stats.monthProfit)} hint="بعد الخامات" icon={<Sparkles size={16} />} tone="accent" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard
          title="مبيعات آخر 7 أيام"
          subtitle="إجمالي الفواتير المسجلة يومياً"
          className="xl:col-span-2"
          icon={<TrendingUp size={16} />}
          action={<span className="badge badge-info">{money(data.monthSeries.reduce((s, d) => s + d.value, 0))}</span>}
        >
          <div className="flex h-40 items-end justify-between gap-3 px-1">
            {data.monthSeries.map((day, i) => (
              <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[9px] font-bold text-muted opacity-0 transition group-hover:opacity-100">{money(day.value)}</span>
                <div
                  className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-[color-mix(in_srgb,var(--primary)_45%,transparent)] to-primary transition-all group-hover:from-accent group-hover:to-accent"
                  style={{ height: `${Math.max(4, (day.value / maxSale) * 100)}%` }}
                  title={`${day.label}: ${money(day.value)}`}
                />
                <span className="text-[10px] text-muted">{day.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
            <MiniStat label="طلبات معلقة" value={number(stats.pendingOrders)} />
            <MiniStat label="كتب مفضلة" value={number(data.favorites.length)} />
            <MiniStat label="تنبيهات مخزون" value={number(stats.lowStock)} tone="bad" />
            <MiniStat label="عملاء هذا الشهر" value={number(new Set(data.sales.map((s) => s.customerName)).size)} />
          </div>
        </SectionCard>

        <SectionCard title="الأكثر طلباً في الموسم" subtitle="حسب كميات الطلبات" icon={<TrendingUp size={16} />}>
          {data.topBooks.length === 0 ? (
            <p className="text-xs text-muted">لا توجد مبيعات مسجلة بعد.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.topBooks.map((row, i) => (
                <li key={row.book.id} className="flex items-center gap-2">
                  <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-primary-soft text-[11px] font-extrabold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/books/${row.book.id}`} className="line-clamp-1 text-[11.5px] font-bold hover:text-primary">
                      {row.book.title}
                    </Link>
                    <Progress value={(row.count / (data.topBooks[0]?.count || 1)) * 100} />
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-muted">{number(row.count)} نسخة</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard
          title="الطلبات قيد التجهيز"
          subtitle="تابع الطلبات المفتوحة"
          icon={<ClipboardList size={16} />}
          action={<Link href="/orders" className="text-[11px] font-bold text-primary">عرض الكل</Link>}
        >
          {data.pendingOrders.length === 0 ? (
            <p className="text-xs text-muted">لا توجد طلبات معلقة.</p>
          ) : (
            <ul className="space-y-2">
              {data.pendingOrders.map((order) => {
                const status = ORDER_STATUS[order.status];
                return (
                  <li key={order.id} className="card-soft flex items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <Link href={`/orders/${order.id}`} className="block truncate text-[11.5px] font-bold hover:text-primary">
                        {order.studentName}
                      </Link>
                      <p className="text-[9.5px] text-muted">
                        {order.orderNumber} · {dateTimeAr(order.createdAt)}
                      </p>
                    </div>
                    <div className="text-left">
                      <Badge tone={TONE[status?.tone as keyof typeof TONE] ?? "muted"}>{status?.label}</Badge>
                      <p className="mt-1 text-[10px] font-bold">{money(order.total)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="أحدث عمليات الطباعة"
          subtitle="مركز الطباعة"
          icon={<Printer size={16} />}
          action={<Link href="/printing" className="text-[11px] font-bold text-primary">عرض الكل</Link>}
        >
          <ul className="space-y-2">
            {data.recentJobs.map((job) => {
              const status = PRINT_STATUS[job.status];
              return (
                <li key={job.id} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-none last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-bold">{job.title}</p>
                    <p className="text-[9.5px] text-muted">
                      {job.jobNumber} · {number(job.pages)} صفحة · {number(job.sheets)} ورق
                    </p>
                  </div>
                  <Badge tone={TONE[status?.tone as keyof typeof TONE] ?? "muted"}>{status?.label}</Badge>
                </li>
              );
            })}
            {data.recentJobs.length === 0 ? <p className="text-xs text-muted">لا توجد عمليات طباعة.</p> : null}
          </ul>
        </SectionCard>

        <SectionCard
          title="تنبيهات نقص المخزون"
          subtitle="خامات وصلت للحد الأدنى"
          icon={<AlertTriangle size={16} />}
          action={<Link href="/inventory" className="text-[11px] font-bold text-primary">المخزون</Link>}
        >
          {data.lowStock.length === 0 ? (
            <p className="text-xs text-muted">المخزون في وضع جيد — لا توجد تنبيهات.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.lowStock.map((material) => (
                <li key={material.id}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold">{material.name}</span>
                    <span className="text-[var(--bad)]">
                      {number(material.quantity)} / {number(material.minQuantity)} {material.unit}
                    </span>
                  </div>
                  <div className="mt-1">
                    <Progress
                      value={(Number(material.quantity) / Math.max(1, Number(material.minQuantity))) * 100}
                      tone="var(--bad)"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard title="الكتب المضافة حديثاً" subtitle="آخر إضافات المكتبة" icon={<BookOpen size={16} />}>
          <div className="grid grid-cols-4 gap-2">
            {data.newBooks.map((book) => (
              <Link key={book.id} href={`/books/${book.id}`} className="group">
                <BookCover
                  compact
                  title={book.title}
                  teacher={book.teacherName}
                  isSolved={book.isSolved}
                  isColored={book.isColored}
                  color={book.coverColor}
                  pages={book.pageCount}
                />
                <p className="mt-1 line-clamp-1 text-[10px] font-bold group-hover:text-primary">{book.title}</p>
              </Link>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="اختصارات العمليات السريعة" subtitle="كل المهام من مكان واحد" icon={<Sparkles size={16} />}>
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: "/library?import=1", label: "استيراد PDF", icon: BookOpen },
              { href: "/splitter", label: "تقسيم كتاب", icon: Layers3 },
              { href: "/basket", label: "سلة الطلبات", icon: ShoppingBasket },
              { href: "/orders", label: "الطلبات", icon: ClipboardList },
              { href: "/printing", label: "مركز الطباعة", icon: Printer },
              { href: "/sales", label: "المبيعات والفواتير", icon: ReceiptText },
              { href: "/inventory", label: "المخزون والخامات", icon: Boxes },
              { href: "/teachers", label: "المدرسون", icon: Users },
            ].map((action) => (
              <Link key={action.href} href={action.href} className="card-soft flex items-center gap-2 px-2.5 py-2 text-[11px] font-bold transition hover:border-primary hover:text-primary">
                <action.icon size={15} className="text-primary" />
                {action.label}
              </Link>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="سجل النشاط" subtitle="آخر العمليات داخل النظام" icon={<Sparkles size={16} />}>
          <ul className="space-y-2.5">
            {data.logs.map((log) => (
              <li key={log.id} className="flex gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold">{log.action}</p>
                  <p className="truncate text-[9.5px] text-muted">{log.details ?? "—"}</p>
                  <p className="text-[9px] text-muted/70">{dateTimeAr(log.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <Card className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-muted">
          <Sparkles size={15} className="text-accent" />
          <span>
            <strong className="text-ink">{settings.libraryName}</strong> — تطوير {DEVELOPER} · الدعم الفني{" "}
            <span dir="ltr">{SUPPORT_PHONE}</span>
          </span>
        </div>
        <div className="flex gap-2">
          <Link href="/settings" className="btn btn-xs">الإعدادات</Link>
          <Link href="/favorites" className="btn btn-xs">المفضلة</Link>
        </div>
      </Card>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className="rounded-xl bg-card2 px-2 py-1.5 text-center">
      <p className="text-[9.5px] text-muted">{label}</p>
      <p className={`text-[12px] font-extrabold ${tone === "bad" ? "text-[var(--bad)]" : ""}`}>{value}</p>
    </div>
  );
}
