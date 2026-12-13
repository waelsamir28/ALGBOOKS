import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookParts, books } from "@/db/schema";
import { isStored, readStoredFile } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "book";
  const id = Number(url.searchParams.get("id"));
  const download = url.searchParams.get("download") === "1";
  if (!id) return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });

  let storageName: string | null = null;
  let fileName = "document.pdf";
  let folder: "originals" | "parts" = "originals";

  if (kind === "part") {
    const [part] = await db
      .select({ storageName: bookParts.storageName, name: bookParts.name })
      .from(bookParts)
      .where(eq(bookParts.id, id))
      .limit(1);
    if (!part) return NextResponse.json({ error: "الجزء غير موجود" }, { status: 404 });
    storageName = part.storageName;
    fileName = `${part.name}.pdf`;
    folder = "parts";
  } else {
    const [book] = await db
      .select({ storageName: books.storageName, title: books.title, originalFileName: books.originalFileName })
      .from(books)
      .where(eq(books.id, id))
      .limit(1);
    if (!book) return NextResponse.json({ error: "الكتاب غير موجود" }, { status: 404 });
    storageName = book.storageName;
    fileName = book.originalFileName || `${book.title}.pdf`;
  }

  if (!isStored(storageName)) {
    return NextResponse.json(
      { error: "لا يوجد ملف PDF مرفق لهذا العنصر. استخدم استيراد/استبدال PDF أولاً." },
      { status: 404 },
    );
  }

  const buffer = await readStoredFile(folder, storageName!);
  if (!buffer) return NextResponse.json({ error: "الملف غير موجود على القرص." }, { status: 404 });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
