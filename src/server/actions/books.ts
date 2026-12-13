"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { bookParts, books, grades, pdfVersions } from "@/db/schema";
import { logActivity } from "@/server/data";
import { optNumber, str, toNumber } from "@/lib/format";

export async function createBook(formData: FormData): Promise<void> {
  const title = str(formData.get("title"));
  if (!title) return;
  const gradeId = optNumber(formData.get("gradeId"));
  const stageId = gradeId
    ? (await db.select({ stageId: grades.stageId }).from(grades).where(eq(grades.id, gradeId)).limit(1))[0]
        ?.stageId ?? null
    : optNumber(formData.get("stageId"));

  const [book] = await db
    .insert(books)
    .values({
      title,
      teacherId: optNumber(formData.get("teacherId")),
      subjectId: optNumber(formData.get("subjectId")),
      gradeId,
      stageId,
      academicYear: str(formData.get("academicYear"), "2025 / 2026"),
      description: str(formData.get("description")) || null,
      printingNotes: str(formData.get("printingNotes")) || null,
      pageCount: Math.max(1, Math.floor(toNumber(formData.get("pageCount"), 1))),
      coverColor: str(formData.get("coverColor"), "#1E3A8A"),
      isSolved: formData.get("isSolved") === "on",
      isColored: formData.get("isColored") === "on",
      isBooklet: formData.get("isBooklet") === "on",
      priceOverride: optNumber(formData.get("priceOverride")) ?? 0,
      status: "active",
    })
    .returning();

  await db.insert(pdfVersions).values({
    bookId: book.id,
    fileName: "بدون ملف PDF",
    storageName: "manual",
    pageCount: book.pageCount,
    note: "كتاب أُنشئ يدوياً بدون ملف مرفق",
  });
  await logActivity("إضافة كتاب جديد", "book", book.id, book.title);
  revalidatePath("/library");
  revalidatePath("/");
}

export async function updateBook(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  const gradeId = optNumber(formData.get("gradeId"));
  await db
    .update(books)
    .set({
      title: str(formData.get("title"), "بدون اسم"),
      teacherId: optNumber(formData.get("teacherId")),
      subjectId: optNumber(formData.get("subjectId")),
      gradeId,
      academicYear: str(formData.get("academicYear"), "2025 / 2026"),
      description: str(formData.get("description")) || null,
      printingNotes: str(formData.get("printingNotes")) || null,
      pageCount: Math.max(1, Math.floor(toNumber(formData.get("pageCount"), 1))),
      coverColor: str(formData.get("coverColor"), "#1E3A8A"),
      isSolved: formData.get("isSolved") === "on",
      isColored: formData.get("isColored") === "on",
      isBooklet: formData.get("isBooklet") === "on",
      priceOverride: optNumber(formData.get("priceOverride")) ?? 0,
      status: (str(formData.get("status"), "active") as "draft" | "active" | "archived"),
      updatedAt: new Date(),
    })
    .where(eq(books.id, id));
  await logActivity("تعديل بيانات كتاب", "book", id);
  revalidatePath("/library");
  revalidatePath(`/books/${id}`);
}

export async function toggleFavorite(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  const [book] = await db.select({ isFavorite: books.isFavorite }).from(books).where(eq(books.id, id)).limit(1);
  if (!book) return;
  await db.update(books).set({ isFavorite: !book.isFavorite, updatedAt: new Date() }).where(eq(books.id, id));
  await logActivity(book.isFavorite ? "إزالة من المفضلة" : "إضافة للمفضلة", "book", id);
  revalidatePath("/library");
  revalidatePath("/favorites");
  revalidatePath("/");
}

export async function archiveBook(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  const action = str(formData.get("action"), "archive");
  await db
    .update(books)
    .set({ status: action === "restore" ? "active" : "archived", isDeleted: action === "delete", updatedAt: new Date() })
    .where(eq(books.id, id));
  await logActivity(action === "delete" ? "حذف كتاب (حذف آمن)" : "أرشفة كتاب", "book", id);
  revalidatePath("/library");
  revalidatePath("/");
}

export async function savePart(formData: FormData): Promise<void> {
  const bookId = toNumber(formData.get("bookId"));
  const fromPage = Math.floor(toNumber(formData.get("fromPage"), 1));
  const toPage = Math.floor(toNumber(formData.get("toPage"), 1));
  if (!bookId || toPage < fromPage) return;
  const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
  if (!book) return;
  await db.insert(bookParts).values({
    bookId,
    name: str(formData.get("name"), `الجزء ${fromPage}-${toPage}`),
    fromPage,
    toPage,
    colorMode: (str(formData.get("colorMode"), "bw") as "bw" | "color"),
    duplex: formData.get("duplex") === "on",
    bindingType: str(formData.get("bindingType"), "wire-medium"),
    notes: str(formData.get("notes")) || null,
    priceOverride: optNumber(formData.get("priceOverride")) ?? 0,
    addLibraryCover: formData.get("addLibraryCover") === "on",
    libraryCoverName: str(formData.get("libraryCoverName")) || null,
    studentName: str(formData.get("studentName")) || null,
  });
  await db.update(books).set({ updatedAt: new Date() }).where(eq(books.id, bookId));
  await logActivity("إضافة جزء للكتاب", "book", bookId, `${fromPage}-${toPage}`);
  revalidatePath(`/books/${bookId}`);
  revalidatePath("/splitter");
}

export async function deletePart(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  const bookId = toNumber(formData.get("bookId"));
  if (!id) return;
  await db.update(bookParts).set({ isDeleted: true }).where(eq(bookParts.id, id));
  await logActivity("حذف جزء (حذف آمن)", "book_part", id);
  if (bookId) revalidatePath(`/books/${bookId}`);
}

export async function saveBookSettings(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  await db
    .update(books)
    .set({ printingNotes: str(formData.get("printingNotes")) || null, updatedAt: new Date() })
    .where(eq(books.id, id));
  revalidatePath(`/books/${id}`);
}
