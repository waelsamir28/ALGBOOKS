"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  bookParts,
  books,
  cartItems,
  inventoryTransactions,
  materials,
  orderItems,
  orders,
  payments,
  printJobs,
  sales,
} from "@/db/schema";
import { createOrderFromCart } from "@/server/services/checkout";
import { round2 } from "@/server/commerce";
import { getPricingConfig, getSettings, logActivity } from "@/server/data";
import { optNumber, str, toNumber, uid } from "@/lib/format";
import { calculateQuote } from "@/lib/pricing";

const ORDER_STATUSES = ["new", "processing", "ready", "printing", "completed", "delivered", "cancelled"] as const;
type OrderStatus = (typeof ORDER_STATUSES)[number];
const JOB_STATUSES = ["prepared", "opened", "printing", "confirmed", "completed", "failed", "cancelled"] as const;
type JobStatus = (typeof JOB_STATUSES)[number];

export async function addToCart(formData: FormData): Promise<void> {
  const bookId = toNumber(formData.get("bookId"));
  if (!bookId) return;
  const partId = optNumber(formData.get("partId")) || null;
  const quantity = Math.max(1, Math.floor(toNumber(formData.get("quantity"), 1)));
  const colorMode = (str(formData.get("colorMode"), "bw") === "color" ? "color" : "bw") as "bw" | "color";
  const duplex = formData.get("duplex") !== "off";
  const bindingType = str(formData.get("bindingType"), "auto");

  const existing = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.bookId, bookId), eq(cartItems.colorMode, colorMode), eq(cartItems.bindingType, bindingType)));

  const match = existing.find(
    (row) => (row.partId ?? null) === partId && row.duplex === duplex && row.bindingType === bindingType,
  );
  if (match) {
    await db
      .update(cartItems)
      .set({ quantity: match.quantity + quantity })
      .where(eq(cartItems.id, match.id));
  } else {
    await db.insert(cartItems).values({ bookId, partId, quantity, colorMode, duplex, bindingType });
  }
  const [book] = await db.select({ title: books.title }).from(books).where(eq(books.id, bookId)).limit(1);
  await logActivity("إضافة للسلة", "book", bookId, book?.title);
  revalidatePath("/basket");
  revalidatePath("/library");
}

export async function updateCartLine(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  const quantity = Math.max(1, Math.floor(toNumber(formData.get("quantity"), 1)));
  await db
    .update(cartItems)
    .set({
      quantity,
      colorMode: (str(formData.get("colorMode"), "bw") === "color" ? "color" : "bw") as "bw" | "color",
      duplex: str(formData.get("duplex"), "on") !== "off",
      bindingType: str(formData.get("bindingType"), "auto"),
      notes: str(formData.get("notes")) || null,
    })
    .where(eq(cartItems.id, id));
  revalidatePath("/basket");
}

export async function removeCartLine(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  await db.delete(cartItems).where(eq(cartItems.id, id));
  revalidatePath("/basket");
}

export async function clearCart(): Promise<void> {
  await db.delete(cartItems);
  revalidatePath("/basket");
}

export async function checkout(formData: FormData): Promise<void> {
  const orderId = await createOrderFromCart(formData);
  if (!orderId) redirect("/basket");
  revalidatePath("/orders");
  revalidatePath("/sales");
  revalidatePath("/printing");
  revalidatePath("/");
  redirect(`/orders/${orderId}`);
}

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  const status = str(formData.get("status")) as OrderStatus;
  if (!id || !ORDER_STATUSES.includes(status)) return;
  await db.update(orders).set({ status, updatedAt: new Date() }).where(eq(orders.id, id));
  if (status === "delivered" || status === "completed") {
    const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
    for (const line of lines) {
      if (line.bookId) {
        const [book] = await db.select({ printCount: books.printCount }).from(books).where(eq(books.id, line.bookId)).limit(1);
        if (book) await db.update(books).set({ printCount: book.printCount + line.quantity }).where(eq(books.id, line.bookId));
      }
    }
  }
  await logActivity("تحديث حالة الطلب", "order", id, status);
  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/");
}

