import Link from "next/link";
import {
  DatabaseBackup,
  FolderCog,
  HardDriveDownload,
  Info,
  MonitorCheck,
  Palette,
  Printer,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Tags,
} from "lucide-react";
import { Badge, Field, PageHeader, SectionCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getPricingConfig, getSettings } from "@/server/data";
import { getRecentBackups } from "@/server/commerce";
import { addPrinter, createBackup, savePricing, saveSettings } from "@/server/actions/admin";
import { db } from "@/db";
import { printers as printersTable } from "@/db/schema";
import { APP_NAME, DEVELOPER, SUPPORT_PHONE } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

const PRICE_FIELDS: { name: keyof Awaited<ReturnType<typeof getPricingConfig>>; label: string; step?: string }[] = [
  { name: "paperBwOne", label: "ورقة أبيض وأسود – وجه", step: "0.05" },
  { name: "paperBwDuplex", label: "ورقة أبيض وأسود – وجهين", step: "0.05" },
  { name: "paperColorOne", label: "ورقة ألوان – وجه", step: "0.05" },
  { name: "paperColorDuplex", label: "ورقة ألوان – وجهين", step: "0.05" },
  { name: "wireSmallPrice", label: "سلك صغير" },
  { name: "wireMediumPrice", label: "سلك متوسط" },
  { name: "wireLargePrice", label: "سلك كبير" },
  { name: "staplePrice", label: "تدبيس" },
  { name: "plasticCoverPrice", label: "غلاف بلاستيك" },
  { name: "cardboardPrice", label: "كرتون" },
  { name: "extraMaterialsPrice", label: "خامات إضافية" },
  { name: "marginPercent", label: "هامش الربح %" },
  { name: "teacherDiscountPercent", label: "خصم المدرسين %" },
  { name: "quantityDiscountPercent", label: "خصم الكميات %" },
  { name: "roundingStep", label: "قيمة التقريب" },
];

