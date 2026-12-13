"use client";

import { Printer } from "lucide-react";

export default function PrintButton({ label = "طباعة / PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn no-print" onClick={() => window.print()}>
      <Printer size={14} /> {label}
    </button>
  );
}
