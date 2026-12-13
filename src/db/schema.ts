import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Money / percentages: numeric(12,2) mapped to JS numbers. */
const money = (name: string) =>
  numeric(name, { precision: 12, scale: 2, mode: "number" }).notNull().default(0);
const qty = (name: string) =>
  numeric(name, { precision: 12, scale: 2, mode: "number" }).notNull().default(0);

/* ------------------------------------------------------------------ */
/* Academic structure                                                  */
/* ------------------------------------------------------------------ */

export const stages = pgTable("stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const grades = pgTable(
  "grades",
  {
    id: serial("id").primaryKey(),
    stageId: integer("stage_id")
      .notNull()
      .references(() => stages.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("grades_stage_idx").on(t.stageId)],
);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#2563EB"),
  sortOrder: integer("sort_order").notNull().default(0),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
  discountPercent: money("discount_percent"),
  notes: text("notes"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Books, parts, PDF versions                                          */
/* ------------------------------------------------------------------ */

export const books = pgTable(
  "books",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    stageId: integer("stage_id").references(() => stages.id, { onDelete: "set null" }),
    gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    academicYear: text("academic_year").notNull().default("2025 / 2026"),
    description: text("description"),
    printingNotes: text("printing_notes"),
    status: text("status").$type<"draft" | "active" | "archived">().notNull().default("active"),
    pageCount: integer("page_count").notNull().default(0),
    originalFileName: text("original_file_name"),
    storageName: text("storage_name"),
    coverColor: text("cover_color").notNull().default("#1E3A8A"),
    isSolved: boolean("is_solved").notNull().default(false),
    isColored: boolean("is_colored").notNull().default(false),
    isBooklet: boolean("is_booklet").notNull().default(false),
    priceOverride: money("price_override"),
    printCount: integer("print_count").notNull().default(0),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("books_teacher_idx").on(t.teacherId),
    index("books_grade_idx").on(t.gradeId),
    index("books_favorite_idx").on(t.isFavorite),
  ],
);

export const pdfVersions = pgTable(
  "pdf_versions",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    storageName: text("storage_name").notNull(),
    pageCount: integer("page_count").notNull().default(0),
    note: text("note"),
    isCurrent: boolean("is_current").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pdf_versions_book_idx").on(t.bookId)],
);

export const bookParts = pgTable(
  "book_parts",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    fromPage: integer("from_page").notNull(),
    toPage: integer("to_page").notNull(),
    colorMode: text("color_mode").$type<"bw" | "color">().notNull().default("bw"),
    duplex: boolean("duplex").notNull().default(true),
    bindingType: text("binding_type").notNull().default("wire-medium"),
    notes: text("notes"),
    priceOverride: money("price_override"),
    addLibraryCover: boolean("add_library_cover").notNull().default(false),
    libraryCoverName: text("library_cover_name"),
    studentName: text("student_name"),
    storageName: text("storage_name"),
    printCount: integer("print_count").notNull().default(0),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("book_parts_book_idx").on(t.bookId)],
);

