import "dotenv/config";
import { db, pool } from "./index";
import {
  activityLogs,
  appSettings,
  bindingTypes,
  bookParts,
  books,
  grades,
  inventoryTransactions,
  materials,
  orderItems,
  orders,
  payments,
  pdfVersions,
  pricingSettings,
  printJobs,
  printers,
  sales,
  stages,
  students,
  subjects,
  teachers,
} from "./schema";
import { DEFAULT_PRICING, calculateQuote } from "../lib/pricing";
import { DEFAULT_SETTINGS } from "../lib/constants";

const now = new Date();
const daysAgo = (d: number, h = 0) => new Date(now.getTime() - d * 86400000 - h * 3600000);

async function main() {
  const existing = await db.select({ id: stages.id }).from(stages).limit(1);
  if (existing.length > 0) {
    console.log("Seed skipped: database already contains data.");
    await pool.end();
    return;
  }

  /* ------------------------------ settings ----------------------------- */
  await db.insert(pricingSettings).values({ id: 1, ...DEFAULT_PRICING }).onConflictDoNothing();
  await db
    .insert(appSettings)
    .values(
      Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value })),
    )
    .onConflictDoNothing();

  /* ----------------------------- academic ----------------------------- */
  const stageRows = await db
    .insert(stages)
    .values([
      { name: "المرحلة الابتدائية", sortOrder: 1 },
      { name: "المرحلة الإعدادية", sortOrder: 2 },
      { name: "المرحلة الثانوية", sortOrder: 3 },
    ])
    .returning();

  const gradeValues = [
    { stageId: stageRows[0].id, name: "الأول الابتدائي", sortOrder: 1 },
    { stageId: stageRows[0].id, name: "الثاني الابتدائي", sortOrder: 2 },
    { stageId: stageRows[0].id, name: "الثالث الابتدائي", sortOrder: 3 },
    { stageId: stageRows[0].id, name: "الرابع الابتدائي", sortOrder: 4 },
    { stageId: stageRows[0].id, name: "الخامس الابتدائي", sortOrder: 5 },
    { stageId: stageRows[0].id, name: "السادس الابتدائي", sortOrder: 6 },
    { stageId: stageRows[1].id, name: "الأول الإعدادي", sortOrder: 7 },
    { stageId: stageRows[1].id, name: "الثاني الإعدادي", sortOrder: 8 },
    { stageId: stageRows[1].id, name: "الثالث الإعدادي", sortOrder: 9 },
    { stageId: stageRows[2].id, name: "الأول الثانوي", sortOrder: 10 },
    { stageId: stageRows[2].id, name: "الثاني الثانوي", sortOrder: 11 },
    { stageId: stageRows[2].id, name: "الثالث الثانوي", sortOrder: 12 },
  ];
  const gradeRows = await db.insert(grades).values(gradeValues).returning();
  const G = (name: string) => gradeRows.find((g) => g.name === name)!;
  const stageOf = (gradeName: string) => G(gradeName).stageId;

  const subjectRows = await db
    .insert(subjects)
    .values([
      { name: "اللغة العربية", color: "#1D4ED8", sortOrder: 1 },
      { name: "الرياضيات", color: "#B91C1C", sortOrder: 2 },
      { name: "العلوم", color: "#047857", sortOrder: 3 },
      { name: "اللغة الإنجليزية", color: "#7C3AED", sortOrder: 4 },
      { name: "الدراسات الاجتماعية", color: "#B45309", sortOrder: 5 },
      { name: "الفيزياء", color: "#0E7490", sortOrder: 6 },
      { name: "الكيمياء", color: "#C2410C", sortOrder: 7 },
      { name: "الأحياء", color: "#15803D", sortOrder: 8 },
      { name: "الجيولوجيا", color: "#4D7C0F", sortOrder: 9 },
      { name: "الفلسفة والمنطق", color: "#6D28D9", sortOrder: 10 },
      { name: "التاريخ", color: "#9A3412", sortOrder: 11 },
      { name: "اللغة الفرنسية", color: "#0369A1", sortOrder: 12 },
    ])
    .returning();
  const S = (name: string) => subjectRows.find((s) => s.name === name)!;

  const teacherRows = await db
    .insert(teachers)
    .values([
      { name: "أ. محمود عبد العال", phone: "01001234567", subjectId: S("اللغة العربية").id, discountPercent: 10 },
      { name: "أ. سامي فؤاد", phone: "01112345678", subjectId: S("الرياضيات").id, discountPercent: 15 },
      { name: "أ. هالة منصور", phone: "01223456789", subjectId: S("الفيزياء").id, discountPercent: 10 },
      { name: "أ. كريم السيد", phone: "01034567890", subjectId: S("الكيمياء").id, discountPercent: 5 },
      { name: "أ. نهى عادل", phone: "01145678901", subjectId: S("الأحياء").id, discountPercent: 12 },
      { name: "أ. أحمد الشريف", phone: "01256789012", subjectId: S("اللغة الإنجليزية").id, discountPercent: 8 },
      { name: "أ. مصطفى جابر", phone: "01067890123", subjectId: S("التاريخ").id, discountPercent: 10 },
      { name: "أ. هبة رمضان", phone: "01178901234", subjectId: S("العلوم").id, discountPercent: 5 },
      { name: "أ. أميرة يوسف", phone: "01289012345", subjectId: S("اللغة الفرنسية").id, discountPercent: 10 },
      { name: "أ. وليد الشناوي", phone: "01090123456", subjectId: S("الفلسفة والمنطق").id, discountPercent: 7 },
    ])
    .returning();
  const T = (name: string) => teacherRows.find((t) => t.name === name)!;

  /* ------------------------------- books ------------------------------ */
  const bookSeed = [
    { title: "مذكرة اللغة العربية – النحو والبلاغة", teacher: "أ. محمود عبد العال", subject: "اللغة العربية", grade: "الثالث الثانوي", pages: 184, solved: true, colored: false, color: "#1E3A8A", notes: "طباعة أبيض وأسود – ورق 80 جم – سلك متوسط" },
    { title: "مذكرة الرياضيات – التفاضل والتكامل", teacher: "أ. سامي فؤاد", subject: "الرياضيات", grade: "الثالث الثانوي", pages: 220, solved: true, colored: false, color: "#B91C1C", notes: "مراجعة نهائية + نماذج امتحانات" },
    { title: "مذكرة الفيزياء – الكهرباء والمغناطيسية", teacher: "أ. هالة منصور", subject: "الفيزياء", grade: "الثالث الثانوي", pages: 156, solved: false, colored: false, color: "#0E7490", notes: "رسومات توضيحية – يُفضل ورق 90 جم" },
    { title: "مذكرة الكيمياء العضوية", teacher: "أ. كريم السيد", subject: "الكيمياء", grade: "الثالث الثانوي", pages: 132, solved: false, colored: true, color: "#C2410C", notes: "صفحات المعادلات بالكامل ألوان" },
    { title: "مذكرة الأحياء – الوراثة", teacher: "أ. نهى عادل", subject: "الأحياء", grade: "الثالث الثانوي", pages: 98, solved: true, colored: false, color: "#15803D", notes: "طباعة وجهين" },
    { title: "مذكرة اللغة الإنجليزية – القواعد", teacher: "أ. أحمد الشريف", subject: "اللغة الإنجليزية", grade: "الثاني الثانوي", pages: 144, solved: false, colored: false, color: "#7C3AED", notes: "Booklet للامتحانات" },
    { title: "مذكرة الدراسات الاجتماعية", teacher: "أ. مصطفى جابر", subject: "الدراسات الاجتماعية", grade: "الثالث الإعدادي", pages: 112, solved: true, colored: false, color: "#B45309", notes: "خرائط ملونة في الصفحات 40-56" },
    { title: "مذكرة العلوم – الترم الأول", teacher: "أ. هبة رمضان", subject: "العلوم", grade: "الثاني الإعدادي", pages: 88, solved: false, colored: false, color: "#047857", notes: "طباعة أبيض وأسود" },
    { title: "مذكرة الرياضيات – الجبر", teacher: "أ. سامي فؤاد", subject: "الرياضيات", grade: "الأول الإعدادي", pages: 76, solved: true, colored: false, color: "#1D4ED8", notes: "سلك صغير" },
    { title: "مذكرة اللغة العربية – الإملاء", teacher: "أ. محمود عبد العال", subject: "اللغة العربية", grade: "الرابع الابتدائي", pages: 48, solved: false, colored: true, color: "#2563EB", notes: "ألوان – تدبيس" },
    { title: "مذكرة اللغة الإنجليزية – Phonics", teacher: "أ. أميرة يوسف", subject: "اللغة الإنجليزية", grade: "الثاني الابتدائي", pages: 40, solved: false, colored: true, color: "#0369A1", notes: "رسومات ألوان" },
    { title: "مذكرة الجيولوجيا", teacher: "أ. نهى عادل", subject: "الجيولوجيا", grade: "الثالث الثانوي", pages: 120, solved: true, colored: false, color: "#4D7C0F", notes: "طباعة أبيض وأسود – 80 جم" },
    { title: "مذكرة الفلسفة والمنطق", teacher: "أ. وليد الشناوي", subject: "الفلسفة والمنطق", grade: "الثالث الثانوي", pages: 96, solved: false, colored: false, color: "#6D28D9", notes: "" },
    { title: "مذكرة الفرنسية – Vocabulaire", teacher: "أ. أميرة يوسف", subject: "اللغة الفرنسية", grade: "الأول الثانوي", pages: 84, solved: true, colored: false, color: "#0369A1", notes: "وجه واحد" },
    { title: "ملخص التاريخ – العصر الحديث", teacher: "أ. مصطفى جابر", subject: "التاريخ", grade: "الثالث الثانوي", pages: 64, solved: false, colored: false, color: "#9A3412", notes: "طباعة وجهين – سلك صغير" },
  ];

  const bookRows = await db
    .insert(books)
    .values(
      bookSeed.map((b, i) => ({
        title: b.title,
        stageId: stageOf(b.grade),
        gradeId: G(b.grade).id,
        subjectId: S(b.subject).id,
        teacherId: T(b.teacher).id,
        academicYear: "2025 / 2026",
        description: `${b.title} – إعداد ${b.teacher} – ${b.subject} – ${b.grade}.`,
        printingNotes: b.notes,
        pageCount: b.pages,
        coverColor: b.color,
        isSolved: b.solved,
        isColored: b.colored,
        isBooklet: b.title.includes("English") || i === 5,
        isFavorite: i < 4,
        printCount: (i * 7) % 31,
        originalFileName: `${b.title}.pdf`,
        createdAt: daysAgo(28 - i),
        updatedAt: daysAgo(i % 5),
      })),
    )
    .returning();
  const B = (i: number) => bookRows[i];

  await db.insert(pdfVersions).values(
    bookRows.map((b) => ({
      bookId: b.id,
      fileName: b.originalFileName ?? "book.pdf",
      storageName: "seed",
      pageCount: b.pageCount,
      isCurrent: true,
      note: "النسخة الأصلية المستوردة",
    })),
  );

  const partRows = await db
    .insert(bookParts)
    .values([
      { bookId: B(0).id, name: "الجزء الأول – النحو", fromPage: 1, toPage: 92, colorMode: "bw" as const, duplex: true, bindingType: "wire-medium", notes: "ورق 80 جم", addLibraryCover: true, libraryCoverName: "غلاف المكتبة – عربي", printCount: 9 },
      { bookId: B(0).id, name: "الجزء الثاني – البلاغة", fromPage: 93, toPage: 184, colorMode: "bw" as const, duplex: true, bindingType: "wire-medium", notes: "بدون إجابات", printCount: 7 },
      { bookId: B(1).id, name: "الجزء الأول – التفاضل", fromPage: 1, toPage: 110, duplex: true, bindingType: "wire-large", colorMode: "bw" as const, notes: "مراجعة شاملة", printCount: 12 },
      { bookId: B(1).id, name: "الجزء الثاني – التكامل", fromPage: 111, toPage: 220, duplex: true, bindingType: "wire-large", colorMode: "bw" as const, notes: "نماذج امتحانات", printCount: 10 },
      { bookId: B(2).id, name: "الجزء الأول", fromPage: 1, toPage: 78, duplex: true, colorMode: "bw" as const, bindingType: "wire-medium", notes: "", printCount: 4 },
      { bookId: B(2).id, name: "الجزء الثاني", fromPage: 79, toPage: 156, duplex: true, colorMode: "bw" as const, bindingType: "wire-medium", notes: "", printCount: 3 },
      { bookId: B(3).id, name: "الملون – كامل المذكرة", fromPage: 1, toPage: 132, duplex: false, colorMode: "color" as const, bindingType: "wire-medium", notes: "ألوان وجه واحد", printCount: 5 },
      { bookId: B(5).id, name: "كتيب الامتحانات", fromPage: 100, toPage: 144, duplex: true, colorMode: "bw" as const, bindingType: "staple", notes: "Booklet – تدبيس", priceOverride: 18, printCount: 8 },
      { bookId: B(6).id, name: "الخرائط الملونة", fromPage: 40, toPage: 56, duplex: false, colorMode: "color" as const, bindingType: "staple", notes: "ألوان", priceOverride: 12, printCount: 2 },
    ])
    .returning();

  /* ----------------------------- materials ---------------------------- */
  const materialRows = await db
    .insert(materials)
    .values([
      { name: "ورق A4 – 80 جم", category: "paper" as const, unit: "ورقة", quantity: 120, minQuantity: 500, unitCost: 0.85 },
      { name: "ورق A4 – 70 جم", category: "paper" as const, unit: "ورقة", quantity: 2400, minQuantity: 400, unitCost: 0.65 },
      { name: "ورق A4 – 90 جم", category: "paper" as const, unit: "ورقة", quantity: 620, minQuantity: 200, unitCost: 1.1 },
      { name: "سلك صغير", category: "wire" as const, unit: "قطعة", quantity: 85, minQuantity: 50, unitCost: 3.5 },
      { name: "سلك متوسط", category: "wire" as const, unit: "قطعة", quantity: 40, minQuantity: 50, unitCost: 5 },
      { name: "سلك كبير", category: "wire" as const, unit: "قطعة", quantity: 62, minQuantity: 30, unitCost: 7.5 },
      { name: "غلاف بلاستيك شفاف", category: "cover" as const, unit: "قطعة", quantity: 310, minQuantity: 100, unitCost: 2.5 },
      { name: "كرتون خلفي", category: "cover" as const, unit: "قطعة", quantity: 180, minQuantity: 80, unitCost: 1.75 },
      { name: "دبابيس تدبيس", category: "finishing" as const, unit: "علبة", quantity: 14, minQuantity: 10, unitCost: 12 },
    ])
    .returning();

  await db.insert(inventoryTransactions).values([
    { materialId: materialRows[0].id, type: "in" as const, quantity: 2000, note: "رصيد أول المدة", reference: "INV-OPEN", createdAt: daysAgo(30) },
    { materialId: materialRows[0].id, type: "out" as const, quantity: 1880, note: "تشغيل طباعة الأسبوع الأول", reference: "PRINT-W1", createdAt: daysAgo(20) },
    { materialId: materialRows[3].id, type: "in" as const, quantity: 150, note: "مشتريات من المورد", reference: "PO-1042", createdAt: daysAgo(14) },
    { materialId: materialRows[3].id, type: "out" as const, quantity: 65, note: "صرف على الطلبات المكتملة", reference: "ORD-BATCH", createdAt: daysAgo(6) },
    { materialId: materialRows[6].id, type: "in" as const, quantity: 400, note: "مشتريات أغلفة", reference: "PO-1055", createdAt: daysAgo(9) },
    { materialId: materialRows[7].id, type: "out" as const, quantity: 30, note: "تغليف الكتب", reference: "ORD-1205", createdAt: daysAgo(2) },
  ]);

  await db.insert(bindingTypes).values([
    { key: "wire-small", name: "سلك صغير", price: 6, minSheets: 0, maxSheets: 40, sortOrder: 1 },
    { key: "wire-medium", name: "سلك متوسط", price: 9, minSheets: 41, maxSheets: 80, sortOrder: 2 },
    { key: "wire-large", name: "سلك كبير", price: 13, minSheets: 81, maxSheets: 999, sortOrder: 3 },
    { key: "staple", name: "تدبيس", price: 3, minSheets: 0, maxSheets: 30, sortOrder: 4 },
  ]);

  await db.insert(printers).values([
    { name: "HP LaserJet Pro M404", isDefault: true, notes: "طابعة ليزر – أبيض وأسود" },
    { name: "Epson EcoTank L3250", notes: "ألوان – للخرائط والرسومات" },
  ]);

  /* --------------------------- students/orders ------------------------ */
  const studentRows = await db
    .insert(students)
    .values([
      { name: "محمد أحمد سيد", phone: "01011112222", gradeId: G("الثالث الثانوي").id },
      { name: "سارة إبراهيم حسن", phone: "01022223333", gradeId: G("الثالث الثانوي").id },
      { name: "يوسف عمرو سالم", phone: "01033334444", gradeId: G("الثاني الثانوي").id },
      { name: "مريم خالد فؤاد", phone: "01044445555", gradeId: G("الثالث الإعدادي").id },
      { name: "أحمد عادل محمود", phone: "01055556666", gradeId: G("الأول الثانوي").id },
    ])
    .returning();

  type OrderSpec = {
    number: string;
    student: string;
    status: "new" | "processing" | "ready" | "printing" | "completed" | "delivered" | "cancelled";
    day: number;
    items: { bookIndex: number; partIndex?: number; quantity?: number }[];
    paidRatio: number;
    method: "cash" | "partial" | "credit";
  };

  const orderSpecs: OrderSpec[] = [
    { number: "ORD-1001", student: studentRows[0].name, status: "delivered", day: 12, items: [{ bookIndex: 0, partIndex: 0 }, { bookIndex: 1, partIndex: 2, quantity: 1 }, { bookIndex: 3, quantity: 1 }], paidRatio: 1, method: "cash" },
    { number: "ORD-1002", student: studentRows[1].name, status: "completed", day: 8, items: [{ bookIndex: 2, partIndex: 4 }, { bookIndex: 7, quantity: 2 }], paidRatio: 1, method: "cash" },
    { number: "ORD-1003", student: studentRows[2].name, status: "ready", day: 2, items: [{ bookIndex: 5, partIndex: 7 }, { bookIndex: 13, quantity: 3 }], paidRatio: 0.5, method: "partial" },
    { number: "ORD-1004", student: studentRows[3].name, status: "processing", day: 1, items: [{ bookIndex: 6, quantity: 1 }, { bookIndex: 6, partIndex: 8 }], paidRatio: 0, method: "credit" },
    { number: "ORD-1005", student: studentRows[4].name, status: "printing", day: 0, items: [{ bookIndex: 4, quantity: 2 }, { bookIndex: 11, quantity: 1 }], paidRatio: 0.4, method: "partial" },
    { number: "ORD-1006", student: "عميل نقدي – المكتبة", status: "new", day: 0, items: [{ bookIndex: 9, quantity: 4 }, { bookIndex: 10, quantity: 2 }], paidRatio: 1, method: "cash" },
    { number: "ORD-1007", student: studentRows[0].name, status: "cancelled", day: 5, items: [{ bookIndex: 12, quantity: 1 }], paidRatio: 0, method: "credit" },
  ];

  let invoiceSeq = 3100;
  for (const spec of orderSpecs) {
    const lines = spec.items.map((it) => {
      const book = B(it.bookIndex);
      const part = it.partIndex !== undefined ? partRows[it.partIndex] : undefined;
      const pages = part ? part.toPage - part.fromPage + 1 : book.pageCount;
      const colorMode = (part?.colorMode ?? (book.isColored ? "color" : "bw")) as "color" | "bw";
      const quantity = it.quantity ?? 1;
      const quote = calculateQuote(
        {
          pages,
          colorMode,
          duplex: part?.duplex ?? true,
          bindingType: part?.bindingType ?? "auto",
          quantity,
          discountPercent: T(bookSeed[it.bookIndex].teacher).discountPercent,
          priceOverride: part?.priceOverride ?? undefined,
        },
        DEFAULT_PRICING,
      );
      return { book, part, pages, quote, quantity, colorMode };
    });

    const subtotal = lines.reduce((s, l) => s + l.quote.lineTotal, 0);
    const discount = lines.reduce((s, l) => s + l.quote.discountValue, 0);
    const total = Math.round(lines.reduce((s, l) => s + l.quote.total, 0) * 100) / 100;
    const paid = Math.round(total * spec.paidRatio * 100) / 100;
    const createdAt = daysAgo(spec.day, spec.number.length);

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: spec.number,
        studentName: spec.student,
        studentPhone: studentRows.find((s) => s.name === spec.student)?.phone ?? null,
        status: spec.status,
        subtotal,
        discount,
        total,
        paid,
        createdAt,
        updatedAt: createdAt,
        notes: spec.status === "cancelled" ? "أُلغي بناءً على طلب الطالب" : null,
      })
      .returning();

    await db.insert(orderItems).values(
      lines.map((l) => ({
        orderId: order.id,
        bookId: l.book.id,
        partId: l.part?.id ?? null,
        title: l.part ? `${l.book.title} – ${l.part.name}` : l.book.title,
        teacherName: l.book.teacherId ? teacherRows.find((t) => t.id === l.book.teacherId)?.name ?? null : null,
        pages: l.pages,
        sheets: l.quote.sheets,
        colorMode: l.colorMode,
        duplex: true,
        bindingType: l.quote.bindingType,
        quantity: l.quantity,
        unitPrice: l.quote.unitPrice,
        unitCost: l.quote.unitCost,
        lineTotal: l.quote.total,
      })),
    );

    if (spec.paidRatio > 0) {
      const [sale] = await db
        .insert(sales)
        .values({
          invoiceNumber: `INV-${invoiceSeq++}`,
          orderId: order.id,
          customerName: spec.student,
          total,
          discount,
          paid,
          remaining: Math.round((total - paid) * 100) / 100,
          cost: lines.reduce((s, l) => s + l.quote.unitCost * l.quantity, 0),
          paymentMethod: spec.method,
          status: paid >= total ? "paid" : "partial",
          createdAt,
        })
        .returning();
      await db.insert(payments).values({ saleId: sale.id, amount: paid, method: spec.method, paidAt: createdAt });
    }
  }

  const orderRows = await db.select().from(orders);
  const jobValues = [
    { bookIndex: 0, partIndex: 0, status: "completed" as const, day: 0, sheets: 46, pages: 92, cost: 82 },
    { bookIndex: 1, partIndex: 2, status: "confirmed" as const, day: 0, sheets: 55, pages: 110, cost: 108 },
    { bookIndex: 5, partIndex: 7, status: "opened" as const, day: 0, sheets: 23, pages: 45, cost: 28 },
    { bookIndex: 3, partIndex: null, status: "printing" as const, day: 1, sheets: 132, pages: 132, cost: 495 },
    { bookIndex: 7, partIndex: null, status: "failed" as const, day: 3, sheets: 44, pages: 88, cost: 66 },
  ];
  await db.insert(printJobs).values(
    jobValues.map((j, i) => {
      const book = B(j.bookIndex);
      const createdAt = daysAgo(j.day, i + 2);
      return {
        jobNumber: `PRN-${5000 + i}`,
        bookId: book.id,
        partId: j.partIndex !== null ? partRows[j.partIndex].id : null,
        orderId: orderRows[i % orderRows.length]?.id ?? null,
        title: j.partIndex !== null ? `${book.title} – ${partRows[j.partIndex].name}` : book.title,
        printerName: book.isColored ? "Epson EcoTank L3250" : "HP LaserJet Pro M404",
        pages: j.pages,
        sheets: j.sheets,
        copies: 1,
        colorMode: (book.isColored ? "color" : "bw") as "color" | "bw",
        duplex: true,
        status: j.status,
        cost: j.cost,
        createdAt,
        openedAt: createdAt,
        confirmedAt: j.status === "confirmed" || j.status === "completed" ? createdAt : null,
        completedAt: j.status === "completed" ? createdAt : null,
      };
    }),
  );

  await db.insert(activityLogs).values([
    { action: "استيراد كتاب جديد", entity: "book", entityId: B(0).id, details: "مذكرة اللغة العربية – النحو والبلاغة", createdAt: daysAgo(28) },
    { action: "تقسيم كتاب إلى جزأين", entity: "book", entityId: B(0).id, details: "الجزء الأول 1-92 / الجزء الثاني 93-184", createdAt: daysAgo(27) },
    { action: "تأكيد عملية طباعة", entity: "print_job", details: "PRN-5000 – 92 صفحة", createdAt: daysAgo(2) },
    { action: "إصدار فاتورة", entity: "sale", details: "INV-3100 – 248 ج.م", createdAt: daysAgo(12) },
    { action: "صرف خامات", entity: "material", entityId: materialRows[0].id, details: "1880 ورقة A4 80 جم", createdAt: daysAgo(20) },
    { action: "تحديث أسعار الطباعة", entity: "pricing", details: "تحديث سعر الورقة أبيض وأسود وجهين إلى 0.90 ج.م", createdAt: daysAgo(4) },
  ]);

  console.log("Seed complete:", {
    stages: stageRows.length,
    grades: gradeRows.length,
    subjects: subjectRows.length,
    teachers: teacherRows.length,
    books: bookRows.length,
    parts: partRows.length,
    orders: orderSpecs.length,
  });
  await pool.end();
}

main().catch(async (error) => {
  console.error("Seed failed:", error);
  await pool.end();
  process.exit(1);
});
