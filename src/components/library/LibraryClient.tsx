"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  CheckSquare,
  Download,
  Eye,
  FileDown,
  Grid3x3,
  Heart,
  List,
  Plus,
  Search,
  Scissors,
  ShoppingBasket,
  Square,
} from "lucide-react";
import BookCover from "@/components/BookCover";
import ImportPdf from "@/components/ImportPdf";
import SubmitButton from "@/components/SubmitButton";
import { addToCart } from "@/server/actions/commerce";
import { toggleFavorite } from "@/server/actions/books";
import { calculateQuote, type PricingConfig } from "@/lib/pricing";
import { money, number } from "@/lib/format";
import type { LibraryBook, Option } from "@/lib/types";

type Props = {
  books: LibraryBook[];
  stages: Option[];
  grades: Option[];
  subjects: Option[];
  teachers: Option[];
  pricing: PricingConfig;
  academicYear: string;
  initialQuery?: string;
};

export default function LibraryClient({ books, stages, grades, subjects, teachers, pricing, academicYear, initialQuery }: Props) {
  const router = useRouter();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState(initialQuery ?? "");
  const [stageId, setStageId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [sort, setSort] = useState<"newest" | "title" | "price" | "prints">("newest");
  const [selected, setSelected] = useState<number[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkPending, startBulk] = useTransition();

  useEffect(() => {
    const saved = window.localStorage.getItem("alg-library-view");
    if (saved === "list" || saved === "grid") setView(saved);
    if (window.location.search.includes("import=1")) setImportOpen(true);
  }, []);

  function changeView(next: "grid" | "list") {
    setView(next);
    window.localStorage.setItem("alg-library-view", next);
  }

  const enriched = useMemo(
    () =>
      books.map((book) => {
        const quote = calculateQuote(
          {
            pages: book.pageCount,
            colorMode: book.isColored ? "color" : "bw",
            duplex: true,
            booklet: book.isBooklet,
            bindingType: "auto",
            quantity: 1,
            priceOverride: book.priceOverride || undefined,
          },
          pricing,
        );
        return { book, quote };
      }),
    [books, pricing],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = enriched.filter(({ book }) => {
      if (stageId && String(book.stageId) !== stageId) return false;
      if (gradeId && String(book.gradeId) !== gradeId) return false;
      if (subjectId && String(book.subjectId) !== subjectId) return false;
      if (teacherId && String(book.teacherId) !== teacherId) return false;
      if (!q) return true;
      return [book.title, book.teacherName, book.subjectName, book.gradeName, book.printingNotes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    list = [...list].sort((a, b) => {
      if (sort === "title") return a.book.title.localeCompare(b.book.title, "ar");
      if (sort === "price") return a.quote.unitPrice - b.quote.unitPrice;
      if (sort === "prints") return b.book.printCount - a.book.printCount;
      return new Date(b.book.createdAt).getTime() - new Date(a.book.createdAt).getTime();
    });
    return list;
  }, [enriched, query, stageId, gradeId, subjectId, teacherId, sort]);

  const visibleGrades = stageId ? grades.filter((g) => String(g.stageId) === stageId) : grades;

  function toggleSelect(id: number) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function bulkAdd() {
    startBulk(async () => {
      for (const id of selected) {
        const book = books.find((b) => b.id === id);
        if (!book) continue;
        const fd = new FormData();
        fd.append("bookId", String(id));
        fd.append("quantity", "1");
        fd.append("colorMode", book.isColored ? "color" : "bw");
        fd.append("duplex", "on");
        fd.append("bindingType", "auto");
        await addToCart(fd);
      }
      setSelected([]);
      router.refresh();
    });
  }

  function exportCsv() {
    const header = ["الكتاب", "المدرس", "المادة", "الصف", "الصفحات", "الورق", "التجليد", "السعر", "مرات الطباعة"];
    const rows = filtered.map(({ book, quote }) => [
      book.title,
      book.teacherName ?? "",
      book.subjectName ?? "",
      book.gradeName ?? "",
      book.pageCount,
      quote.sheets,
      quote.bindingLabel,
      quote.unitPrice,
      book.printCount,
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "ALG-BOOKS-library.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function resetFilters() {
    setQuery("");
    setStageId("");
    setGradeId("");
    setSubjectId("");
    setTeacherId("");
    setSort("newest");
  }

  const selectClass = "select !w-auto !rounded-lg !py-1.5 text-xs";

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="input pr-9"
            placeholder="ابحث في المكتبة… (الاسم، المدرس، المادة، ملاحظات الطباعة)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select className={selectClass} value={stageId} onChange={(e) => { setStageId(e.target.value); setGradeId(""); }}>
          <option value="">كل المراحل</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select className={selectClass} value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
          <option value="">كل الصفوف</option>
          {visibleGrades.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <select className={selectClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">كل المواد</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select className={selectClass} value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
          <option value="">كل المدرسين</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select className={selectClass} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="newest">الأحدث</option>
          <option value="title">الاسم</option>
          <option value="price">السعر</option>
          <option value="prints">الأكثر طباعة</option>
        </select>

        <button type="button" className="btn btn-xs" onClick={resetFilters}>
          <ArrowUpDown size={13} /> تصفير
        </button>
        <div className="flex overflow-hidden rounded-lg border border-line">
          <button
            type="button"
            onClick={() => changeView("grid")}
            className={`px-2 py-1.5 ${view === "grid" ? "bg-primary text-white" : "bg-card2 text-muted"}`}
            title="عرض بطاقات"
          >
            <Grid3x3 size={15} />
          </button>
          <button
            type="button"
            onClick={() => changeView("list")}
            className={`px-2 py-1.5 ${view === "list" ? "bg-primary text-white" : "bg-card2 text-muted"}`}
            title="عرض جدول"
          >
            <List size={15} />
          </button>
        </div>
        <button type="button" className="btn btn-xs" onClick={exportCsv} title="تصدير Excel/CSV">
          <FileDown size={14} /> تصدير
        </button>
        <button type="button" className="btn btn-primary btn-xs" onClick={() => setImportOpen(true)}>
          <Plus size={14} /> إضافة كتاب / PDF
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          <strong className="text-ink">{number(filtered.length)}</strong> كتاب من إجمالي {number(books.length)} — الأسعار محسوبة بمحرك
          التسعير الحالي
        </span>
        {selected.length > 0 ? (
          <div className="flex items-center gap-2">
            <span className="badge badge-info">محدد: {selected.length}</span>
            <button type="button" className="btn btn-xs btn-accent" onClick={bulkAdd} disabled={bulkPending}>
              <ShoppingBasket size={13} /> {bulkPending ? "جارٍ الإضافة…" : "إضافة المحدد للسلة"}
            </button>
            <button type="button" className="btn btn-xs" onClick={() => setSelected([])}>
              إلغاء التحديد
            </button>
          </div>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          لا توجد كتب مطابقة للبحث.{" "}
          <button type="button" onClick={resetFilters} className="font-bold text-primary underline">
            تصفير التصفية
          </button>
        </div>
      ) : view === "grid" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map(({ book, quote }) => (
            <article key={book.id} className="card fade-in group relative flex flex-col gap-2.5 p-3">
              <div className="relative">
                <Link href={`/books/${book.id}`} className="block">
                  <BookCover
                    title={book.title}
                    teacher={book.teacherName}
                    color={book.coverColor}
                    isSolved={book.isSolved}
                    isColored={book.isColored}
                    academicYear={book.academicYear}
                    pages={book.pageCount}
                  />
                </Link>
                <form action={toggleFavorite} className="absolute -right-1.5 -top-1.5">
                  <input type="hidden" name="id" value={book.id} />
                  <button
                    type="submit"
                    className={`grid size-7 place-items-center rounded-full border shadow ${
                      book.isFavorite ? "border-accent bg-accent text-[#231503]" : "border-line bg-card/90 text-muted"
                    }`}
                    title={book.isFavorite ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                  >
                    <Heart size={13} fill={book.isFavorite ? "currentColor" : "none"} />
                  </button>
                </form>
                {quote.bindingLabel ? (
                  <span className="absolute bottom-1.5 left-1.5 badge badge-accent">{quote.bindingLabel}</span>
                ) : null}
              </div>

              <div className="min-w-0">
                <Link href={`/books/${book.id}`} className="line-clamp-1 text-[13px] font-extrabold hover:text-primary">
                  {book.title}
                </Link>
                <p className="truncate text-[11px] text-muted">{book.teacherName ?? "بدون مدرس"}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {book.subjectName ? <span className="badge badge-info">{book.subjectName}</span> : null}
                  {book.gradeName ? <span className="badge badge-muted">{book.gradeName}</span> : null}
                  {book.isSolved ? <span className="badge badge-good">محلول</span> : <span className="badge badge-muted">بدون إجابات</span>}
                  {book.isBooklet ? <span className="badge badge-warn">Booklet</span> : null}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-line bg-card2 px-2 py-1.5 text-center">
                  <div>
                    <p className="text-[9px] text-muted">صفحات</p>
                    <p className="text-[11px] font-bold tabular-nums">{number(book.pageCount)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-muted">ورق فعلي</p>
                    <p className="text-[11px] font-bold tabular-nums">{number(quote.sheets)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-muted">أجزاء</p>
                    <p className="text-[11px] font-bold tabular-nums">{number(book.partsCount)}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[13px] font-extrabold text-primary">{money(quote.unitPrice)}</span>
                  <span className="text-[10px] text-muted">طُبع {number(book.printCount)}×</span>
                </div>
              </div>

              <div className="mt-auto flex flex-wrap gap-1 border-t border-line pt-2">
                <Link href={`/books/${book.id}/preview`} className="btn btn-xs" title="معاينة الـ PDF">
                  <Eye size={12} /> معاينة
                </Link>
                <form action={addToCart}>
                  <input type="hidden" name="bookId" value={book.id} />
                  <input type="hidden" name="quantity" value="1" />
                  <input type="hidden" name="colorMode" value={book.isColored ? "color" : "bw"} />
                  <input type="hidden" name="duplex" value="on" />
                  <input type="hidden" name="bindingType" value="auto" />
                  <SubmitButton className="btn btn-xs btn-primary" pendingLabel="…">
                    <ShoppingBasket size={12} /> للسلة
                  </SubmitButton>
                </form>
                <Link href={`/splitter?bookId=${book.id}`} className="btn btn-xs" title="تقسيم الكتاب">
                  <Scissors size={12} />
                </Link>
                <Link href={`/books/${book.id}#edit`} className="btn btn-xs" title="تعديل البيانات">
                  تعديل
                </Link>
                {book.hasFile ? (
                  <a href={`/api/pdf/file?kind=book&id=${book.id}`} className="btn btn-xs" title="تنزيل نسخة PDF">
                    <Download size={12} />
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th className="w-8"></th>
                <th>الكتاب</th>
                <th>المدرس</th>
                <th>المادة / الصف</th>
                <th>صفحات</th>
                <th>ورق</th>
                <th>التجليد</th>
                <th>السعر</th>
                <th>الطباعة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ book, quote }) => (
                <tr key={book.id}>
                  <td>
                    <button type="button" onClick={() => toggleSelect(book.id)} className="text-primary">
                      {selected.includes(book.id) ? <CheckSquare size={15} /> : <Square size={15} className="text-muted" />}
                    </button>
                  </td>
                  <td>
                    <Link href={`/books/${book.id}`} className="flex items-center gap-2">
                      <span className="h-10 w-8 shrink-0 overflow-hidden rounded">
                        <BookCover
                          compact
                          title={book.title}
                          teacher={book.teacherName}
                          color={book.coverColor}
                          isSolved={book.isSolved}
                          isColored={book.isColored}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 block text-[12px] font-bold">{book.title}</span>
                        <span className="text-[10px] text-muted">{book.academicYear}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-[11px]">{book.teacherName ?? "—"}</td>
                  <td className="text-[11px]">
                    {book.subjectName ?? "—"}
                    <span className="block text-[10px] text-muted">{book.gradeName ?? ""}</span>
                  </td>
                  <td className="tabular-nums text-[11px]">{number(book.pageCount)}</td>
                  <td className="tabular-nums text-[11px]">{number(quote.sheets)}</td>
                  <td className="text-[11px]">{quote.bindingLabel}</td>
                  <td className="text-[11px] font-bold text-primary">{money(quote.unitPrice)}</td>
                  <td className="tabular-nums text-[11px]">{number(book.printCount)}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <form action={addToCart}>
                        <input type="hidden" name="bookId" value={book.id} />
                        <input type="hidden" name="quantity" value="1" />
                        <input type="hidden" name="colorMode" value={book.isColored ? "color" : "bw"} />
                        <input type="hidden" name="duplex" value="on" />
                        <input type="hidden" name="bindingType" value="auto" />
                        <SubmitButton className="btn btn-xs btn-primary" pendingLabel="…">
                          <ShoppingBasket size={12} />
                        </SubmitButton>
                      </form>
                      <form action={toggleFavorite}>
                        <input type="hidden" name="id" value={book.id} />
                        <SubmitButton className="btn btn-xs" pendingLabel="…">
                          <Heart size={12} fill={book.isFavorite ? "currentColor" : "none"} />
                        </SubmitButton>
                      </form>
                      <Link href={`/books/${book.id}`} className="btn btn-xs">
                        <Eye size={12} />
                      </Link>
                      <Link href={`/splitter?bookId=${book.id}`} className="btn btn-xs">
                        <Scissors size={12} />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ImportPdf
        open={importOpen}
        onClose={() => setImportOpen(false)}
        teachers={teachers}
        subjects={subjects}
        grades={grades}
        academicYear={academicYear}
      />
    </div>
  );
}
