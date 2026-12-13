import Link from "next/link";
import { GraduationCap, Layers3, Plus } from "lucide-react";
import { Card, Field, PageHeader, SectionCard, StatCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getAcademicData, getBooks } from "@/server/data";
import { createStage } from "@/server/actions/admin";
import { number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function StagesPage() {
  const [academic, books] = await Promise.all([getAcademicData(), getBooks({ includeArchived: true })]);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="التنظيم التعليمي"
        title="المراحل التعليمية"
        subtitle="المرحلة ← الصف ← المادة ← المدرس ← الكتاب — الهيكل الأساسي لتنظيم المكتبة."
        actions={<Link href="/grades" className="btn btn-primary"><Layers3 size={14} /> الصفوف الدراسية</Link>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="المراحل" value={number(academic.stages.length)} icon={<GraduationCap size={16} />} />
        <StatCard label="الصفوف" value={number(academic.grades.length)} icon={<Layers3 size={16} />} tone="accent" />
        <StatCard label="الكتب" value={number(books.length)} icon={<GraduationCap size={16} />} tone="good" />
        <StatCard label="المدرسون" value={number(academic.teachers.length)} icon={<GraduationCap size={16} />} tone="muted" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {academic.stages.map((stage) => {
            const grades = academic.grades.filter((g) => g.stageId === stage.id);
            const stageBooks = books.filter((b) => b.stageId === stage.id);
            return (
              <Card key={stage.id} className="flex flex-col">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] text-muted">مرحلة رقم {stage.sortOrder}</p>
                    <h2 className="text-sm font-extrabold">{stage.name}</h2>
                  </div>
                  <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                    <GraduationCap size={17} />
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 text-center">
                  <div className="rounded-lg bg-card2 py-1">
                    <p className="text-[9px] text-muted">الصفوف</p>
                    <p className="text-xs font-bold">{number(grades.length)}</p>
                  </div>
                  <div className="rounded-lg bg-card2 py-1">
                    <p className="text-[9px] text-muted">الكتب</p>
                    <p className="text-xs font-bold">{number(stageBooks.length)}</p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {grades.slice(0, 6).map((grade) => (
                    <Link key={grade.id} href={`/library?stage=${stage.id}`} className="badge badge-muted hover:badge-info">
                      {grade.name}
                    </Link>
                  ))}
                </div>
                <Link href={`/library`} className="btn btn-xs mt-3">كتب المرحلة</Link>
              </Card>
            );
          })}
        </div>

        <SectionCard title="إضافة مرحلة" icon={<Plus size={15} />}>
          <form action={createStage} className="space-y-2">
            <Field label="اسم المرحلة">
              <input name="name" className="input" required placeholder="المرحلة الإعدادية" />
            </Field>
            <Field label="ترتيب العرض">
              <input name="sortOrder" type="number" className="input" defaultValue={academic.stages.length + 1} />
            </Field>
            <SubmitButton className="btn btn-primary w-full">إضافة المرحلة</SubmitButton>
          </form>
          <p className="mt-2 text-[10px] text-muted">إضافة مرحلة لا تؤثر على البيانات الحالية — الصفوف مرتبطة بها بمفتاح أجنبي.</p>
        </SectionCard>
      </div>
    </div>
  );
}
