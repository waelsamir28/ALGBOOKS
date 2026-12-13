import "server-only";
import { db } from "@/db";
import { cartItems, orderItems, orders, payments, printJobs, sales } from "@/db/schema";
import { getCart, round2 } from "@/server/commerce";
import { getSettings, logActivity } from "@/server/data";
import { str, toNumber, uid } from "@/lib/format";

export async function createOrderFromCart(formData: FormData): Promise<number | null> {
  const cart = await getCart();
  if (cart.lines.length === 0) return null;

  const studentName = str(formData.get("studentName"), "عميل نقدي");
  const studentPhone = str(formData.get("studentPhone")) || null;
  const extraDiscountPercent = Math.min(50, Math.max(0, toNumber(formData.get("discountPercent"), 0)));
  const paymentMethod = (str(formData.get("paymentMethod"), "cash") as "cash" | "partial" | "credit");
  const settings = await getSettings();

  const extraDiscount = round2((cart.total * extraDiscountPercent) / 100);
  const total = round2(cart.total - extraDiscount);
  const paid = Math.min(total, Math.max(0, round2(toNumber(formData.get("paid"), paymentMethod === "cash" ? total : 0))));
  const remaining = round2(total - paid);
  const status: "paid" | "partial" | "unpaid" = remaining <= 0 ? "paid" : paid > 0 ? "partial" : "unpaid";

  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: uid("ORD"),
      studentName,
      studentPhone,
      status: "new",
      subtotal: round2(cart.subtotal),
      discount: round2(cart.discount + extraDiscount),
      total,
      paid,
      notes: str(formData.get("notes")) || null,
    })
    .returning();

  await db.insert(orderItems).values(
    cart.lines.map((line) => ({
      orderId: order.id,
      bookId: line.book.id,
      partId: line.part?.id ?? null,
      title: line.part ? `${line.book.title} – ${line.part.name}` : line.book.title,
      teacherName: line.teacherName,
      pages: line.pages,
      sheets: line.quote.sheets,
      colorMode: line.cart.colorMode,
      duplex: line.cart.duplex,
      bindingType: line.quote.bindingType,
      quantity: line.cart.quantity,
      unitPrice: line.quote.unitPrice,
      unitCost: line.quote.unitCost,
      lineTotal: line.quote.total,
    })),
  );

  const [sale] = await db
    .insert(sales)
    .values({
      invoiceNumber: uid("INV"),
      orderId: order.id,
      customerName: studentName,
      total,
      discount: round2(cart.discount + extraDiscount),
      paid,
      remaining,
      cost: cart.cost,
      paymentMethod,
      status,
    })
    .returning();
  if (paid > 0) {
    await db.insert(payments).values({ saleId: sale.id, amount: paid, method: paymentMethod });
  }

  await db.insert(printJobs).values(
    cart.lines.map((line) => ({
      jobNumber: uid("PRN"),
      bookId: line.book.id,
      partId: line.part?.id ?? null,
      orderId: order.id,
      title: line.part ? `${line.book.title} – ${line.part.name}` : line.book.title,
      printerName: settings.defaultPrinter ?? "الطابعة الافتراضية",
      pages: line.pages,
      sheets: line.quote.sheets,
      copies: line.cart.quantity,
      colorMode: line.cart.colorMode,
      duplex: line.cart.duplex,
      status: "prepared" as const,
      cost: round2(line.quote.unitCost * line.cart.quantity),
    })),
  );

  await db.delete(cartItems);
  await logActivity("إنشاء طلب وإصدار فاتورة", "order", order.id, `${order.orderNumber} – ${total} ج.م`);
  return order.id;
}

