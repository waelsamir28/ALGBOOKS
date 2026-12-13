"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import SubmitButton from "@/components/SubmitButton";
import { createPrintJob } from "@/server/actions/commerce";

type BookOption = {
  id: number;
  title: string;
  pageCount: number;
  isColored: boolean;
  parts: { id: number; name: string; pages: number }[];
};

export default function PrintJobForm({
  books,
  printers,
  defaultPrinter,
}: {
  books: BookOption[];
  printers: { id: number; name: string; isDefault: boolean }[];
  defaultPrinter: string;
}) {
  const [bookId, setBookId] = useState(String(books[0]?.id ?? ""));
  const book = books.find((b) => String(b.id) === bookId);
  const [partId, setPartId] = useState("");

  return (
    <form action={createPrintJob} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:items-end">
      <label className="xl:col-span-2">
        <span className="label">الكتاب</span>
        <select
          name="bookId"
          className="select"
          value={bookId}
          onChange={(e) => {
            setBookId(e.target.value);
            setPartId("");
          }}
          required
        >
          {books.map((b) => (
            <option key={b.id} value={b.id}>{b.title}</option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">الجزء</span>
        <select name="partId" className="select" value={partId} onChange={(e) => setPartId(e.target.value)}>
          <option value="">الكتاب كامل ({book?.pageCount ?? 0} صفحة)</option>
          {book?.parts.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.pages} صفحة)</option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">الطابعة / Foxit</span>
        <select name="printerName" className="select" defaultValue={defaultPrinter}>
          {printers.map((p) => (
            <option key={p.id} value={p.name}>{p.name}</option>
          ))}
          <option value={defaultPrinter}>{defaultPrinter}</option>
          <option value="Foxit PDF Reader">Foxit PDF Reader</option>
        </select>
      </label>
      <div className="grid grid-cols-3 gap-1.5">
        <label>
          <span className="label">نسخ</span>
          <input name="copies" type="number" min={1} defaultValue={1} className="input" />
        </label>
        <label>
          <span className="label">الطباعة</span>
          <select name="colorMode" className="select" defaultValue={book?.isColored ? "color" : "bw"}>
            <option value="bw">أبيض</option>
            <option value="color">ألوان</option>
          </select>
        </label>
        <label>
          <span className="label">الوجه</span>
          <select name="duplex" className="select" defaultValue="on">
            <option value="on">وجهين</option>
            <option value="off">وجه</option>
          </select>
        </label>
      </div>
      <SubmitButton className="btn btn-primary" pendingLabel="جارٍ التجهيز…">
        <Printer size={14} /> تجهيز عملية طباعة
      </SubmitButton>
    </form>
  );
}
