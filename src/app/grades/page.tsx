import { Layers3, Plus } from "lucide-react";
import { Field, PageHeader, SectionCard, StatCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getAcademicData, getBooks } from "@/server/data";
import { createGrade } from "@/server/actions/admin";
import { number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function GradesPage() {
  const [academic, books] = await Promise.all([getAcademicData(), getBooks({ includeArchived: true })]);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="التنظيم التعليمي"
        title="الصفوف الدراسية"
        subtitle="كل صف مرتبط بمرحلة تعليمية، ويظهر عدد الكتب المسجلة لكل صف."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي الصفوف" value={number(academic.grades.length)} icon={<Layers3 size={16} />} />
        {academic.stages.slice(0, 3).map((stage) => (
          <StatCard
            key={stage.id}
            label={stage.name}
            value={number(academic.grades.filter((g) => g.stageId === stage.id).length)}
            tone="accent"
            icon={<Layers3 size={16} />}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {academic.stages.map((stage) => {
            const grades = academic.grades.filter((g) => g.stageId === stage.id);
            return (
              <SectionCard key={stage.id} title={stage.name} subtitle={`${grades.length} صف دراسي`} icon={<Layers3 size={15} />}>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {grades.map((grade) => {
                    const count = books.filter((b) => b.gradeId === grade.id).length;
                    return (
                      <div key={grade.id} className="card-soft flex items-center justify-between px-2.5 py-2">
                        <div>
                          <p className="text-[11.5px] font-bold">{grade.name}</p>
                          <p className="text-[9.5px] text-muted">ترتيب {grade.sortOrder}</p>
                        </div>
                        <span className="badge badge-info">{number(count)} كتاب</span>
                      </div>
                    );
                  })}
                  {grades.length === 0 ? <p className="text-[11px] text-muted">لا توجد صفوف لهذه المرحلة.</p> : null}
                </div>
              </SectionCard>
            );
          })}
        </div>

        <SectionCard title="إضافة صف دراسي" icon={<Plus size={15} />}>
          <form action={createGrade} className="space-y-2">
            <Field label="المرحلة">
              <select name="stageId" className="select" required>
                {academic.stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="اسم الصف">
              <input name="name" className="input" required placeholder="الثالث الثانوي" />
            </Field>
            <Field label="ترتيب العرض">
              <input name="sortOrder" type="number" className="input" defaultValue={academic.grades.length + 1} />
            </Field>
            <SubmitButton className="btn btn-primary w-full">إضافة الصف</SubmitButton>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
