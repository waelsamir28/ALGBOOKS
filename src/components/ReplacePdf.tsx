"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

export default function ReplacePdf({ bookId, className = "btn" }: { bookId: number; className?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bookId", String(bookId));
      const res = await fetch("/api/pdf/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; pageCount?: number; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "فشل استبدال الملف.");
      setMessage({ ok: true, text: `تم استبدال النسخة (${data.pageCount} صفحة) والاحتفاظ بالنسخة السابقة في السجل.` });
      router.refresh();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "خطأ غير متوقع" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className={className} onClick={() => inputRef.current?.click()} disabled={busy}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
        {busy ? "جارٍ الرفع…" : "استبدال PDF"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      {message ? (
        <p className={`mt-1.5 text-[10.5px] font-semibold ${message.ok ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
