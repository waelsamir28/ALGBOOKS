"use server";

import { promises as fs } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  backupHistory,
  books,
  grades,
  materials,
  orders,
  pricingSettings,
  printers,
  stages,
  subjects,
  teachers,
} from "@/db/schema";
import { getSettings, logActivity, setSetting } from "@/server/data";
import { str, toNumber } from "@/lib/format";
import type { RoundingMode } from "@/lib/pricing";

const TEXT_SETTINGS = [
  "libraryName",
  "libraryPhone",
  "academicYear",
  "bannerTitle",
  "bannerSubtitle",
  "foxitPath",
  "defaultPrinter",
  "booksPath",
  "thumbsPath",
  "backupsPath",
  "watchFolder",
] as const;

export async function saveSettings(formData: FormData): Promise<void> {
  for (const key of TEXT_SETTINGS) {
    const value = formData.get(key);
    if (value !== null) await setSetting(key, String(value).trim());
  }
  await setSetting("showBanner", formData.get("showBanner") === "on" ? "1" : "0");
  await setSetting("enableSpoolerMonitoring", formData.get("enableSpoolerMonitoring") === "on" ? "1" : "0");
  await setSetting("autoBackup", formData.get("autoBackup") === "on" ? "1" : "0");
  const theme = str(formData.get("theme"));
  if (theme === "dark" || theme === "light") await setSetting("theme", theme);
  await logActivity("تحديث إعدادات البرنامج", "settings");
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function saveTheme(theme: "dark" | "light"): Promise<void> {
  if (theme !== "dark" && theme !== "light") return;
  await setSetting("theme", theme);
  revalidatePath("/");
}

export async function savePricing(formData: FormData): Promise<void> {
  const numericKeys = [
    "paperBwOne",
    "paperBwDuplex",
    "paperColorOne",
    "paperColorDuplex",
    "wireSmallPrice",
    "wireMediumPrice",
    "wireLargePrice",
    "staplePrice",
    "plasticCoverPrice",
    "cardboardPrice",
    "extraMaterialsPrice",
    "marginPercent",
    "teacherDiscountPercent",
    "quantityDiscountPercent",
    "roundingStep",
  ] as const;
  const values: Record<string, number> = {};
  for (const key of numericKeys) {
    values[key] = Math.max(0, toNumber(formData.get(key), 0));
  }
  const roundingMode = str(formData.get("roundingMode"), "nearest") as RoundingMode;
  await db
    .insert(pricingSettings)
    .values({
      id: 1,
      ...values,
      roundingMode: ["none", "nearest", "up", "down"].includes(roundingMode) ? roundingMode : "nearest",
      quantityDiscountThreshold: Math.max(2, Math.floor(toNumber(formData.get("quantityDiscountThreshold"), 5))),
      smallMaxSheets: Math.max(1, Math.floor(toNumber(formData.get("smallMaxSheets"), 40))),
      mediumMaxSheets: Math.max(2, Math.floor(toNumber(formData.get("mediumMaxSheets"), 80))),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: pricingSettings.id,
      set: {
        ...values,
        roundingMode: ["none", "nearest", "up", "down"].includes(roundingMode) ? roundingMode : "nearest",
        quantityDiscountThreshold: Math.max(2, Math.floor(toNumber(formData.get("quantityDiscountThreshold"), 5))),
        smallMaxSheets: Math.max(1, Math.floor(toNumber(formData.get("smallMaxSheets"), 40))),
        mediumMaxSheets: Math.max(2, Math.floor(toNumber(formData.get("mediumMaxSheets"), 80))),
        updatedAt: new Date(),
      },
    });
  await logActivity("تحديث إعدادات التسعير", "pricing");
  revalidatePath("/settings");
  revalidatePath("/splitter");
  revalidatePath("/basket");
}

export async function addPrinter(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  if (!name) return;
  await db.insert(printers).values({ name, notes: str(formData.get("notes")) || null });
  await logActivity("إضافة طابعة", "printer", null, name);
  revalidatePath("/settings");
  revalidatePath("/printing");
}

export async function createStage(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  if (!name) return;
  await db.insert(stages).values({ name, sortOrder: Math.floor(toNumber(formData.get("sortOrder"), 99)) });
  await logActivity("إضافة مرحلة تعليمية", "stage", null, name);
  revalidatePath("/stages");
}

export async function createGrade(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  const stageId = toNumber(formData.get("stageId"));
  if (!name || !stageId) return;
  await db.insert(grades).values({ name, stageId, sortOrder: Math.floor(toNumber(formData.get("sortOrder"), 99)) });
  await logActivity("إضافة صف دراسي", "grade", null, name);
  revalidatePath("/grades");
  revalidatePath("/library");
}

export async function createSubject(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  if (!name) return;
  await db.insert(subjects).values({ name, color: str(formData.get("color"), "#2563EB") });
  await logActivity("إضافة مادة", "subject", null, name);
  revalidatePath("/subjects");
}

export async function createTeacher(formData: FormData): Promise<void> {
  const name = str(formData.get("name"));
  if (!name) return;
  await db.insert(teachers).values({
    name,
    phone: str(formData.get("phone")) || null,
    subjectId: toNumber(formData.get("subjectId")) || null,
    discountPercent: Math.max(0, toNumber(formData.get("discountPercent"), 0)),
    notes: str(formData.get("notes")) || null,
  });
  await logActivity("إضافة مدرس", "teacher", null, name);
  revalidatePath("/teachers");
}

export async function toggleTeacher(formData: FormData): Promise<void> {
  const id = toNumber(formData.get("id"));
  if (!id) return;
  const [teacher] = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  if (!teacher) return;
  await db.update(teachers).set({ isDeleted: !teacher.isDeleted }).where(eq(teachers.id, id));
  await logActivity(teacher.isDeleted ? "استعادة مدرس" : "أرشفة مدرس", "teacher", id, teacher.name);
  revalidatePath("/teachers");
}

export async function createBackup(formData: FormData): Promise<void> {
  const settings = await getSettings();
  const [booksData, ordersData, materialsData] = await Promise.all([
    db.select().from(books),
    db.select().from(orders),
    db.select().from(materials),
  ]);
  const payload = {
    generatedAt: new Date().toISOString(),
    app: "ALG-BOOKS",
    settings,
    books: booksData,
    orders: ordersData,
    materials: materialsData,
  };
  const json = JSON.stringify(payload, null, 2);
  const dir = path.join(process.cwd(), ".data", "backups", "manual");
  await fs.mkdir(dir, { recursive: true });
  const fileName = `ALG-BOOKS-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  await fs.writeFile(path.join(dir, fileName), json, "utf8");
  await db.insert(backupHistory).values({
    fileName,
    sizeBytes: Buffer.byteLength(json),
    kind: str(formData.get("kind"), "manual"),
    note: str(formData.get("note")) || "نسخة احتياطية يدوية",
  });
  await logActivity("إنشاء نسخة احتياطية", "backup", null, fileName);
  revalidatePath("/settings");
}
