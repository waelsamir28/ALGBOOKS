#!/usr/bin/env node
/**
 * ALG-BOOKS — تجهيز رابط قاعدة البيانات الوارد من workflow_dispatch
 *
 * 1. ينظّف الرابط (يزيل %20 الزائدة من اسم القاعدة مثلاً)
 * 2. يتحقق من الاتصال؛ إن لم يكن اسم القاعدة صحيحاً يبحث في قواعد البيانات
 *    المتاحة على نفس الخادم ويختار الأنسب (مطابق بعد التنظيف ثم neondb)
 * 3. يطبع النتيجة بصيغة GITHUB_ENV:  DATABASE_URL=...
 *
 * الاستخدام:  node scripts/resolve-db.mjs >> "$GITHUB_ENV"
 */
import pg from "pg";

const raw = process.env.DATABASE_URL || "";
if (!raw) {
  console.error("DATABASE_URL is empty");
  process.exit(1);
}

function cleanUrl(url) {
  // إزالة الترميز غير الضروري في مسار القاعدة (books%20 → books)
  return url.replace(/%20/g, "").trim();
}

function withDatabase(url, dbName) {
  const u = new URL(url);
  u.pathname = "/" + dbName;
  return u.toString();
}

function dbFromUrl(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    return "";
  }
}

async function canConnect(url) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    await client.query("select 1");
    return true;
  } catch (err) {
    return err; // يعيد الخطأ لعرضه لاحقاً
  } finally {
    await client.end().catch(() => {});
  }
}

async function listDatabases(url) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const res = await client.query("select datname from pg_database where datallowconn");
    return res.rows.map((r) => r.datname);
  } finally {
    await client.end().catch(() => {});
  }
}

const url = cleanUrl(raw);
const wanted = dbFromUrl(url).trim();
console.error(`[resolve-db] الرابط بعد التنظيف، القاعدة المطلوبة: "${wanted}"`);

const first = await canConnect(url);
if (first === true) {
  console.log(`DATABASE_URL=${url}`);
  console.error("[resolve-db] الاتصال ناجح ✓");
  process.exit(0);
}

console.error(`[resolve-db] فشل الاتصال بالقاعدة "${wanted}": ${first.message}`);

// محاولة اكتشاف القواعد المتاحة عبر اتصال بقاعدة افتراضية على نفس الخادم
const candidates = ["neondb", "postgres", "template1"];
let dbs = [];
for (const c of candidates) {
  const probe = withDatabase(url, c);
  const ok = await canConnect(probe);
  if (ok === true) {
    try {
      dbs = await listDatabases(probe);
      break;
    } catch {
      /* تجاهل */
    }
  }
}

if (dbs.length === 0) {
  console.error("[resolve-db] تعذّر اكتشاف قواعد البيانات المتاحة على الخادم.");
  console.error("تأكد من صحة الاتصال ومن أن القاعدة موجودة.");
  process.exit(1);
}

console.error(`[resolve-db] القواعد المتاحة: ${dbs.join(", ")}`);

// اختيار: مطابق بعد التنظيف (يدعم "books " و"books") ثم neondb ثم أول قاعدة
const normalized = wanted.replace(/\s+$/, "");
let picked =
  dbs.find((d) => d.trim() === normalized && normalized !== "") ||
  dbs.find((d) => d === "neondb") ||
  dbs[0];

const finalUrl = withDatabase(url, picked);
const check = await canConnect(finalUrl);
if (check !== true) {
  console.error(`[resolve-db] القاعدة المختارة "${picked}" لا تقبل الاتصال: ${check.message}`);
  process.exit(1);
}

console.log(`DATABASE_URL=${finalUrl}`);
console.error(`[resolve-db] تم اختيار القاعدة "${picked}" ✓`);
