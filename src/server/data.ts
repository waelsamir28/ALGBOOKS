import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  appSettings,
  bookParts,
  books,
  grades,
  materials,
  orders,
  pricingSettings,
  stages,
  subjects,
  teachers,
  type Book,
  type BookPart,
} from "@/db/schema";
import { DEFAULT_PRICING, type PricingConfig } from "@/lib/pricing";
import { DEFAULT_SETTINGS } from "@/lib/constants";

/* ----------------------------- settings ----------------------------- */

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(appSettings);
  const map: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export async function setSetting(key: string, value: string) {
  await db
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
}

export async function getPricingConfig(): Promise<PricingConfig> {
  const [row] = await db.select().from(pricingSettings).where(eq(pricingSettings.id, 1)).limit(1);
  if (!row) return DEFAULT_PRICING;
  const { id: _id, updatedAt: _updatedAt, ...rest } = row;
  return { ...DEFAULT_PRICING, ...rest };
}

/* ------------------------------- books ------------------------------ */

export type BookRow = Book & {
  teacherName: string | null;
  teacherDiscount: number;
  subjectName: string | null;
  subjectColor: string | null;
  gradeName: string | null;
  stageName: string | null;
  parts: BookPart[];
};

export async function getBooks(options?: {
  includeArchived?: boolean;
  teacherId?: number;
  onlyFavorites?: boolean;
}): Promise<BookRow[]> {
  const where = [eq(books.isDeleted, false)];
  if (!options?.includeArchived) where.push(eq(books.status, "active"));
  if (options?.teacherId) where.push(eq(books.teacherId, options.teacherId));
  if (options?.onlyFavorites) where.push(eq(books.isFavorite, true));

  const rows = await db
    .select({
      book: books,
      teacherName: teachers.name,
      teacherDiscount: teachers.discountPercent,
      subjectName: subjects.name,
      subjectColor: subjects.color,
      gradeName: grades.name,
      stageName: stages.name,
    })
    .from(books)
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id))
    .leftJoin(grades, eq(books.gradeId, grades.id))
    .leftJoin(stages, eq(books.stageId, stages.id))
    .where(and(...where))
    .orderBy(desc(books.createdAt));

  const parts = rows.length
    ? await db
        .select()
        .from(bookParts)
        .where(
          and(
            inArray(
              bookParts.bookId,
              rows.map((r) => r.book.id),
            ),
            eq(bookParts.isDeleted, false),
          ),
        )
        .orderBy(asc(bookParts.fromPage))
    : [];

  const byBook = new Map<number, BookPart[]>();
  for (const part of parts) {
    const list = byBook.get(part.bookId) ?? [];
    list.push(part);
    byBook.set(part.bookId, list);
  }

  return rows.map((r) => ({
    ...r.book,
    teacherName: r.teacherName,
    teacherDiscount: r.teacherDiscount ?? 0,
    subjectName: r.subjectName,
    subjectColor: r.subjectColor,
    gradeName: r.gradeName,
    stageName: r.stageName,
    parts: byBook.get(r.book.id) ?? [],
  }));
}

export async function getBook(id: number): Promise<BookRow | null> {
  const all = await getBooks({ includeArchived: true });
  return all.find((b) => b.id === id) ?? null;
}

/* ---------------------------- academics ----------------------------- */

export async function getAcademicData() {
  const [stageRows, gradeRows, subjectRows, teacherRows] = await Promise.all([
    db.select().from(stages).where(eq(stages.isDeleted, false)).orderBy(asc(stages.sortOrder)),
    db.select().from(grades).where(eq(grades.isDeleted, false)).orderBy(asc(grades.sortOrder)),
    db.select().from(subjects).where(eq(subjects.isDeleted, false)).orderBy(asc(subjects.sortOrder)),
    db.select().from(teachers).where(eq(teachers.isDeleted, false)).orderBy(asc(teachers.name)),
  ]);
  return { stages: stageRows, grades: gradeRows, subjects: subjectRows, teachers: teacherRows };
}

/* ------------------------------ misc -------------------------------- */

export async function logActivity(
  action: string,
  entity = "system",
  entityId?: number | null,
  details?: string,
) {
  await db.insert(activityLogs).values({ action, entity, entityId: entityId ?? null, details });
}

export async function getLowStockMaterials() {
  const rows = await db
    .select()
    .from(materials)
    .where(and(eq(materials.isDeleted, false), eq(materials.category, "paper")))
    .limit(3);
  return rows.filter((m) => m.quantity <= m.minQuantity);
}

export async function getRecentOrders(limit = 5) {
  return db.select().from(orders).orderBy(desc(orders.createdAt)).limit(limit);
}
