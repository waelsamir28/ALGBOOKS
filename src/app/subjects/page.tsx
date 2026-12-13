import Link from "next/link";
import { BookOpen, Palette, Plus } from "lucide-react";
import { Field, PageHeader, SectionCard, StatCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getAcademicData, getBooks } from "@/server/data";
import { createSubject } from "@/server/actions/admin";
import { money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const [academic, books] = await Promise.all([getAcademicData(), getBooks({ includeArchived: true })]);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="التنظيم التعليمي"
        title="المواد الدراسية"
        subtitle="تصنيف الكتب حسب المادة مع عدد الصفحات وحجم المكتبة لكل مادة."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="المواد" value={number(academic.subjects.length)} icon={<BookOpen size={16} />} />
        <StatCard label="كتب لها مادة" value={number(books.filter((b) => b.subjectId).length)} tone="good" icon={<BookOpen size={16} />} />
        <StatCard label="إجمالي الصفحات" value={number(books.reduce((s, b) => s + b.pageCount, 0))} tone="accent" icon={<BookOpen size={16} />} />
        <StatCard label="مواد بدون كتب" value={number(academic.subjects.filter((s) => !books.some((b) => b.subjectId === s.id)).length)} tone="warn" icon={<BookOpen size={16} />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {academic.subjects.map((subject) => {
            const subjectBooks = books.filter((b) => b.subjectId === subject.id);
            return (
              <div key={subject.id} className="card p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-[13px] font-extrabold">
                    <span className="size-3 rounded-full" style={{ background: subject.color }} />
                    {subject.name}
                  </h2>
                  <span className="badge badge-muted">{number(subjectBooks.length)} كتاب</span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-center">
                  <div className="rounded-lg bg-card2 py-1">
                    <p className="text-[9px] text-muted">صفحات</p>
                    <p className="text-[11px] font-bold">{number(subjectBooks.reduce((s, b) => s + b.pageCount, 0))}</p>
                  </div>
                  <div className="rounded-lg bg-card2 py-1">
                    <p className="text-[9px] text-muted">مرات الطباعة</p>
                    <p className="text-[11px] font-bold">{number(subjectBooks.reduce((s, b) => s + b.printCount, 0))}</p>
                  </div>
                </div>
                <ul className="mt-2 space-y-0.5">
                  {subjectBooks.slice(0, 3).map((book) => (
                    <li key={book.id}>
                      <Link href={`/books/${book.id}`} className="line-clamp-1 text-[10.5px] text-muted hover:text-primary">
                        • {book.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                  <span>متوسط السعر</span>
                  <span className="font-bold text-primary">
                    {money(subjectBooks.length ? subjectBooks.reduce((s, b) => s + Number(b.priceOverride), 0) / subjectBooks.length : 0)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <SectionCard title="إضافة مادة" icon={<Plus size={15} />}>
          <form action={createSubject} className="space-y-2">
            <Field label="اسم المادة">
              <input name="name" className="input" required placeholder="الرياضيات" />
            </Field>
            <Field label="لون المادة" hint="يُستخدم في البطاقات والتقارير">
              <div className="flex items-center gap-2">
                <Palette size={15} className="text-muted" />
                <input name="color" type="color" defaultValue="#2563EB" className="h-9 w-full rounded-lg border border-line bg-card2" />
              </div>
            </Field>
            <SubmitButton className="btn btn-primary w-full">إضافة المادة</SubmitButton>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