export async function recordPayment(formData: FormData): Promise<void> {
  const saleId = toNumber(formData.get("saleId"));
  const amount = round2(toNumber(formData.get("amount"), 0));
  if (!saleId || amount <= 0) return;
  const [sale] = await db.select().from(sales).where(eq(sales.id, saleId)).limit(1);
  if (!sale) return;
  const paid = round2(Math.min(Number(sale.total), Number(sale.paid) + amount));
  const remaining = round2(Number(sale.total) - paid);
  const status: "paid" | "partial" | "unpaid" = remaining <= 0 ? "paid" : paid > 0 ? "partial" : "unpaid";
  await db.update(sales).set({ paid, remaining, status }).where(eq(sales.id, saleId));
  await db.insert(payments).values({ saleId, amount, method: str(formData.get("method"), "cash") });
  if (sale.orderId) await db.update(orders).set({ paid, updatedAt: new Date() }).where(eq(orders.id, sale.orderId));
  await logActivity("تسجيل دفعة", "sale", saleId, `${amount} ج.م`);
  revalidatePath("/sales");
  revalidatePath("/");
}

export async function createPrintJob(formData: FormData): Promise<void> {
  const bookId = toNumber(formData.get("bookId"));
  const partId = optNumber(formData.get("partId")) || null;
  const copies = Math.max(1, Math.floor(toNumber(formData.get("copies"), 1)));
  if (!bookId) return;
  const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
  if (!book) return;
  const part = partId
    ? (await db.select().from(bookParts).where(eq(bookParts.id, partId)).limit(1))[0]
    : undefined;
  const pages = part ? part.toPage - part.fromPage + 1 : book.pageCount;
  const colorMode = (str(formData.get("colorMode"), part?.colorMode ?? (book.isColored ? "color" : "bw")) === "color"
    ? "color"
    : "bw") as "bw" | "color";
  const duplex = str(formData.get("duplex"), "on") !== "off";
  const cfg = await getPricingConfig();
  const quote = calculateQuote({ pages, colorMode, duplex, quantity: copies, bindingType: "auto" }, cfg);
  const settings = await getSettings();

  await db.insert(printJobs).values({
    jobNumber: uid("PRN"),
    bookId,
    partId,
    orderId: optNumber(formData.get("orderId")) || null,
    title: part ? `${book.title} – ${part.name}` : book.title,
    printerName: str(formData.get("printerName"), settings.defaultPrinter ?? "الطابعة الافتراضية"),
    pages,
    sheets: quote.sheets,
    copies,
    colorMode,
    duplex,
    status: "prepared",
    cost: round2(quote.unitCost * copies),
    notes: str(formData.get("notes")) || null,
  });
  await logActivity("تجهيز عملية طباعة", "book", bookId, `${pages} صفحة`);
  revalidatePath("/printing");
  revalidatePath("/");
}

async function consumePaper(sheets: number, copies: number, reference: string) {
  const papers = await db
    .select()
    .from(materials)
    .where(and(eq(materials.isDeleted, false), eq(materials.category, "paper")))
    .orderBy(asc(materials.id));
  if (papers.length === 0) return;
  const paper = papers.find((p) => p.name.includes("80")) ?? papers[0];
  const needed = Math.max(0, sheets * copies);
  const deducted = Math.min(Number(paper.quantity), needed);
  await db
    .update(materials)
    .set({ quantity: round2(Number(paper.quantity) - deducted) })
    .where(eq(materials.id, paper.id));
  await db.insert(inventoryTransactions).values({
    materialId: paper.id,
    type: "out",
    quantity: deducted,
    note: needed > deducted ? `صرف تلقائي – رصيد غير كافٍ (المطلوب ${needed})` : "صرف تلقائي بعد تأكيد الطباعة",
    reference,
  });
}

