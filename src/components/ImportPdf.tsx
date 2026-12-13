"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2, Upload, X } from "lucide-react";
import { COVER_COLORS } from "@/lib/constants";

type Option = { id: number; name: string };

export default function ImportPdf({
  open,
  onClose,
  teachers,
  subjects,
  grades,
  academicYear,
}: {
  open: boolean;
  onClose: () => void;
  teachers: Option[];
  subjects: Option[];
  grades: Option[];
  academicYear: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [meta, setMeta] = useState({
    title: "",
    teacherId: "",
    subjectId: "",
    gradeId: "",
    academicYear,
    printingNotes: "",
    description: "",
    color: COVER_COLORS[0],
    isSolved: false,
    isColored: false,
    isBooklet: false,
  });

  if (!open) return null;

  function pick(list: FileList | null) {
    if (!list) return;
    const selected = Array.from(list).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    setFiles(selected);
    setError(selected.length === 0 ? "يُسمح بملفات PDF فقط." : null);
    if (selected.length === 1 && !meta.title) {
      setMeta((m) => ({ ...m, title: selected[0].name.replace(/\.pdf$/i, "") }));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (files.length === 0) {
      setError("اختر ملف PDF واحداً على الأقل.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let lastId: number | null = null;
      const duplicates: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", files.length > 1 ? file.name.replace(/\.pdf$/i, "") : meta.title || file.name);
        fd.append("teacherId", meta.teacherId);
        fd.append("subjectId", meta.subjectId);
        fd.append("gradeId", meta.gradeId);
        fd.append("academicYear", meta.academicYear);
        fd.append("printingNotes", meta.printingNotes);
        fd.append("description", meta.description);
        fd.append("coverColor", meta.color);
        if (meta.isSolved) fd.append("isSolved", "1");
        if (meta.isColored) fd.append("isColored", "1");
        if (meta.isBooklet) fd.append("isBooklet", "1");
        const res = await fetch("/api/pdf/upload", { method: "POST", body: fd });
        const data = (await res.json()) as { ok?: boolean; id?: number; error?: string; duplicate?: boolean };
        if (!res.ok || !data.ok) {
          if (data.duplicate) duplicates.push(file.name);
          else throw new Error(data.error || "فشل استيراد الملف.");
        } else {
          lastId = data.id ?? null;
        }
      }
      router.refresh();
      if (lastId) router.push(`/books/${lastId}`);
      else if (duplicates.length > 0) setError(`هذه الملفات مستوردة بالفعل: ${duplicates.join(", ")}`);
      else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-6">
      <form onSubmit={submit} className="card fade-in my-4 w-full max-w-3xl p-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <FileUp size={16} className="text-primary" /> استيراد ملف PDF
            </h2>
            <p className="text-[11px] text-muted">استخراج عدد الصفحات تلقائياً + تحقق من الصحة والتكرار</p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-xs" aria-label="إغلاق">
            <X size={15} />
          </button>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <div
            className="card-soft flex cursor-pointer flex-col items-center justify-center gap-1 border-dashed p-5 text-center sm:col-span-2"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pick(e.dataTransfer.files);
            }}
          >
            <Upload size={22} className="text-primary" />
            <p className="text-xs font-bold">اسحب ملفات PDF هنا أو اضغط للاختيار</p>
            <p className="text-[10px] text-muted">يدعم عدة ملفات في نفس الوقت — التحقق من التكرار تلقائي</p>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              hidden
              onChange={(e) => pick(e.target.files)}
            />
            {files.length > 0 ? (
              <div className="mt-2 flex flex-wrap justify-center gap-1">
                {files.map((f) => (
                  <span key={f.name} className="badge badge-info">
                    {f.name} · {(f.size / 1024 / 1024).toFixed(1)}MB
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <label className="block">
            <span className="label">اسم الكتاب</span>
            <input
              className="input"
              value={meta.title}
              onChange={(e) => setMeta({ ...meta, title: e.target.value })}
              placeholder="مذكرة الرياضيات – الجبر"
              disabled={files.length > 1}
            />
          </label>
          <label className="block">
            <span className="label">المدرس</span>
            <select className="select" value={meta.teacherId} onChange={(e) => setMeta({ ...meta, teacherId: e.target.value })}>
              <option value="">بدون مدرس</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">المادة</span>
            <select className="select" value={meta.subjectId} onChange={(e) => setMeta({ ...meta, subjectId: e.target.value })}>
              <option value="">اختر المادة</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">الصف الدراسي</span>
            <select className="select" value={meta.gradeId} onChange={(e) => setMeta({ ...meta, gradeId: e.target.value })}>
              <option value="">اختر الصف</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">العام الدراسي</span>
            <input className="input" value={meta.academicYear} onChange={(e) => setMeta({ ...meta, academicYear: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">لون الغلاف</span>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {COVER_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setMeta({ ...meta, color: c })}
                  className={`size-6 rounded-full border-2 ${meta.color === c ? "border-accent" : "border-transparent"}`}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">ملاحظات الطباعة</span>
            <textarea
              className="textarea"
              rows={2}
              value={meta.printingNotes}
              onChange={(e) => setMeta({ ...meta, printingNotes: e.target.value })}
              placeholder="ورق 80 جم – أبيض وأسود – وجهين…"
            />
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            {(
              [
                ["isSolved", "محلول"],
                ["isColored", "ملون"],
                ["isBooklet", "Booklet"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={meta[key]}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.checked })}
                  className="size-4 accent-[var(--primary)]"
                />
                {label}
              </label>
            ))}
          </div>

          {error ? <p className="sm:col-span-2 rounded-xl bg-[var(--bad-soft)] px-3 py-2 text-xs font-semibold text-[var(--bad)]">{error}</p> : null}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
          <p className="text-[10px] text-muted">الحجم الأقصى للملف 60 ميجابايت.</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn">
              إلغاء
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {busy ? "جارٍ الاستيراد…" : "استيراد"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