/* ------------------------------------------------------------------ */
/* Students, basket, orders, sales                                     */
/* ------------------------------------------------------------------ */

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
  notes: text("notes"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cartItems = pgTable("cart_items", {
  id: serial("id").primaryKey(),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
  quantity: integer("quantity").notNull().default(1),
  colorMode: text("color_mode").$type<"bw" | "color">().notNull().default("bw"),
  duplex: boolean("duplex").notNull().default(true),
  bindingType: text("binding_type").notNull().default("wire-medium"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    studentName: text("student_name").notNull(),
    studentPhone: text("student_phone"),
    status: text("status")
      .$type<"new" | "processing" | "ready" | "printing" | "completed" | "delivered" | "cancelled">()
      .notNull()
      .default("new"),
    subtotal: money("subtotal"),
    discount: money("discount"),
    total: money("total"),
    paid: money("paid"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("orders_number_uq").on(t.orderNumber)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    teacherName: text("teacher_name"),
    pages: integer("pages").notNull().default(0),
    sheets: integer("sheets").notNull().default(0),
    colorMode: text("color_mode").$type<"bw" | "color">().notNull().default("bw"),
    duplex: boolean("duplex").notNull().default(true),
    bindingType: text("binding_type").notNull().default("wire-medium"),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: money("unit_price"),
    unitCost: money("unit_cost"),
    lineTotal: money("line_total"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    invoiceNumber: text("invoice_number").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    total: money("total"),
    discount: money("discount"),
    paid: money("paid"),
    remaining: money("remaining"),
    cost: money("cost"),
    paymentMethod: text("payment_method")
      .$type<"cash" | "partial" | "credit">()
      .notNull()
      .default("cash"),
    status: text("status").$type<"paid" | "partial" | "unpaid">().notNull().default("paid"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sales_number_uq").on(t.invoiceNumber)],
);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").references(() => sales.id, { onDelete: "cascade" }),
  amount: money("amount"),
  method: text("method").notNull().default("cash"),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Printing                                                            */
/* ------------------------------------------------------------------ */

export const printers = pgTable("printers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const printJobs = pgTable(
  "print_jobs",
  {
    id: serial("id").primaryKey(),
    jobNumber: text("job_number").notNull(),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    printerName: text("printer_name").notNull().default("Foxit PDF Reader"),
    pages: integer("pages").notNull().default(0),
    sheets: integer("sheets").notNull().default(0),
    copies: integer("copies").notNull().default(1),
    colorMode: text("color_mode").$type<"bw" | "color">().notNull().default("bw"),
    duplex: boolean("duplex").notNull().default(true),
    status: text("status")
      .$type<"prepared" | "opened" | "printing" | "confirmed" | "completed" | "failed" | "cancelled">()
      .notNull()
      .default("prepared"),
    cost: money("cost"),
    notes: text("notes"),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("print_jobs_number_uq").on(t.jobNumber)],
);

/* ------------------------------------------------------------------ */
/* Inventory & pricing                                                 */
/* ------------------------------------------------------------------ */

export const materials = pgTable("materials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category")
    .$type<"paper" | "wire" | "cover" | "finishing" | "other">()
    .notNull()
    .default("paper"),
  unit: text("unit").notNull().default("ورقة"),
  quantity: qty("quantity"),
  minQuantity: qty("min_quantity"),
  unitCost: money("unit_cost"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryTransactions = pgTable(
  "inventory_transactions",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    type: text("type").$type<"in" | "out" | "adjust">().notNull(),
    quantity: qty("quantity"),
    note: text("note"),
    reference: text("reference"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inventory_tx_material_idx").on(t.materialId)],
);

export const bindingTypes = pgTable("binding_types", {
  id: serial("id").primaryKey(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  price: money("price"),
  minSheets: integer("min_sheets").notNull().default(0),
  maxSheets: integer("max_sheets").notNull().default(999),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const pricingSettings = pgTable("pricing_settings", {
  id: integer("id").primaryKey().default(1),
  paperBwOne: money("paper_bw_one"),
  paperBwDuplex: money("paper_bw_duplex"),
  paperColorOne: money("paper_color_one"),
  paperColorDuplex: money("paper_color_duplex"),
  wireSmallPrice: money("wire_small_price"),
  wireMediumPrice: money("wire_medium_price"),
  wireLargePrice: money("wire_large_price"),
  staplePrice: money("staple_price"),
  plasticCoverPrice: money("plastic_cover_price"),
  cardboardPrice: money("cardboard_price"),
  extraMaterialsPrice: money("extra_materials_price"),
  marginPercent: money("margin_percent"),
  teacherDiscountPercent: money("teacher_discount_percent"),
  quantityDiscountPercent: money("quantity_discount_percent"),
  quantityDiscountThreshold: integer("quantity_discount_threshold").notNull().default(5),
  roundingMode: text("rounding_mode")
    .$type<"none" | "nearest" | "up" | "down">()
    .notNull()
    .default("nearest"),
  roundingStep: money("rounding_step"),
  smallMaxSheets: integer("small_max_sheets").notNull().default(40),
  mediumMaxSheets: integer("medium_max_sheets").notNull().default(80),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const priceHistory = pgTable("price_history", {
  id: serial("id").primaryKey(),
  entity: text("entity").notNull(),
  entityId: integer("entity_id").notNull(),
  oldPrice: money("old_price"),
  newPrice: money("new_price"),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Settings, logs, backups                                             */
/* ------------------------------------------------------------------ */

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: serial("id").primaryKey(),
    action: text("action").notNull(),
    entity: text("entity").notNull().default("system"),
    entityId: integer("entity_id"),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_logs_created_idx").on(t.createdAt)],
);

export const backupHistory = pgTable("backup_history", {
  id: serial("id").primaryKey(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  kind: text("kind").notNull().default("manual"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Book = typeof books.$inferSelect;
export type BookPart = typeof bookParts.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type PricingSettings = typeof pricingSettings.$inferSelect;
export type Material = typeof materials.$inferSelect;
export type PrintJob = typeof printJobs.$inferSelect;
export type CartItem = typeof cartItems.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type Stage = typeof stages.$inferSelect;
export type Grade = typeof grades.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