export async function setPrintJobStatus(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  const status = str(formData.get("status")) as JobStatus;
  if (!id || !JOB_STATUSES.includes(status)) return;
  const [job] = await db.select().from(printJobs).where(eq(printJobs.id, id)).limit(1);
  if (!job) return;
  // Guard: completed / failed / cancelled jobs cannot be confirmed or moved backwards.
  if (["failed", "cancelled", "completed"].includes(job.status) && status !== job.status) return;
  if (job.status === "printing" && status === "opened") return;

  const stamp = new Date();
  await db
    .update(printJobs)
    .set({
      status,
      openedAt: status === "opened" || status === "printing" ? stamp : job.openedAt,
      confirmedAt: status === "confirmed" || status === "completed" ? (job.confirmedAt ?? stamp) : job.confirmedAt,
      completedAt: status === "completed" ? stamp : job.completedAt,
    })
    .where(eq(printJobs.id, id));

  const alreadyConfirmed = Boolean(job.confirmedAt);
  if ((status === "confirmed" || status === "completed") && !alreadyConfirmed) {
    if (job.bookId) {
      const [book] = await db.select({ printCount: books.printCount }).from(books).where(eq(books.id, job.bookId)).limit(1);
      if (book) {
        await db.update(books).set({ printCount: book.printCount + job.copies, updatedAt: stamp }).where(eq(books.id, job.bookId));
      }
    }
    if (job.partId) {
      const [part] = await db.select({ printCount: bookParts.printCount }).from(bookParts).where(eq(bookParts.id, job.partId)).limit(1);
      if (part) {
        await db.update(bookParts).set({ printCount: part.printCount + job.copies }).where(eq(bookParts.id, job.partId));
      }
    }
    await consumePaper(job.sheets, job.copies, job.jobNumber);
    if (job.orderId) {
      const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, job.orderId)).limit(1);
      if (order) {
        const jobs = await db.select().from(printJobs).where(eq(printJobs.orderId, order.id));
        const allConfirmed = jobs.every((j) => j.id === id || Boolean(j.confirmedAt));
        if (allConfirmed) {
          await db.update(orders).set({ status: "completed", updatedAt: stamp }).where(eq(orders.id, order.id));
        } else {
          await db.update(orders).set({ status: "printing", updatedAt: stamp }).where(eq(orders.id, order.id));
        }
      }
    }
    await logActivity("تأكيد الطباعة يدوياً", "print_job", id, job.title);
  } else {
    await logActivity(`تحديث عملية طباعة إلى: ${status}`, "print_job", id, job.title);
  }

  revalidatePath("/printing");
  revalidatePath("/orders");
  revalidatePath("/inventory");
  revalidatePath("/");
}

export async function addMaterial(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  if (!name) return;
  const quantity = round2(toNumber(formData.get("quantity"), 0));
  const [material] = await db
    .insert(materials)
    .values({
      name,
      category: (str(formData.get("category"), "paper") as "paper" | "wire" | "cover" | "finishing" | "other"),
      unit: str(formData.get("unit"), "قطعة"),
      quantity,
      minQuantity: round2(toNumber(formData.get("minQuantity"), 0)),
      unitCost: round2(toNumber(formData.get("unitCost"), 0)),
    })
    .returning();
  if (quantity > 0) {
    await db.insert(inventoryTransactions).values({
      materialId: material.id,
      type: "in",
      quantity,
      note: "رصيد أول المدة / إضافة خامة جديدة",
      reference: "OPENING",
    });
  }
  await logActivity("إضافة خامة للمخزون", "material", material.id, name);
  revalidatePath("/inventory");
}

export async function stockMove(formData: FormData): Promise<void> {
  const materialId = toNumber(formData.get("materialId"));
  const type = str(formData.get("type"), "in") as "in" | "out" | "adjust";
  const quantity = round2(toNumber(formData.get("quantity"), 0));
  if (!materialId || quantity < 0) return;
  const [material] = await db.select().from(materials).where(eq(materials.id, materialId)).limit(1);
  if (!material) return;
  const next =
    type === "in"
      ? round2(Number(material.quantity) + quantity)
      : type === "out"
        ? round2(Math.max(0, Number(material.quantity) - quantity))
        : quantity;
  await db.update(materials).set({ quantity: next }).where(eq(materials.id, materialId));
  await db.insert(inventoryTransactions).values({
    materialId,
    type,
    quantity,
    note: str(formData.get("note")) || null,
    reference: str(formData.get("reference")) || null,
  });
  await logActivity(
    type === "in" ? "إضافة مشتريات" : type === "out" ? "صرف خامة" : "جرد / تصحيح مخزون",
    "material",
    materialId,
    `${quantity} ${material.unit}`,
  );
  revalidatePath("/inventory");
  revalidatePath("/");
}
