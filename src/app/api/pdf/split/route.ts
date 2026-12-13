import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookParts, books } from "@/db/schema";
import { logActivity } from "@/server/data";
import { readStoredFile, isStored, saveBuffer } from "@/server/storage";
import { validatePartRanges } from "@/lib/splitValidation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PartInput = {
  name: string;
  fromPage: number;
  toPage: number;
  colorMode?: "bw" | "color";
  duplex?: boolean;
  bindingType?: string;
  notes?: string;
  priceOverride?: number;
  addLibraryCover?: boolean;
  libraryCoverName?: string;
  studentName?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { bookId?: number; parts?: PartInput[] };
    const bookId = Number(body.bookId ?? 0);
    const parts = Array.isArray(body.parts) ? body.parts : [];
    if (!bookId || parts.length === 0) {
      return NextResponse.json({ ok: false, error: "اختر الكتاب وأضف نطاقاً واحداً على الأقل." }, { status: 400 });
    }
    const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return NextResponse.json({ ok: false, error: "الكتاب غير موجود." }, { status: 404 });

    const ranges = parts.map((p) => ({
      name: p.name || `جزء ${p.fromPage}-${p.toPage}`,
      fromPage: Math.floor(Number(p.fromPage)),
      toPage: Math.floor(Number(p.toPage)),
    }));
    const validation = validatePartRanges(ranges, book.pageCount);
    if (!validation.ok) {
      return NextResponse.json({ ok: false, error: validation.errors.join(" | "), errors: validation.errors }, { status: 400 });
    }

    let source: PDFDocument | null = null;
    if (isStored(book.storageName)) {
      const buffer = await readStoredFile("originals", book.storageName!);
      if (buffer) {
        try {
          source = await PDFDocument.load(buffer, { ignoreEncryption: true });
        } catch {
          source = null;
        }
      }
    }

    let files = 0;
    const created: number[] = [];
    for (const [i, part] of parts.entries()) {
      let storageName: string | null = null;
      if (source) {
        try {
          const out = await PDFDocument.create();
          const pageIndices: number[] = [];
          for (let p = ranges[i].fromPage; p <= ranges[i].toPage; p++) {
            const idx = p - 1;
            if (idx >= 0 && idx < source.getPageCount()) pageIndices.push(idx);
          }
          const pages = await out.copyPages(source, pageIndices);
          pages.forEach((page) => out.addPage(page));
          out.setTitle(ranges[i].name);
          out.setProducer("ALG-BOOKS PDF Engine");
          const bytes = await out.save();
          storageName = await saveBuffer("parts", bytes);
          files += 1;
        } catch (error) {
          console.error("split part error", error);
        }
      }
      const [row] = await db
        .insert(bookParts)
        .values({
          bookId,
          name: ranges[i].name,
          fromPage: ranges[i].fromPage,
          toPage: ranges[i].toPage,
          colorMode: part.colorMode === "color" ? "color" : "bw",
          duplex: part.duplex !== false,
          bindingType: part.bindingType || "auto",
          notes: part.notes || null,
          priceOverride: Math.max(0, Number(part.priceOverride ?? 0)),
          addLibraryCover: Boolean(part.addLibraryCover),
          libraryCoverName: part.libraryCoverName || null,
          studentName: part.studentName || null,
          storageName,
        })
        .returning();
      created.push(row.id);
    }

    await db.update(books).set({ updatedAt: new Date() }).where(eq(books.id, bookId));
    await logActivity(
      "تقسيم كتاب",
      "book",
      bookId,
      `${created.length} جزء — ${files} ملف PDF فعلي — ${ranges.map((r) => `${r.fromPage}-${r.toPage}`).join(", ")}`,
    );

    return NextResponse.json({
      ok: true,
      created: created.length,
      files,
      warnings: validation.warnings,
      generated: files > 0,
    });
  } catch (error) {
    console.error("split error", error);
    return NextResponse.json({ ok: false, error: "فشل تنفيذ التقسيم." }, { status: 500 });
  }
}
