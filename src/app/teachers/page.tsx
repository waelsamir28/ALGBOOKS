import Link from "next/link";
import { Archive, Phone, Plus, RotateCcw, Users } from "lucide-react";
import { Badge, Field, PageHeader, SectionCard, StatCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getAcademicData, getBooks } from "@/server/data";
import { getTeacherSales } from "@/server/commerce";
import { createTeacher, toggleTeacher } from "@/server/actions/admin";
import { db } from "@/db";
import { teachers as teachersTable } from "@/db/schema";
import { money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TeachersPage() {
  const [academic, books, sales, allTeachers] = await Promise.all([
    getAcademicData(),
    getBooks({ includeArchived: true }),
    getTeacherSales(),
    db.select().from(teachersTable),
  ]);
  const archived = allTeachers.filter((t) => t.isDeleted);
  const subjectName = new Map(academic.subjects.map((s) => [s.id, s.name]));

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="المدرسون"
        title="ملفات المدرسين"
        subtitle="بيانات المدرس، المواد والصفوف، عدد الكتب، الخصم المتفق عليه، وإجمالي المبيعات."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="المدرسون النشطون" value={number(academic.teachers.length)} icon={<Users size={16} />} />
        <StatCard label="كتب مرتبطة بمدرسين" value={number(books.filter((b) => b.teacherId).length)} tone="good" icon={<Users size={16} />} />
        <StatCard label="إجمالي النسخ المباعة" value={number(sales.reduce((s, t) => s + t.soldCopies, 0))} tone="accent" icon={<Users size={16} />} />
        <StatCard label="إجمالي الإيرادات" value={money(sales.reduce((s, t) => s + t.revenue, 0))} tone="warn" icon={<Users size={16} />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <SectionCard title="قائمة المدرسين" subtitle="الأداء والمبيعات" icon={<Users size={15} />}>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>المدرس</th>
                  <th>المادة</th>
                  <th>الهاتف</th>
                  <th>الكتب</th>
                  <th>الخصم</th>
                  <th>نسخ مبيعة</th>
                  <th>الإيرادات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {academic.teachers.map((teacher) => {
                  const row = sales.find((s) => s.teacherId === teacher.id);
                  const teacherBooks = books.filter((b) => b.teacherId === teacher.id);
                  return (
                    <tr key={teacher.id}>
                      <td className="text-[11.5px] font-bold">{teacher.name}</td>
                      <td className="text-[10.5px]">{teacher.subjectId ? subjectName.get(teacher.subjectId) : "—"}</td>
                      <td className="text-[10px]" dir="ltr">{teacher.phone ?? "—"}</td>
                      <td className="tabular-nums text-[11px]">{number(teacherBooks.length)}</td>
                      <td className="text-[11px] text-accent">{number(teacher.discountPercent)}%</td>
                      <td className="tabular-nums text-[11px]">{number(row?.soldCopies ?? 0)}</td>
                      <td className="text-[11px] font-bold">{money(row?.revenue ?? 0)}</td>
                      <td>
                        <div className="flex gap-1">
                          <Link href={`/library?teacher=${teacher.id}`} className="btn btn-xs">كتبه</Link>
                          <form action={toggleTeacher}>
                            <input type="hidden" name="id" value={teacher.id} />
                            <SubmitButton className="btn btn-xs btn-danger" pendingLabel="…" title="أرشفة">
                              <Archive size={12} />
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

          {archived.length > 0 ? (
            <div className="mt-3">
              <p className="mb-1 text-[10px] font-bold text-muted">مؤرشفون (حذف آمن — يمكن الاستعادة)</p>
              <div className="flex flex-wrap gap-1.5">
                {archived.map((teacher) => (
                  <form key={teacher.id} action={toggleTeacher}>
                    <input type="hidden" name="id" value={teacher.id} />
                    <SubmitButton className="btn btn-xs" pendingLabel="…">
                      <RotateCcw size={11} /> {teacher.name}
                    </SubmitButton>
                  </form>
                ))}
              </div>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="إضافة مدرس" subtitle="بيانات الملف والخصم" icon={<Plus size={15} />}>
          <form action={createTeacher} className="space-y-2">
            <Field label="اسم المدرس">
              <input name="name" className="input" required placeholder="أ. محمد عبد الله" />
            </Field>
            <Field label="رقم الهاتف">
              <input name="phone" className="input" dir="ltr" placeholder="01xxxxxxxxx" />
            </Field>
            <Field label="المادة الأساسية">
              <select name="subjectId" className="select">
                <option value="">بدون</option>
                {academic.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="نسبة الخصم %">
              <input name="discountPercent" type="number" min={0} max={50} step="1" defaultValue={10} className="input" />
            </Field>
            <Field label="ملاحظات">
              <textarea name="notes" rows={2} className="textarea" placeholder="تفاصيل الاتفاق…" />
            </Field>
            <SubmitButton className="btn btn-primary w-full">إضافة المدرس</SubmitButton>
          </form>
          <p className="mt-2 flex items-center gap-1 text-[10px] text-muted">
            <Phone size={11} /> الخصم يُطبق تلقائياً على أسعار كتب المدرس في السلة والتسعير.
          </p>
        </SectionCard>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge tone="info">الخصومات تُحفظ في الفواتير كقيم ثابتة</Badge>
        <Badge tone="good">أرشفة المدرس لا تحذف كتبه أو فواتيره</Badge>
        <Badge tone="warn">تعديلات الأسعار لا تؤثر على الطلبات السابقة</Badge>
      </div>
    </div>
  );
}
