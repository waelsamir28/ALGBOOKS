import LibraryClient from "@/components/library/LibraryClient";
import { EmptyState, PageHeader } from "@/components/ui";
import Link from "next/link";
import { Heart } from "lucide-react";
import { getAcademicData, getBooks, getPricingConfig, getSettings } from "@/server/data";
import { isStored } from "@/server/storage";
import type { LibraryBook } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const [books, academic, pricing, settings] = await Promise.all([
    getBooks({ onlyFavorites: true }),
    getAcademicData(),
    getPricingConfig(),
    getSettings(),
  ]);

  const mapped: LibraryBook[] = books.map((book) => ({
    id: book.id,
    title: book.title,
    teacherId: book.teacherId,
    teacherName: book.teacherName,
    subjectId: book.subjectId,
    subjectName: book.subjectName,
    gradeId: book.gradeId,
    gradeName: book.gradeName,
    stageId: book.stageId,
    stageName: book.stageName,
    academicYear: book.academicYear,
    pageCount: book.pageCount,
    partsCount: book.parts.length,
    isSolved: book.isSolved,
    isColored: book.isColored,
    isBooklet: book.isBooklet,
    isFavorite: book.isFavorite,
    priceOverride: Number(book.priceOverride),
    printCount: book.printCount,
    printingNotes: book.printingNotes,
    coverColor: book.coverColor,
    hasFile: isStored(book.storageName),
    status: book.status,
    createdAt: book.createdAt.toISOString(),
  }));

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="المفضلة"
        title="الكتب المفضلة"
        subtitle="الكتب التي تحتاجها باستمرار — جاهزة للإضافة للسلة أو الطباعة."
      />
      {mapped.length === 0 ? (
        <EmptyState
          icon={<Heart size={34} />}
          title="لا توجد كتب في المفضلة"
          description="اضغط على القلب في أي بطاقة كتاب لإضافته هنا."
          action={<Link href="/library" className="btn btn-primary btn-xs">تصفح المكتبة</Link>}
        />
      ) : (
        <LibraryClient
          books={mapped}
          stages={academic.stages.map((s) => ({ id: s.id, name: s.name }))}
          grades={academic.grades.map((g) => ({ id: g.id, name: g.name, stageId: g.stageId }))}
          subjects={academic.subjects.map((s) => ({ id: s.id, name: s.name }))}
          teachers={academic.teachers.map((t) => ({ id: t.id, name: t.name }))}
          pricing={pricing}
          academicYear={settings.academicYear}
        />
      )}
    </div>
  );
}
