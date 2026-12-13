import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  MonitorCheck,
  Printer,
  XCircle,
} from "lucide-react";
import SubmitButton from "@/components/SubmitButton";
import PrintJobForm from "@/components/printing/PrintJobForm";
import { Badge, PageHeader, SectionCard, StatCard } from "@/components/ui";
import { getBooks, getSettings } from "@/server/data";
import { getPrintJobs } from "@/server/commerce";
import { db } from "@/db";
import { printers as printersTable } from "@/db/schema";
import { setPrintJobStatus } from "@/server/actions/commerce";
import { PRINT_STATUS } from "@/lib/constants";
import { isStored } from "@/server/storage";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

function nextActions(status: string) {
  switch (status) {
    case "prepared":
      return [{ status: "opened", label: "فُتح في Foxit", cls: "btn btn-xs" }];
    case "opened":
      return [{ status: "printing", label: "بدأت الطباعة", cls: "btn btn-xs" }];
    case "printing":
      return [{ status: "confirmed", label: "تمت الطباعة", cls: "btn btn-xs btn-accent" }];
    case "confirmed":
      return [{ status: "completed", label: "إكمال العملية", cls: "btn btn-xs btn-primary" }];
    default:
      return [];
  }
}

export default async function PrintingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ status }, jobs, books, settings] = await Promise.all([
    searchParams,
    getPrintJobs(),
    getBooks({ includeArchived: true }),
    getSettings(),
  ]);
  const printerRows = await db.select().from(printersTable);
  const filtered = status ? jobs.filter((j) => j.status === status) : jobs;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayJobs = jobs.filter((j) => new Date(j.createdAt) >= today);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="مركز الطباعة"
        title="الطباعة و Foxit"
        subtitle="تجهيز عمليات الطباعة، فتح الملفات، وتسجيل النتيجة يدوياً. فتح الملف في Foxit لا يعني اكتمال الطباعة — التأكيد اليدوي هو المصدر الموثوق."
        actions={
          <>
            <span className="badge badge-muted" dir="ltr">Foxit: {settings.foxitPath}</span>
            <Link href="/orders" className="btn">الطلبات</Link>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="عمليات اليوم" value={number(todayJobs.length)} icon={<Printer size={16} />} />
        <StatCard label="قيد الطباعة" value={number(jobs.filter((j) => j.status === "printing").length)} icon={<MonitorCheck size={16} />} tone="warn" />
        <StatCard label="تم تأكيدها" value={number(jobs.filter((j) => j.confirmedAt).length)} icon={<CheckCircle2 size={16} />} tone="good" />
        <StatCard label="فاشلة / ملغاة" value={number(jobs.filter((j) => ["failed", "cancelled"].includes(j.status)).length)} icon={<XCircle size={16} />} tone="bad" />
      </div>

      <SectionCard title="تجهيز عملية طباعة جديدة" subtitle="حساب الورق والتكلفة تلقائياً" icon={<Printer size={15} />} className="mb-4">
        <PrintJobForm
          books={books.map((b) => ({
            id: b.id,
            title: b.title,
            pageCount: b.pageCount,
            isColored: b.isColored,
            parts: b.parts.map((p) => ({ id: p.id, name: p.name, pages: p.toPage - p.fromPage + 1 })),
          }))}
          printers={printerRows.map((p) => ({ id: p.id, name: p.name, isDefault: p.isDefault }))}
          defaultPrinter={settings.defaultPrinter}
        />
      </SectionCard>

      <SectionCard
        title="سجل عمليات الطباعة"
        subtitle="مراجعة وربط المهام — لا تُحتسب العملية إلا بعد التأكيد"
        icon={<FileText size={15} />}
        action={
          <div className="flex flex-wrap gap-1">
            <Link href="/printing" className={`btn btn-xs ${!status ? "btn-primary" : ""}`}>الكل</Link>
            {Object.entries(PRINT_STATUS).map(([key, value]) => (
              <Link key={key} href={`/printing?status=${key}`} className={`btn btn-xs ${status === key ? "btn-primary" : ""}`}>
                {value.label}
              </Link>
            ))}
          </div>
        }
      >
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>العملية</th>
                <th>الكتاب / الجزء</th>
                <th>الطابعة</th>
                <th>الصفحات</th>
                <th>الورق × نسخ</th>
                <th>التكلفة</th>
                <th>الحالة</th>
                <th>التوقيت</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => {
                const printStatus = PRINT_STATUS[job.status];
                return (
                  <tr key={job.id}>
                    <td className="text-[11px] font-bold">{job.jobNumber}</td>
                    <td>
                      <span className="line-clamp-1 text-[11px] font-semibold">{job.title}</span>
                      <span className="text-[9.5px] text-muted">
                        {job.colorMode === "color" ? "ألوان" : "أبيض وأسود"} · {job.duplex ? "وجهين" : "وجه واحد"}
                      </span>
                    </td>
                    <td className="text-[10.5px]">{job.printerName}</td>
                    <td className="tabular-nums text-[11px]">{number(job.pages)}</td>
                    <td className="tabular-nums text-[11px]">{number(job.sheets)} × {job.copies}</td>
                    <td className="text-[11px] font-bold">{money(job.cost)}</td>
                    <td>
                      <Badge tone={(printStatus?.tone as "good" | "warn" | "bad" | "info" | "muted") ?? "muted"}>
                        {printStatus?.label ?? job.status}
                      </Badge>
                      {job.orderId ? (
                        <Link href={`/orders/${job.orderId}`} className="mt-1 block text-[9.5px] text-primary">مرتبط بطلب ↗</Link>
                      ) : null}
                    </td>
                    <td className="text-[9.5px] text-muted">
                      {dateTimeAr(job.createdAt)}
                      {job.confirmedAt ? <span className="block text-[var(--good)]">تأكيد: {dateTimeAr(job.confirmedAt)}</span> : null}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {job.bookId ? (
                          <Link href={`/books/${job.bookId}/preview${job.partId ? `?part=${job.partId}` : ""}`} className="btn btn-xs" title="فتح الملف (Foxit يفتح من المتصفح)">
                            <ExternalLink size={12} />
                          </Link>
                        ) : null}
                        {[...nextActions(job.status)].map((action) => (
                          <form key={action.status} action={setPrintJobStatus}>
                            <input type="hidden" name="id" value={job.id} />
                            <input type="hidden" name="status" value={action.status} />
                            <SubmitButton className={action.cls} pendingLabel="…">{action.label}</SubmitButton>
                          </form>
                        ))}
                        {!["completed", "cancelled", "failed"].includes(job.status) ? (
                          <form action={setPrintJobStatus}>
                            <input type="hidden" name="id" value={job.id} />
                            <input type="hidden" name="status" value="failed" />
                            <SubmitButton className="btn btn-xs btn-danger" pendingLabel="…">فشل</SubmitButton>
                          </form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-xs text-muted">لا توجد عمليات طباعة بهذه الحالة.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="mt-3 grid gap-2 text-[10px] text-muted sm:grid-cols-2">
          <p className="rounded-xl border border-line bg-card2 p-2">
            <AlertTriangle size={12} className="ml-1 inline text-[var(--warn)]" />
            مراقبة Windows Print Spooler: {settings.enableSpoolerMonitoring === "1" ? "مفعّلة من الإعدادات" : "معطّلة"} — في نسخة الويب
            تُدار العمليات يدوياً أو تلقائياً عبر تأكيد الطباعة، ولا يُعتبر اكتمال المهمة دليلاً على خروج الورق.
          </p>
          <p className="rounded-xl border border-line bg-card2 p-2">
            <CheckCircle2 size={12} className="ml-1 inline text-[var(--good)]" />
            عند تأكيد الطباعة: يتم تحديث عداد الطباعة للكتاب/الجزء، وصرف الورق من المخزون تلقائياً، وربط العملية بالطلب.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
