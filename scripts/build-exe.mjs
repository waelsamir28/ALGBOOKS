#!/usr/bin/env node
/**
 * ALG-BOOKS — بناء ملف EXE موحّد من مخرجات Next.js standalone عبر @yao-pkg/pkg
 *
 * الاستخدام:
 *   npm run build            (بناء Next أولاً)
 *   node scripts/build-exe.mjs [--target node22-win-x64] [--output dist/ALGBOOKS.exe]
 *
 * ما يفعله:
 *   1. يجهّز مجلد تجميع نظيف dist/pkgroot من .next/standalone
 *   2. ينسخ .next/static و public كما يتطلب Next standalone
 *   3. يكتب مجلّف pkg (assets تُضمَّن في الـ exe) + ملف الإقلاع
 *   4. يشغّل pkg لإنتاج الملف التنفيذي واحداً
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const argv = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

const target = argValue("--target", "node22-win-x64");
const isWin = target.includes("win");
const output = argValue(
  "--output",
  path.join("dist", isWin ? "ALGBOOKS.exe" : "ALGBOOKS")
);
// DATABASE_URL يُضمَّن داخل الـ exe ويُكتب أيضاً كملف .env بجانبه
const dbUrl = argValue("--db-url", "");

const standaloneDir = path.join(root, ".next", "standalone");
const stagingDir = path.join(root, "dist", "pkgroot");
const distDir = path.join(root, "dist");

if (!fs.existsSync(path.join(standaloneDir, "server.js"))) {
  console.error("✗ لم يُعثر على .next/standalone/server.js — شغّل `npm run build` أولاً.");
  process.exit(1);
}

// ---------------------------------------------------------------- 1) تجهيز مجلد التجميع
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(stagingDir, { recursive: true });

// ملفات موجودة في standalone لا حاجة لها داخل الـ exe
const PRUNE = new Set([
  ".git",
  ".github",
  "src",
  "README.md",
  "drizzle.config.json",
  "eslint.config.mjs",
  "postcss.config.mjs",
  "tsconfig.json",
  "next.config.ts",
  "package-lock.json",
]);

let copied = 0;
for (const entry of fs.readdirSync(standaloneDir)) {
  if (PRUNE.has(entry)) continue;
  // verbatimSymlinks: true — نسخ الـ symlinks بنصها الأصلي (نسبية) بدل
  // تحويلها لمسارات مطلقة تشير للمجلد الأصلي خارج التجميع. مثال:
  // .next/node_modules/pg-<hash> -> ../../node_modules/pg يبقى داخل pkgroot
  // فيمشي الـ walker على تبعيات pg (pg-types ...) بنفس مسار وقت التشغيل
  fs.cpSync(path.join(standaloneDir, entry), path.join(stagingDir, entry), {
    recursive: true,
    verbatimSymlinks: true,
  });
  copied++;
}
console.log(`✓ نُسخ ${copied} عنصراً من standalone إلى dist/pkgroot`);

// إزالة التبعيات من package.json داخل التجميع: بدونها يمشي الـ walker على
// تبعيات جذر المشروع كلها (node_modules الضخم) بدل الاعتماد على ما هو
// موجود بالفعل في dist/pkgroot/node_modules
const stagedPkgJson = path.join(stagingDir, "package.json");
if (fs.existsSync(stagedPkgJson)) {
  const pkg = JSON.parse(fs.readFileSync(stagedPkgJson, "utf8"));
  delete pkg.dependencies;
  delete pkg.devDependencies;
  delete pkg.peerDependencies;
  delete pkg.optionalDependencies;
  delete pkg.scripts;
  fs.writeFileSync(stagedPkgJson, JSON.stringify(pkg, null, 2));
  console.log("✓ خُفّض package.json المُجمَّع (بدون تبعيات)");
}

// ---------------------------------------------------------------- 2) static + public
const staticSrc = path.join(root, ".next", "static");
if (fs.existsSync(staticSrc)) {
  fs.cpSync(staticSrc, path.join(stagingDir, ".next", "static"), {
    recursive: true,
  });
  console.log("✓ نُسخ .next/static");
}
const publicSrc = path.join(root, "public");
if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, path.join(stagingDir, "public"), { recursive: true });
  console.log("✓ نُسخ public");
}

// ---------------------------------------------------------------- 3) ملف الإقلاع + إعداد pkg
fs.copyFileSync(
  path.join(root, "scripts", "exe-entry.cjs"),
  path.join(distDir, "entry.cjs")
);

if (dbUrl) {
  // حقن DATABASE_URL في ملف الإقلاع داخل الـ exe
  const entryPath = path.join(distDir, "entry.cjs");
  let entry = fs.readFileSync(entryPath, "utf8");
  entry = entry.replace('"@@DATABASE_URL@@"', () => JSON.stringify(dbUrl));
  fs.writeFileSync(entryPath, entry);
  // كتابة .env بجانب الملف التنفيذي (يُرفع مع الـ artifact) — يسمح
  // للمستخدم بتغيير الاتصال دون إعادة بناء، ويُقدَّم على القيمة المضمَّنة
  fs.writeFileSync(path.join(distDir, ".env"), `DATABASE_URL="${dbUrl}"\n`);
  console.log("✓ تم تضمين DATABASE_URL داخل الـ exe + كتابة dist/.env");
}

// package.json مبسّط بلا تبعيات: يمنع الـ walker من مشي تبعيات جذر المشروع
// (node_modules الضخم) — كل ما يحتاجه الـ exe موجود في dist/pkgroot/node_modules
fs.writeFileSync(
  path.join(distDir, "package.json"),
  JSON.stringify(
    { name: "algbooks-exe", version: "1.0.0", private: true },
    null,
    2
  )
);

// مجلّف pkg: كل ملفات .next (مدنّة ديناميكياً وقت التشغيل) تُضمَّن كـ assets
const pkgrc = {
  // وضع SEA: يبني فوق نسخة Node.js رسمية (stock) — أسرع ولا يحتاج تنزيل binaires pkg-fetch
  sea: true,
  // ملفات غير جافاسكريبت المطلوبة عبر fs + ملفات .next المطلوبة عبر require ديناميكي
  // ملاحظة: الأنماط تُحسب relative إلى مجلد ملف الإعداد (dist/) وليس جذر المشروع
  assets: ["pkgroot/.next/**/*"],
  // إن فشل ترجمة ملف إلى bytecode أدرج المصدر بدل تخطيه (للوضع Standard لاحقاً)
  fallbackToSource: true,
  // ضغط الأرشيف داخل الـ exe (يقلّل الحجم كثيراً ويوافق حدود postject)
  compress: "Brotli",
  // استبعاد ما لا يحتاجه التطبيق وقت التشغيل:
  // - sharp/@img: محرّك صور Next (غير مستخدم — لا next/image) وحده 27 م.ب
  // - ملفات الاختبار والتوثيق الثقيلة من التبعيات
  ignore: [
    "**/node_modules/sharp/**",
    "**/node_modules/@img/**",
    "**/node_modules/*/test/**",
    "**/node_modules/*/tests/**",
    "**/node_modules/*/docs/**",
    "**/node_modules/.bin/**",
  ],
};
fs.writeFileSync(
  path.join(distDir, ".pkgrc.json"),
  JSON.stringify(pkgrc, null, 2)
);

// ---------------------------------------------------------------- 4) تشغيل pkg
const pkgBin = path.join(
  root,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "pkg.cmd" : "pkg"
);

console.log(`▶ pkg --targets ${target} --output ${output}`);
try {
  execFileSync(
    pkgBin,
    ["dist/entry.cjs", "--targets", target, "--output", output],
    { cwd: root, stdio: "inherit" }
  );
} catch (err) {
  console.error("✗ فشل بناء الملف التنفيذي");
  process.exit(err.status || 1);
}

const outAbs = path.join(root, output);
const sizeMb = (fs.statSync(outAbs).size / (1024 * 1024)).toFixed(1);
console.log(`\n✓ تم إنشاء الملف التنفيذي: ${output} (${sizeMb} م.ب)`);
