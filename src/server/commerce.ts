import "server-only";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  backupHistory,
  bookParts,
  books,
  cartItems,
  inventoryTransactions,
  materials,
  orderItems,
  orders,
  printJobs,
  sales,
  teachers,
  type Book,
  type BookPart,
  type CartItem,
  type Material,
  type Order,
  type OrderItem,
  type PrintJob,
  type Sale,
} from "@/db/schema";
import { calculateQuote, type Quote } from "@/lib/pricing";
import { getPricingConfig } from "./data";

export type CartLine = {
  cart: CartItem;
  book: Book;
  part: BookPart | null;
  teacherName: string | null;
  pages: number;
  quote: Quote;
};

export type CartSummary = {
  lines: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  cost: number;
  count: number;
};

export async function getCart(): Promise<CartSummary> {
  const cfg = await getPricingConfig();
  const rows = await db
    .select({
      cart: cartItems,
      book: books,
      part: bookParts,
      teacherName: teachers.name,
      teacherDiscount: teachers.discountPercent,
    })
    .from(cartItems)
    .innerJoin(books, eq(cartItems.bookId, books.id))
    .leftJoin(bookParts, eq(cartItems.partId, bookParts.id))
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .orderBy(asc(cartItems.id));

  const lines: CartLine[] = rows.map((r) => {
    const pages = r.part ? r.part.toPage - r.part.fromPage + 1 : r.book.pageCount;
    const override = r.cart.id ? null : null;
    const quote = calculateQuote(
      {
        pages,
        colorMode: r.cart.colorMode,
        duplex: r.cart.duplex,
        bindingType: r.cart.bindingType,
        quantity: r.cart.quantity,
        discountPercent: r.teacherDiscount ?? 0,
        priceOverride: r.part?.priceOverride ?? r.book.priceOverride ?? override,
      },
      cfg,
    );
    return { cart: r.cart, book: r.book, part: r.part, teacherName: r.teacherName, pages, quote };
  });

  return {
    lines,
    subtotal: round2(lines.reduce((s, l) => s + l.quote.lineTotal, 0)),
    discount: round2(lines.reduce((s, l) => s + l.quote.discountValue, 0)),
    total: round2(lines.reduce((s, l) => s + l.quote.total, 0)),
    cost: round2(lines.reduce((s, l) => s + l.quote.unitCost * l.cart.quantity, 0)),
    count: lines.reduce((s, l) => s + l.cart.quantity, 0),
  };
}

export type OrderWithItems = Order & { items: OrderItem[] };

export async function getOrders(limit?: number): Promise<OrderWithItems[]> {
  const query = db.select().from(orders).orderBy(desc(orders.createdAt));
  const orderRows = limit ? await query.limit(limit) : await query;
  if (orderRows.length === 0) return [];
  const items = await db.select().from(orderItems).orderBy(asc(orderItems.id));
  return orderRows.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
}

export async function getOrder(id: number): Promise<OrderWithItems | null> {
  const all = await getOrders();
  return all.find((o) => o.id === id) ?? null;
}

export async function getSales(): Promise<Sale[]> {
  return db.select().from(sales).orderBy(desc(sales.createdAt));
}

export type JobWithBook = PrintJob & { bookTitle: string | null };

export async function getPrintJobs(): Promise<JobWithBook[]> {
  const rows = await db
    .select({ job: printJobs, bookTitle: books.title })
    .from(printJobs)
    .leftJoin(books, eq(printJobs.bookId, books.id))
    .orderBy(desc(printJobs.createdAt));
  return rows.map((r) => ({ ...r.job, bookTitle: r.bookTitle }));
}

