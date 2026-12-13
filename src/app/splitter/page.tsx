import SplitterClient from "@/components/splitter/SplitterClient";
import { PageHeader } from "@/components/ui";
import { getBooks, getPricingConfig, getSettings } from "@/server/data";
import { isStored } from "@/server/storage";

export const dynamic = "force-dynamic";

export default async function SplitterPage({
  searchParams,
}: {
  searchParams: Promise<{ bookId?: string }>;
}) {
  const [{ bookId }, books, pricing, settings] = await Promise.all([
    searchParams,
    getBooks({ includeArchived: true }),
    getPricingConfig(),
    getSettings(),
  ]);

  const options = books.map((b) => ({
    id: b.id,
    title: b.title,
    pageCount: b.pageCount,
    hasFile: isStored(b.storageName),
    partsCount: b.parts.length,
    teacherName: b.teacherName,
    subjectName: b.subjectName,
    gradeName: b.gradeName,
    isColored: b.isColored,
  }));

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="محرك PDF"
        title="تقسيم الكتب الذكي"
        subtitle="خطة تقسيم بنطاقات صفحات غير محدودة، تحقق من التداخل والتجاوز، تسعير مستقل لكل جزء، وتوليد ملفات PDF فعلية عند توفر الملف الأصلي."
      />
      <SplitterClient
        books={options}
        pricing={pricing}
        libraryName={settings.libraryName}
        libraryPhone={settings.libraryPhone}
        academicYear={settings.academicYear}
        initialBookId={bookId ? Number(bookId) : undefined}
      />
    </div>
  );
}