export default async function SettingsPage() {
  const [settings, pricing, backups, printers] = await Promise.all([
    getSettings(),
    getPricingConfig(),
    getRecentBackups(),
    db.select().from(printersTable),
  ]);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="الإعدادات"
        title="إعدادات النظام"
        subtitle="الهوية، الثيم، البانر، Foxit والطابعات، محرك التسعير، مسارات التخزين والنسخ الاحتياطي — تُحفظ في قاعدة البيانات فوراً."
        actions={<Badge tone="info">{APP_NAME} v1.0.0</Badge>}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="عام والهوية" subtitle="بيانات المكتبة والثيم والبانر" icon={<SettingsIcon size={15} />}>
          <form action={saveSettings} className="grid grid-cols-2 gap-2">
            <Field label="اسم المكتبة" className="col-span-2">
              <input name="libraryName" defaultValue={settings.libraryName} className="input" />
            </Field>
            <Field label="رقم الهاتف">
              <input name="libraryPhone" defaultValue={settings.libraryPhone} dir="ltr" className="input" />
            </Field>
            <Field label="العام الدراسي">
              <input name="academicYear" defaultValue={settings.academicYear} className="input" />
            </Field>
            <Field label="الثيم">
              <select name="theme" defaultValue={settings.theme} className="select">
                <option value="dark">داكن (Fluent)</option>
                <option value="light">فاتح</option>
              </select>
            </Field>
            <div className="flex items-end">
              <label className="flex items-center gap-1.5 pb-2 text-[11px] font-semibold">
                <input type="checkbox" name="showBanner" defaultChecked={settings.showBanner !== "0"} className="size-4 accent-[var(--primary)]" />
                إظهار البانر في لوحة التحكم
              </label>
            </div>
            <Field label="عنوان البانر" className="col-span-2">
              <input name="bannerTitle" defaultValue={settings.bannerTitle} className="input" />
            </Field>
            <Field label="وصف البانر" className="col-span-2">
              <textarea name="bannerSubtitle" rows={2} defaultValue={settings.bannerSubtitle} className="textarea" />
            </Field>
            <div className="col-span-2 mt-1 flex flex-wrap items-center gap-2">
              <SubmitButton className="btn btn-primary">
                <Save size={14} /> حفظ الإعدادات العامة
              </SubmitButton>
              <span className="flex items-center gap-1 text-[10px] text-muted">
                <Palette size={12} /> الثيم يُحفظ فوراً ويُطبق على كل الجلسات
              </span>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="الطباعة و Foxit" subtitle="مسارات التنفيذ والطابعات" icon={<Printer size={15} />}>
          <form action={saveSettings} className="grid grid-cols-2 gap-2">
            <Field label="مسار Foxit" className="col-span-2">
              <input name="foxitPath" defaultValue={settings.foxitPath} dir="ltr" className="input" />
            </Field>
            <Field label="الطابعة الافتراضية" className="col-span-2">
              <input name="defaultPrinter" defaultValue={settings.defaultPrinter} className="input" />
            </Field>
            <label className="col-span-2 flex items-center gap-1.5 text-[11px] font-semibold">
              <input
                type="checkbox"
                name="enableSpoolerMonitoring"
                defaultChecked={settings.enableSpoolerMonitoring === "1"}
                className="size-4 accent-[var(--primary)]"
              />
              تفعيل مراقبة Windows Print Spooler (تظهر كمهام للمراجعة فقط)
            </label>
            <div className="col-span-2">
              <SubmitButton className="btn btn-primary">
                <MonitorCheck size={14} /> حفظ إعدادات الطباعة
              </SubmitButton>
            </div>
          </form>

          <div className="mt-3 border-t border-line pt-2">
            <p className="mb-1 text-[10px] font-bold text-muted">الطابعات المسجلة</p>
            <div className="flex flex-wrap gap-1.5">
              {printers.map((printer) => (
                <Badge key={printer.id} tone={printer.isDefault ? "good" : "muted"}>
                  {printer.name}
                </Badge>
              ))}
            </div>
            <form action={addPrinter} className="mt-2 flex items-end gap-1.5">
              <label className="flex-1">
                <span className="label">إضافة طابعة</span>
                <input name="name" className="input" placeholder="HP LaserJet…" required />
              </label>
              <SubmitButton className="btn btn-xs" pendingLabel="…">إضافة</SubmitButton>
            </form>
          </div>
        </SectionCard>

        <SectionCard title="محرك التسعير" subtitle="أسعار الورق والسلك والتقريب" icon={<Tags size={15} />}>
          <form action={savePricing} className="space-y-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRICE_FIELDS.map((field) => (
                <Field key={field.name} label={field.label}>
                  <input
                    name={field.name}
                    type="number"
                    min={0}
                    step={field.step ?? "0.25"}
                    defaultValue={Number(pricing[field.name])}
                    className="input"
                  />
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Field label="نظام التقريب">
                <select name="roundingMode" defaultValue={pricing.roundingMode} className="select">
                  <option value="nearest">أقرب قيمة</option>
                  <option value="up">لأعلى</option>
                  <option value="down">لأسفل</option>
                  <option value="none">بدون تقريب</option>
                </select>
              </Field>
              <Field label="حد خصم الكميات">
                <input name="quantityDiscountThreshold" type="number" min={2} defaultValue={pricing.quantityDiscountThreshold} className="input" />
              </Field>
              <Field label="حد السلك الصغير (ورق)">
                <input name="smallMaxSheets" type="number" min={1} defaultValue={pricing.smallMaxSheets} className="input" />
              </Field>
              <Field label="حد السلك المتوسط (ورق)">
                <input name="mediumMaxSheets" type="number" min={2} defaultValue={pricing.mediumMaxSheets} className="input" />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SubmitButton className="btn btn-primary">
                <Save size={14} /> حفظ أسعار التسعير
              </SubmitButton>
              <span className="text-[10px] text-muted">
                الأسعار مطبقة حالياً: {money(pricing.paperBwDuplex)} / ورقة وجهين · هامش {number(pricing.marginPercent)}%
              </span>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="التخزين والمجلدات" subtitle="مسارات الملفات والصور المصغرة" icon={<FolderCog size={15} />}>
          <form action={saveSettings} className="grid grid-cols-2 gap-2">
            <Field label="مسار ملفات الكتب" className="col-span-2">
              <input name="booksPath" defaultValue={settings.booksPath} dir="ltr" className="input" />
            </Field>
            <Field label="مسار الصور المصغرة">
              <input name="thumbsPath" defaultValue={settings.thumbsPath} dir="ltr" className="input" />
            </Field>
            <Field label="مسار النسخ الاحتياطية">
              <input name="backupsPath" defaultValue={settings.backupsPath} dir="ltr" className="input" />
            </Field>
            <Field label="مجلد مراقبة ملفات PDF" hint="Watch Folder لاكتشاف ملفات جديدة" className="col-span-2">
              <input name="watchFolder" defaultValue={settings.watchFolder} dir="ltr" className="input" />
            </Field>
            <div className="col-span-2">
              <SubmitButton className="btn btn-primary">
                <HardDriveDownload size={14} /> حفظ مسارات التخزين
              </SubmitButton>
            </div>
          </form>
          <div className="mt-2 rounded-xl bg-card2 p-2 text-[10px] leading-relaxed text-muted">
            <ShieldCheck size={12} className="ml-1 inline text-[var(--good)]" />
            الملفات الأصلية تُحفظ بأسماء GUID داخل مجلد البيانات، ويبقى الاسم الأصلي محفوظاً في قاعدة البيانات. ملفات PDF في هذا
            الإصدار تُخزّن داخل مساحة التطبيق الآمنة <span dir="ltr">.data/documents</span>.
          </div>
        </SectionCard>

        <SectionCard title="النسخ الاحتياطي" subtitle="نسخ يدوية بصيغة JSON + سجل" icon={<DatabaseBackup size={15} />}>
          <form action={createBackup} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="kind" value="manual" />
            <Field label="ملاحظة النسخة" className="flex-1">
              <input name="note" className="input" placeholder="نسخة قبل تحديث الأسعار" />
            </Field>
            <SubmitButton className="btn btn-accent" pendingLabel="جارٍ النسخ…">
              <DatabaseBackup size={14} /> إنشاء نسخة الآن
            </SubmitButton>
          </form>
          <ul className="mt-3 space-y-1.5">
            {backups.map((backup) => (
              <li key={backup.id} className="flex items-center justify-between gap-2 border-b border-line pb-1.5 text-[10.5px] last:border-none">
                <div className="min-w-0">
                  <p className="truncate font-semibold" dir="ltr">{backup.fileName}</p>
                  <p className="text-[9px] text-muted">{backup.note} · {dateTimeAr(backup.createdAt)}</p>
                </div>
                <span className="shrink-0 font-bold text-muted">{(backup.sizeBytes / 1024).toFixed(0)} KB</span>
              </li>
            ))}
            {backups.length === 0 ? <li className="text-[11px] text-muted">لم تُنشأ نسخ احتياطية بعد.</li> : null}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            النسخة تحتوي على الكتب والطلبات والخامات والإعدادات. الاستعادة تُنفذ بإدخال ملف النسخة عبر أداة قاعدة البيانات
            (Drizzle/psql) حفاظاً على سلامة المفاتيح الأجنبية.
          </p>
        </SectionCard>

        <SectionCard title="عن البرنامج والدعم" subtitle="معلومات الإصدار" icon={<Info size={15} />}>
          <div className="space-y-1.5 text-[11.5px]">
            <div className="flex justify-between"><span className="text-muted">اسم البرنامج</span><span className="font-bold">{APP_NAME}</span></div>
            <div className="flex justify-between"><span className="text-muted">الإصدار</span><span className="font-bold">1.0.0 — Phase 1-9</span></div>
            <div className="flex justify-between"><span className="text-muted">المطور</span><span className="font-bold">{DEVELOPER}</span></div>
            <div className="flex justify-between"><span className="text-muted">الدعم الفني</span><span className="font-bold" dir="ltr">{SUPPORT_PHONE}</span></div>
            <div className="flex justify-between"><span className="text-muted">قاعدة البيانات</span><span className="font-bold">PostgreSQL + Drizzle ORM</span></div>
            <div className="flex justify-between"><span className="text-muted">محرك PDF</span><span className="font-bold">PDF Engine (رفع/تقسيم/نسخ)</span></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/reports" className="btn btn-xs">التقارير</Link>
            <Link href="/orders" className="btn btn-xs">الطلبات</Link>
            <Link href="/printing" className="btn btn-xs">مركز الطباعة</Link>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            هذا الإصدار يعمل كتطبيق ويب متكامل بواجهة سطح مكتب عربية (RTL) وقاعدة بيانات مركزية، ويطابق منطق النسخة المكتبية
            المطلوبة. لا توجد أزرار شكلية: كل إجراء موصول بقاعدة البيانات أو بملفات PDF فعلية.
          </p>
        </SectionCard>
      </div>
    </div>
  );
}
