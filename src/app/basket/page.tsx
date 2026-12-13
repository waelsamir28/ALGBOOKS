import Link from "next/link";
import { ArrowLeft, ReceiptText, ShoppingBasket, Trash2 } from "lucide-react";
import SubmitButton from "@/components/SubmitButton";
import { Badge, EmptyState, Field, PageHeader, SectionCard } from "@/components/ui";
import { getCart } from "@/server/commerce";
import { checkout, clearCart, removeCartLine, updateCartLine } from "@/server/actions/commerce";
import { getSettings } from "@/server/data";
import { BINDING_OPTIONS } from "@/lib/pricing";
import { PAYMENT_METHOD } from "@/lib/constants";
import { money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BasketPage() {
  const [cart, settings] = await Promise.all([getCart(), getSettings()]);

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="سلة الطلبات"
        title="سلة الطالب"
        subtitle="اجمع أجزاء من مواد ومدرسين مختلفين، عدّل إعدادات الطباعة لكل سطر، وأكّد البيع لإصدار فاتورة وتجهيز عمليات الطباعة."
        actions={
          <>
            <Link href="/library" className="btn">
              <ArrowLeft size={14} /> إضافة كتب
            </Link>
            {cart.lines.length > 0 ? (
              <form action={clearCart}>
                <SubmitButton className="btn btn-danger" pendingLabel="…">
                  <Trash2 size={14} /> إفراغ السلة
                </SubmitButton>
              </form>
            ) : null}
          </>
        }
      />

      {cart.lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBasket size={36} />}
          title="السلة فارغة"
          description="أضف كتباً أو أجزاء من المكتبة لبدء إنشاء طلب طالب. يمكنك أيضاً تقسيم كتاب وإضافة أجزائه مباشرة."
          action={
            <div className="mt-2 flex gap-2">
              <Link href="/library" className="btn btn-primary">تصفح المكتبة</Link>
              <Link href="/splitter" className="btn btn-accent">تقسيم PDF</Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            {cart.lines.map((line) => (
              <div key={line.cart.id} className="card p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/books/${line.book.id}`} className="text-[13px] font-extrabold hover:text-primary">
                      {line.book.title}
                      {line.part ? <span className="text-accent"> — {line.part.name}</span> : null}
                    </Link>
                    <p className="text-[10.5px] text-muted">
                      {line.teacherName ?? "بدون مدرس"} · {line.pages} صفحة · {line.quote.sheets} ورقة فعلية
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge tone="info">{line.quote.bindingLabel}</Badge>
                      <Badge tone={line.cart.colorMode === "color" ? "accent" : "muted"}>
                        {line.cart.colorMode === "color" ? "ألوان" : "أبيض وأسود"}
                      </Badge>
                      <Badge tone="muted">{line.cart.duplex ? "وجهين" : "وجه واحد"}</Badge>
                      <Badge tone="muted">وحدة: {money(line.quote.unitPrice)}</Badge>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] text-muted">الإجمالي</p>
                    <p className="text-sm font-extrabold text-primary">{money(line.quote.total)}</p>
                    {line.quote.discountPercent > 0 ? (
                      <p className="text-[9.5px] text-[var(--good)]">خصم {number(line.quote.discountPercent)}%</p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-end gap-2 border-t border-line pt-2">
                  <form action={updateCartLine} className="flex flex-wrap items-end gap-1.5">
                    <input type="hidden" name="id" value={line.cart.id} />
                    <label>
                      <span className="label">الكمية</span>
                      <input name="quantity" type="number" min={1} max={99} defaultValue={line.cart.quantity} className="input !w-16 !py-1 text-xs" />
                    </label>
                    <label>
                      <span className="label">الطباعة</span>
                      <select name="colorMode" defaultValue={line.cart.colorMode} className="select !w-auto !py-1 text-xs">
                        <option value="bw">أبيض وأسود</option>
                        <option value="color">ألوان</option>
                      </select>
                    </label>
                    <label>
                      <span className="label">الوجه</span>
                      <select name="duplex" defaultValue={line.cart.duplex ? "on" : "off"} className="select !w-auto !py-1 text-xs">
                        <option value="on">وجهين</option>
                        <option value="off">وجه واحد</option>
                      </select>
                    </label>
                    <label>
                      <span className="label">التجليد</span>
                      <select name="bindingType" defaultValue={line.cart.bindingType} className="select !w-auto !py-1 text-xs">
                        {BINDING_OPTIONS.map((b) => (
                          <option key={b.key} value={b.key}>{b.name}</option>
                        ))}
                      </select>
                    </label>
                    <SubmitButton className="btn btn-xs btn-primary" pendingLabel="…">تحديث</SubmitButton>
                  </form>
                  <form action={removeCartLine} className="mr-auto">
                    <input type="hidden" name="id" value={line.cart.id} />
                    <SubmitButton className="btn btn-xs btn-danger" pendingLabel="…">
                      <Trash2 size={12} /> حذف
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <SectionCard title="ملخص الطلب" icon={<ReceiptText size={15} />}>
              <dl className="space-y-1.5 text-[11.5px]">
                <Row label={`عدد الوحدات`} value={number(cart.count)} />
                <Row label="الإجمالي قبل الخصم" value={money(cart.subtotal)} />
                <Row label="خصم المدرسين والكميات" value={`- ${money(cart.discount)}`} tone="good" />
                <Row label="التكلفة التقديرية" value={money(cart.cost)} tone="warn" />
                <div className="flex items-center justify-between rounded-xl bg-primary-soft px-2 py-1.5">
                  <span className="font-bold text-primary">الإجمالي المستحق</span>
                  <span className="text-sm font-extrabold text-primary">{money(cart.total)}</span>
                </div>
              </dl>
            </SectionCard>

            <SectionCard title="تأكيد البيع وإنشاء الطلب" subtitle="إنشاء فاتورة + عمليات طباعة" icon={<ShoppingBasket size={15} />}>
              <form action={checkout} className="space-y-2">
                <Field label="اسم الطالب / العميل">
                  <input name="studentName" className="input" placeholder="محمد أحمد" required />
                </Field>
                <Field label="رقم الهاتف (اختياري)">
                  <input name="studentPhone" className="input" placeholder="01xxxxxxxxx" dir="ltr" />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="خصم إضافي %">
                    <input name="discountPercent" type="number" min={0} max={50} defaultValue={0} className="input" />
                  </Field>
                  <Field label="طريقة الدفع">
                    <select name="paymentMethod" className="select" defaultValue="cash">
                      {Object.entries(PAYMENT_METHOD).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="المبلغ المدفوع" hint="اتركه فارغاً للدفع الكامل عند اختيار نقدي">
                  <input name="paid" type="number" min={0} step="0.5" defaultValue={cart.total} className="input" />
                </Field>
                <Field label="ملاحظات">
                  <textarea name="notes" rows={2} className="input" placeholder="ملاحظات الطلب" />
                </Field>
                <SubmitButton className="btn btn-accent w-full" pendingLabel="جارٍ إنشاء الطلب…">
                  تأكيد البيع وإصدار الفاتورة
                </SubmitButton>
                <p className="text-[9.5px] leading-relaxed text-muted">
                  سيتم إنشاء رقم طلب وفاتورة فريدين، وتسجيل عمليات طباعة بحالة «مجهز»، مع تثبيت الأسعار الحالية في الفاتورة.
                </p>
              </form>
            </SectionCard>
            <p className="px-1 text-[10px] text-muted">
              المكتبة: {settings.libraryName} · الطابعة الافتراضية: {settings.defaultPrinter}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-1.5 last:border-none">
      <dt className="text-muted">{label}</dt>
      <dd className={`font-bold tabular-nums ${tone === "good" ? "text-[var(--good)]" : tone === "warn" ? "text-[var(--warn)]" : ""}`}>{value}</dd>
    </div>
  );
}
