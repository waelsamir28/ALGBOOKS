import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, ClipboardList } from "lucide-react";
import { Badge, Field, PageHeader, Progress, SectionCard, StatCard } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { getMaterials } from "@/server/commerce";
import { addMaterial, stockMove } from "@/server/actions/commerce";
import { MATERIAL_CATEGORIES } from "@/lib/constants";
import { dateTimeAr, money, number } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const { list, transactions } = await getMaterials();
  const value = list.reduce((s, m) => s + Number(m.quantity) * Number(m.unitCost), 0);
  const low = list.filter((m) => Number(m.quantity) <= Number(m.minQuantity));

  return (
    <div className="fade-in">
      <PageHeader
        eyebrow="المخزون والخامات"
        title="إدارة المخزون"
        subtitle="رصيد أول المدة، المشتريات، الصرف، التصحيح اليدوي، وتقييم المخزون — تُخصم الخامات عند تأكيد عمليات الطباعة."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="قيمة المخزون" value={money(value)} icon={<Boxes size={16} />} />
        <StatCard label="عدد الخامات" value={number(list.length)} icon={<ClipboardList size={16} />} tone="accent" />
        <StatCard label="تنبيهات نقص" value={number(low.length)} icon={<AlertTriangle size={16} />} tone="bad" />
        <StatCard label="حركات مسجلة" value={number(transactions.length)} icon={<ArrowDownToLine size={16} />} tone="good" />
      </div>

      {low.length > 0 ? (
        <div className="mb-4 rounded-2xl border border-[color-mix(in_srgb,var(--bad)_35%,transparent)] bg-[var(--bad-soft)] p-3">
          <p className="mb-1 flex items-center gap-1 text-xs font-extrabold text-[var(--bad)]">
            <AlertTriangle size={14} /> خامات تحت الحد الأدنى
          </p>
          <div className="flex flex-wrap gap-1.5">
            {low.map((m) => (
              <span key={m.id} className="badge badge-bad">
                {m.name}: {number(m.quantity)} / {number(m.minQuantity)} {m.unit}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <SectionCard title="أرصدة الخامات" subtitle="تقييم ومتابعة الحد الأدنى" icon={<Boxes size={15} />}>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>الخامة</th>
                  <th>التصنيف</th>
                  <th>الرصيد</th>
                  <th>الحد الأدنى</th>
                  <th>تكلفة الوحدة</th>
                  <th>القيمة</th>
                  <th>حركة سريعة</th>
                </tr>
              </thead>
              <tbody>
                {list.map((material) => {
                  const isLow = Number(material.quantity) <= Number(material.minQuantity);
                  return (
                    <tr key={material.id}>
                      <td>
                        <span className="text-[11.5px] font-bold">{material.name}</span>
                        <span className="block text-[9.5px] text-muted">{material.unit}</span>
                      </td>
                      <td className="text-[10px]">{MATERIAL_CATEGORIES[material.category]}</td>
                      <td>
                        <span className={`text-[11px] font-bold ${isLow ? "text-[var(--bad)]" : ""}`}>
                          {number(material.quantity)}
                        </span>
                        <div className="mt-1 w-20">
                          <Progress
                            value={(Number(material.quantity) / Math.max(1, Number(material.minQuantity) * 2)) * 100}
                            tone={isLow ? "var(--bad)" : "var(--good)"}
                          />
                        </div>
                      </td>
                      <td className="tabular-nums text-[10.5px]">{number(material.minQuantity)}</td>
                      <td className="text-[10.5px]">{money(material.unitCost)}</td>
                      <td className="text-[11px] font-bold">{money(Number(material.quantity) * Number(material.unitCost))}</td>
                      <td>
                        <form action={stockMove} className="flex items-center gap-1">
                          <input type="hidden" name="materialId" value={material.id} />
                          <select name="type" className="select !w-auto !py-1 text-[10px]" defaultValue="in">
                            <option value="in">إضافة</option>
                            <option value="out">صرف</option>
                            <option value="adjust">جرد</option>
                          </select>
                          <input name="quantity" type="number" min={0} step="1" className="input !w-16 !py-1 text-[10px]" placeholder="0" />
                          <input type="hidden" name="note" value="حركة من شاشة المخزون" />
                          <SubmitButton className="btn btn-xs" pendingLabel="…">تنفيذ</SubmitButton>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.length === 0 ? <p className="mt-2 text-[11px] text-muted">لا توجد خامات مسجلة.</p> : null}
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="إضافة خامة جديدة" subtitle="رصيد أول المدة" icon={<ArrowUpFromLine size={15} />}>
            <form action={addMaterial} className="grid grid-cols-2 gap-2">
              <Field label="اسم الخامة" className="col-span-2">
                <input name="name" className="input" required placeholder="ورق A4 – 80 جم" />
              </Field>
              <Field label="التصنيف">
                <select name="category" className="select" defaultValue="paper">
                  {Object.entries(MATERIAL_CATEGORIES).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </Field>
              <Field label="الوحدة">
                <input name="unit" className="input" defaultValue="ورقة" />
              </Field>
              <Field label="الرصيد الافتتاحي">
                <input name="quantity" type="number" min={0} step="1" defaultValue={0} className="input" />
              </Field>
              <Field label="الحد الأدنى">
                <input name="minQuantity" type="number" min={0} step="1" defaultValue={0} className="input" />
              </Field>
              <Field label="تكلفة الوحدة" className="col-span-2">
                <input name="unitCost" type="number" min={0} step="0.01" defaultValue={0} className="input" />
              </Field>
              <div className="col-span-2">
                <SubmitButton className="btn btn-primary w-full">إضافة الخامة</SubmitButton>
              </div>
            </form>
          </SectionCard>

          <SectionCard title="حركة المخزون" subtitle="آخر 40 حركة" icon={<ClipboardList size={15} />}>
            <ul className="space-y-1.5">
              {transactions.map((row) => (
                <li key={row.tx.id} className="flex items-center justify-between gap-2 border-b border-line pb-1 text-[10.5px] last:border-none">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{row.materialName}</p>
                    <p className="text-[9px] text-muted">
                      {dateTimeAr(row.tx.createdAt)} · {row.tx.note ?? row.tx.reference ?? "—"}
                    </p>
                  </div>
                  <Badge tone={row.tx.type === "in" ? "good" : row.tx.type === "out" ? "warn" : "info"}>
                    {row.tx.type === "in" ? "+" : row.tx.type === "out" ? "-" : "="} {number(row.tx.quantity)} {row.unit}
                  </Badge>
                </li>
              ))}
              {transactions.length === 0 ? <li className="text-[11px] text-muted">لا توجد حركات.</li> : null}
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
