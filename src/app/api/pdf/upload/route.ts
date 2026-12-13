import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { books, grades, pdfVersions } from "@/db/schema";
import { logActivity } from "@/server/data";
import { saveBuffer } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SIZE = 60 * 1024 * 1024;

function header(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf.slice(0, 5));
  return new TextDecoder().decode(bytes) === "%PDF-";
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "لم يتم إرسال ملف." }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ ok: false, error: "حجم الملف أكبر من 60 ميجابايت." }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ ok: false, error: "الملف ليس PDF." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    if (!header(bytes)) {
      return NextResponse.json({ ok: false, error: "الملف تالف أو ليس PDF صالحاً." }, { status: 400 });
    }

    let pageCount = 0;
    try {
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      pageCount = doc.getPageCount();
    } catch {
      return NextResponse.json({ ok: false, error: "تعذر قراءة ملف PDF — قد يكون محمياً بكلمة مرور." }, { status: 400 });
    }
    if (pageCount === 0) {
      return NextResponse.json({ ok: false, error: "الملف لا يحتوي على صفحات." }, { status: 400 });
    }

    const replaceId = Number(form.get("bookId") ?? 0);
    const existing = await db
      .select({ id: books.id, title: books.title })
      .from(books)
      .where(and(eq(books.originalFileName, file.name), eq(books.isDeleted, false)))
      .limit(1);

    if (!replaceId && existing.length > 0) {
      return NextResponse.json(
        { ok: false, duplicate: true, error: `الملف «${file.name}» مستورد بالفعل للكتاب «${existing[0].title}».` },
        { status: 409 },
      );
    }

    const storageName = await saveBuffer("originals", new Uint8Array(bytes));
    const gradeId = Number(form.get("gradeId") ?? 0) || null;
    const gradeRow = gradeId
      ? (await db.select({ stageId: grades.stageId }).from(grades).where(eq(grades.id, gradeId)).limit(1))[0]
      : undefined;
    const title = String(form.get("title") ?? "").trim() || file.name.replace(/\.pdf$/i, "");

    if (replaceId) {
      await db
        .update(pdfVersions)
        .set({ isCurrent: false })
        .where(eq(pdfVersions.bookId, replaceId));
      await db
        .update(books)
        .set({
          storageName,
          originalFileName: file.name,
          pageCount,
          updatedAt: new Date(),
        })
        .where(eq(books.id, replaceId));
      await db.insert(pdfVersions).values({
        bookId: replaceId,
        fileName: file.name,
        storageName,
        pageCount,
        note: "نسخة جديدة — تم الاحتفاظ بالنسخة السابقة",
        isCurrent: true,
      });
      await logActivity("استبدال نسخة PDF", "book", replaceId, file.name);
      return NextResponse.json({ ok: true, id: replaceId, pageCount, replaced: true });
    }

    const [book] = await db
      .insert(books)
      .values({
        title,
        gradeId,
        stageId: gradeRow?.stageId ?? null,
        subjectId: Number(form.get("subjectId") ?? 0) || null,
        teacherId: Number(form.get("teacherId") ?? 0) || null,
        academicYear: String(form.get("academicYear") ?? "2025 / 2026"),
        description: String(form.get("description") ?? "").trim() || null,
        printingNotes: String(form.get("printingNotes") ?? "").trim() || null,
        coverColor: String(form.get("coverColor") ?? "#1E3A8A"),
        isSolved: form.get("isSolved") === "1",
        isColored: form.get("isColored") === "1",
        isBooklet: form.get("isBooklet") === "1",
        pageCount,
        originalFileName: file.name,
        storageName,
        status: "active",
      })
      .returning();

    await db.insert(pdfVersions).values({
      bookId: book.id,
      fileName: file.name,
      storageName,
      pageCount,
      note: "الاستيراد الأول",
      isCurrent: true,
    });
    await logActivity("استيراد كتاب من PDF", "book", book.id, `${title} — ${pageCount} صفحة`);
    return NextResponse.json({ ok: true, id: book.id, pageCount });
  } catch (error) {
    console.error("upload error", error);
    return NextResponse.json({ ok: false, error: "حدث خطأ أثناء استيراد الملف." }, { status: 500 });
  }
}
