#!/usr/bin/env node
/**
 * ALG-BOOKS — EXE launcher (يُدمج داخل الملف التنفيذي عبر pkg)
 *
 * 1. يقرأ ملف .env الموجود بجانب الملف التنفيذي (الملف الحقيقي على القرص)
 * 2. يضبط القيم الافتراضية (NODE_ENV / PORT)
 * 3. يشغّل خادم Next.js standalone المضمّن داخل الـ exe
 */
"use strict";

const fs = require("fs");
const path = require("path");

// المجلد الحقيقي الذي يوجد فيه الملف التنفيذي (أو dist/ عند التشغيل بـ node)
const baseDir = process.pkg
  ? path.dirname(process.execPath)
  : __dirname;

function loadEnvFile(file) {
  try {
    if (!fs.existsSync(file)) return;
    const text = fs.readFileSync(file, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(
        /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/
      );
      if (!m) continue;
      let value = m[2];
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
        (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  } catch {
    /* تجاهل أخطاء قراءة .env */
  }
}

loadEnvFile(path.join(baseDir, ".env"));

// --- في الوضع المجمّع (exe): ---
// Next standalone ينفّذ process.chdir(__dirname) حيث __dirname داخل /snapshot
// وهي ليست مجلداً حقيقياً على القرص. نجعل أي chdir إلى مجلدات VFS عملياً
// no-op، ونثبّت مجلد العمل الحقيقي على مجلد الملف التنفيذي (تُحفظ فيه
// ملفات .env و .data/documents بجانب الملف التنفيذي).
const isSnapshotPath = (p) =>
  typeof p === "string" &&
  (p === "/snapshot" ||
    p.startsWith("/snapshot/") ||
    /^[A-Za-z]:[\\/]snapshot/.test(p));
const originalChdir = process.chdir;
process.chdir = function (dir) {
  if (isSnapshotPath(dir)) return;
  return originalChdir.apply(process, arguments);
};
try {
  originalChdir.call(process, baseDir);
} catch {
  /* مجلد غير متاح — نكتفي بالمجلد الحالي */
}

process.env.NODE_ENV = "production";
if (!process.env.PORT) process.env.PORT = "3000";

// DATABASE_URL مضمَّن وقت بناء الـ exe (يحلّ محله ملف .env أو متغير البيئة
// إن وُجدوا — القيمة المضمَّنة مجرد افتراضي يجعل البرنامج جاهزاً للتشغيل)
const BAKED_DATABASE_URL = "@@DATABASE_URL@@";
if (
  !process.env.DATABASE_URL &&
  BAKED_DATABASE_URL &&
  BAKED_DATABASE_URL !== "@@DATABASE_URL@@"
) {
  process.env.DATABASE_URL = BAKED_DATABASE_URL;
}

console.log("==============================================");
console.log("  ALG-BOOKS — نظام إدارة المكتبات التعليمية");
console.log("==============================================");

if (!process.env.DATABASE_URL) {
  console.warn(
    "[تنبيه] DATABASE_URL غير مضبوط!\n" +
      '         ضع ملف .env بجانب الملف التنفيذي يحتوي:\n' +
      "         DATABASE_URL=postgresql://user:pass@localhost:5432/dbname"
  );
}

console.log(
  `> المنفذ (PORT): ${process.env.PORT} — افتح المتصفح على: http://localhost:${process.env.PORT}`
);

// تشغيل خادم Next.js standalone المضمّن
require("./pkgroot/server.js");
