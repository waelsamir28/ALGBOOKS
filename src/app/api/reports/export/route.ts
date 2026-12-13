import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { books, inventoryTransactions, materials, orderItems, orders, sales, teachers } from "@/db/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function csv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n")
  );
}

export async function GET(request: Request) {
  const type = new URL(request.url).searchParams.get("type") ?? "sales";
  let rows: (string | number)[][] = [];

  if (type === "sales") {
    const data = await db.select().from(sales).orderBy(desc(sales.createdAt));
    rows = [
      ["رقم الفاتورة", "التاريخ", "العميل", "الإجمالي", "الخصم", "المدفوع", "المتبقي", "التكلفة", "الحالة"],
      ...data.map((s) => [
        s.invoiceNumber,
        new Date(s.createdAt).toISOString(),
        s.customerName,
        s.total,
        s.discount,
        s.paid,
        s.remaining,
        s.cost,
        s.status,
      ]),
    ];
  } else if (type === "orders") {
    const data = await db.select().from(orders).orderBy(desc(orders.createdAt));
    rows = [
      ["رقم الطلب", "الطالب", "الهاتف", "الحالة", "الإجمالي", "المدفوع", "التاريخ"],
      ...data.map((o) => [
        o.orderNumber,
        o.studentName,
        o.studentPhone ?? "",
        o.status,
        o.total,
        o.paid,
        new Date(o.createdAt).toISOString(),
      ]),
    ];
  } else if (type === "books") {
    const data = await db
      .select({ book: books, teacherName: teachers.name, qty: orderItems.quantity })
      .from(books)
      .leftJoin(teachers, eq(books.teacherId, teachers.id))
      .leftJoin(orderItems, eq(orderItems.bookId, books.id));
    const map = new Map<number, { title: string; teacher: string; pages: number; prints: number; qty: number }>();
    for (const row of data) {
      const current = map.get(row.book.id) ?? {
        title: row.book.title,
        teacher: row.teacherName ?? "",
        pages: row.book.pageCount,
        prints: row.book.printCount,
        qty: 0,
      };
      current.qty += Number(row.qty ?? 0);
      map.set(row.book.id, current);
    }
    rows = [
      ["الكتاب", "المدرس", "الصفحات", "مرات الطباعة", "الكمية المطلوبة"],
      ...[...map.values()].map((b) => [b.title, b.teacher, b.pages, b.prints, b.qty]),
    ];
  } else if (type === "teachers") {
    const data = await db.select().from(teachers);
    rows = [
      ["المدرس", "الهاتف", "الخصم %"],
      ...data.map((t) => [t.name, t.phone ?? "", t.discountPercent]),
    ];
  } else {
    const data = await db
      .select({ tx: inventoryTransactions, materialName: materials.name, unit: materials.unit })
      .from(inventoryTransactions)
      .innerJoin(materials, eq(inventoryTransactions.materialId, materials.id))
      .orderBy(desc(inventoryTransactions.createdAt));
    rows = [
      ["التاريخ", "الخامة", "النوع", "الكمية", "الوحدة", "ملاحظة"],
      ...data.map((r) => [
        new Date(r.tx.createdAt).toISOString(),
        r.materialName,
        r.tx.type,
        r.tx.quantity,
        r.unit,
        r.tx.note ?? "",
      ]),
    ];
  }

  return new Response(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`ALG-BOOKS-${type}.csv`)}`,
    },
  });
}
