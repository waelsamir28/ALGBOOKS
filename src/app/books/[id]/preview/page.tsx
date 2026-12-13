import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Download, ExternalLink, FileWarning, Layers3 } from "lucide-react";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import ReplacePdf from "@/components/ReplacePdf";
import { getBook } from "@/server/data";
import { isStored } from "@/server/storage";
import { number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: number }>;
  searchParams: Promise<{ part?: string }>;
}) {
  const { id } = await params;
  const { part: partParam } = await searchParams;
  const book = await getBook(Number(id));
  if (!book) notFound();

  const part = partParam ? book.parts.find((p) => p.id === Number(partParam)) : undefined;
  const target = part
    ? { kind: "part" as const, id: part.id, name: part.name, pages: part.toPage - part.fromPage + 1, stored: isStored(part.storageName) }
    : { kind: "book" as const, id: book.id, name: book.title, pages: book.pageCount, stored: isStored(book.storageName) };

  const src = `/api/pdf/file?kind=${target.kind}&id=${target.id}`;

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="معاينة PDF"
        title={target.name}
        subtitle={`${number(target.pages)} صفحة · ${part ? "جزء من الكتاب" : "الملف الأصلي"} · عارض PDF المدمج يدعم التكبير والطباعة والتنقل من شريط المتصفح`}
        actions={
          <>
            <a href={src} target="_blank" rel="noreferrer" className="btn btn-primary">
              <ExternalLink size={14} /> فتح في نافذة مستقلة
            </a>
            {target.stored ? (
              <a href={`${src}&download=1`} className="btn">
                <Download size={14} /> تنزيل
              </a>
            ) : null}
            <Link href={`/splitter?bookId=${book.id}`} className="btn btn-accent">
              <Layers3 size={14} /> تقسيم
            </Link>
            <Link href={`/books/${book.id}`} className="btn">
              <ArrowRight size={14} /> تفاصيل الكتاب
            </Link>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
        <div className="card overflow-hidden p-2">
          {target.stored ? (
            <iframe
              key={src}
              src={src}
              title={target.name}
              className="h-[72vh] w-full rounded-xl border border-line bg-white"
            />
          ) : (
            <div className="grid min-h-[52vh] place-items-center p-6">
              <EmptyState
                icon={<FileWarning size={34} />}
                title="لا يوجد ملف PDF مرفق"
                description="هذا الكتاب مسجّل ببياناته فقط. استبدل/استورد ملف PDF لمعاينته وطباعته وتقسيمه إلى ملفات فعلية."
                action={
                  <div className="mt-2 flex flex-col items-center gap-2">
                    <ReplacePdf bookId={book.id} className="btn btn-primary" />
                    <Link href="/library?import=1" className="btn btn-xs">استيراد ملف جديد</Link>
                  </div>
                }
              />
            </div>
          )}
        </div>

        <aside className="card h-fit p-3">
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
            <Layers3 size={14} className="text-primary" /> محتوى الكتاب
          </h2>
          <Link
            href={`/books/${book.id}/preview`}
            className={`mb-1 flex items-center justify-between rounded-xl px-2 py-1.5 text-[11px] ${
              !part ? "bg-primary-soft font-bold text-primary" : "hover:bg-card2"
            }`}
          >
            <span className="line-clamp-1">الملف الكامل</span>
            <Badge tone="muted">{number(book.pageCount)}</Badge>
          </Link>
          <div className="space-y-1">
            {book.parts.map((p) => (
              <Link
                key={p.id}
                href={`/books/${book.id}/preview?part=${p.id}`}
                className={`flex items-center justify-between rounded-xl px-2 py-1.5 text-[11px] ${
                  part?.id === p.id ? "bg-primary-soft font-bold text-primary" : "hover:bg-card2"
                }`}
              >
                <span className="line-clamp-1">{p.name}</span>
                <Badge tone="muted">{p.toPage - p.fromPage + 1}</Badge>
              </Link>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-2 text-[10px] leading-relaxed text-muted">
            <p>المدرس: {book.teacherName ?? "—"}</p>
            <p>عدد الأوراق الفعلية (وجهين): {number(Math.ceil(book.pageCount / 2))}</p>
            <p className="mt-1">اختصارات: Ctrl+P لمركز الطباعة، Ctrl+O لاستيراد ملف.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