export async function getMaterials() {
  const list = await db
    .select()
    .from(materials)
    .where(eq(materials.isDeleted, false))
    .orderBy(asc(materials.category), asc(materials.name));
  const transactions = await db
    .select({
      tx: inventoryTransactions,
      materialName: materials.name,
      unit: materials.unit,
    })
    .from(inventoryTransactions)
    .innerJoin(materials, eq(inventoryTransactions.materialId, materials.id))
    .orderBy(desc(inventoryTransactions.createdAt))
    .limit(40);
  return { list, transactions };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

export async function getDashboard() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [bookRows, orderRows, itemRows, saleRows, jobRows, materialRows, logRows, teacherRows] = await Promise.all([
    db.select().from(books).where(eq(books.isDeleted, false)),
    db.select().from(orders),
    db.select().from(orderItems),
    db.select().from(sales),
    db.select().from(printJobs).orderBy(desc(printJobs.createdAt)),
    db.select().from(materials).where(eq(materials.isDeleted, false)),
    db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(8),
    db.select({ id: teachers.id, name: teachers.name }).from(teachers),
  ]);
  const teacherName = new Map(teacherRows.map((t) => [t.id, t.name]));
  const enrich = (b: Book) => ({ ...b, parts: partsByBook.get(b.id) ?? 0, teacherName: b.teacherId ? teacherName.get(b.teacherId) ?? null : null });

  const partCountRows = await db
    .select({ bookId: bookParts.bookId, count: sql<number>`count(*)::int` })
    .from(bookParts)
    .where(eq(bookParts.isDeleted, false))
    .groupBy(bookParts.bookId);
  const partsByBook = new Map(partCountRows.map((p) => [p.bookId, Number(p.count)]));
  const totalParts = partCountRows.reduce((s, p) => s + Number(p.count), 0);

  const todaysOrders = orderRows.filter((o) => new Date(o.createdAt) >= startOfDay);
  const todaysSales = saleRows.filter((s) => new Date(s.createdAt) >= startOfDay);
  const monthSales = saleRows.filter((s) => new Date(s.createdAt) >= startOfMonth);
  const todaysJobs = jobRows.filter((j) => new Date(j.createdAt) >= startOfDay);
  const monthCost = monthSales.reduce((s, r) => s + Number(r.cost), 0);
  const monthRevenue = monthSales.reduce((s, r) => s + Number(r.total), 0);

  const orderCounts = new Map<number, number>();
  for (const item of itemRows) {
    if (!item.bookId) continue;
    orderCounts.set(item.bookId, (orderCounts.get(item.bookId) ?? 0) + item.quantity);
  }
  const bookById = new Map(bookRows.map((b) => [b.id, b]));
  const topBooks = [...orderCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => ({ book: bookById.get(id), count }))
    .filter((r): r is { book: Book; count: number } => Boolean(r.book));

  const newBooks = [...bookRows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 4);
  const updatedBooks = [...bookRows].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)).slice(0, 4);
  const favorites = bookRows.filter((b) => b.isFavorite).slice(0, 4);
  const lowStock = materialRows.filter((m) => m.quantity <= m.minQuantity);
  const pendingOrders = orderRows.filter((o) => ["new", "processing", "ready", "printing"].includes(o.status));

  return {
    stats: {
      books: bookRows.length,
      parts: totalParts,
      todaySales: round2(todaysSales.reduce((s, r) => s + Number(r.total), 0)),
      todayOrders: todaysOrders.length,
      todayPrints: todaysJobs.length,
      monthSales: round2(monthRevenue),
      monthCost: round2(monthCost),
      monthProfit: round2(monthRevenue - monthCost),
      lowStock: lowStock.length,
      pendingOrders: pendingOrders.length,
    },
    topBooks,
    newBooks: newBooks.map(enrich),
    updatedBooks: updatedBooks.map(enrich),
    favorites: favorites.map(enrich),
    lowStock,
    pendingOrders: pendingOrders.slice(0, 5),
    recentJobs: jobRows.slice(0, 5),
    logs: logRows,
    sales: saleRows,
    monthSeries: monthSeries(saleRows),
  };
}

function monthSeries(saleRows: Sale[]) {
  const days = 7;
  const out: { label: string; value: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const value = saleRows
      .filter((s) => new Date(s.createdAt) >= d && new Date(s.createdAt) < next)
      .reduce((sum, s) => sum + Number(s.total), 0);
    out.push({
      label: new Intl.DateTimeFormat("ar-EG", { weekday: "short" }).format(d),
      value: round2(value),
    });
  }
  return out;
}

export async function getRecentBackups() {
  return db.select().from(backupHistory).orderBy(desc(backupHistory.createdAt)).limit(6);
}

export async function getTeacherSales() {
  const rows = await db
    .select({
      teacherId: teachers.id,
      teacherName: teachers.name,
      discount: teachers.discountPercent,
      booksCount: sql<number>`count(distinct ${books.id})::int`,
    })
    .from(teachers)
    .leftJoin(books, eq(books.teacherId, teachers.id))
    .groupBy(teachers.id, teachers.name, teachers.discountPercent)
    .orderBy(desc(sql`count(distinct ${books.id})`));

  const items = await db
    .select({ bookId: orderItems.bookId, quantity: orderItems.quantity, lineTotal: orderItems.lineTotal })
    .from(orderItems);
  const bookRows = await db.select({ id: books.id, teacherId: books.teacherId }).from(books);
  const teacherByBook = new Map(bookRows.map((b) => [b.id, b.teacherId]));

  return rows.map((r) => {
    const teacherItems = items.filter((i) => i.bookId && teacherByBook.get(i.bookId) === r.teacherId);
    return {
      ...r,
      soldCopies: teacherItems.reduce((s, i) => s + i.quantity, 0),
      revenue: round2(teacherItems.reduce((s, i) => s + Number(i.lineTotal), 0)),
    };
  });
}

export async function getMaterialOptions(): Promise<Material[]> {
  return db.select().from(materials).where(and(eq(materials.isDeleted, false), gte(materials.quantity, 0)));
}

export function round2(n: number) {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}
