import Link from "next/link";
import { ArrowLeft, Plus, Printer, Scissors, Sparkles } from "lucide-react";

export default function DashboardBanner({
  title,
  subtitle,
  libraryName,
  academicYear,
}: {
  title: string;
  subtitle: string;
  libraryName: string;
  academicYear: string;
}) {
  return (
    <section className="relative mb-5 overflow-hidden rounded-[22px] border border-line">
      <div className="mesh relative grid gap-4 p-5 sm:p-6 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        <div className="grid-fade absolute inset-0 opacity-[0.16]" />
        <div className="relative">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="badge badge-accent">
              <Sparkles size={11} /> نظام إدارة المكتبات والطباعة
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/80">
              {libraryName}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/80">
              {academicYear}
            </span>
          </div>
          <h2 className="text-xl font-black leading-tight text-white sm:text-[26px]">{title}</h2>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-white/70 sm:text-[13px]">{subtitle}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/library?import=1" className="btn btn-accent !text-xs">
              <Plus size={14} /> كتاب جديد
            </Link>
            <Link href="/splitter" className="btn !border-white/20 !bg-white/10 !text-xs !text-white hover:!bg-white/20">
              <Scissors size={14} /> تقسيم PDF
            </Link>
            <Link href="/printing" className="btn !border-white/20 !bg-white/10 !text-xs !text-white hover:!bg-white/20">
              <Printer size={14} /> مركز الطباعة
            </Link>
            <Link
              href="/reports"
              className="btn !border-white/20 !bg-transparent !text-xs !text-white/80 hover:!bg-white/10"
            >
              تقرير اليوم <ArrowLeft size={13} />
            </Link>
          </div>
        </div>

        <div className="relative hidden justify-self-end lg:block">
          <svg width="290" height="170" viewBox="0 0 290 170" fill="none" aria-hidden>
            <defs>
              <linearGradient id="paperG" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#ffffff" stopOpacity=".95" />
                <stop offset="1" stopColor="#dbeafe" stopOpacity=".8" />
              </linearGradient>
              <linearGradient id="printerG" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#f8fafc" />
                <stop offset="1" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
            <ellipse cx="150" cy="158" rx="118" ry="12" fill="rgba(0,0,0,.28)" />
            <g transform="translate(146 18) rotate(8)">
              <rect x="0" y="0" width="76" height="98" rx="6" fill="#f59e0b" />
              <rect x="6" y="6" width="64" height="86" rx="4" fill="#b45309" opacity=".5" />
              <text x="38" y="48" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">
                الجزء الأول
              </text>
              <text x="38" y="64" textAnchor="middle" fill="rgba(255,255,255,.8)" fontSize="7">
                مكتبة ALG
              </text>
            </g>
            <g transform="translate(96 34) rotate(-6)">
              <rect x="0" y="0" width="78" height="102" rx="6" fill="#1d4ed8" />
              <rect x="6" y="6" width="66" height="90" rx="4" fill="#1e3a8a" />
              <rect x="14" y="18" width="46" height="5" rx="2.5" fill="#f59e0b" />
              <rect x="14" y="30" width="38" height="3.5" rx="1.75" fill="rgba(255,255,255,.75)" />
              <rect x="14" y="38" width="44" height="3.5" rx="1.75" fill="rgba(255,255,255,.5)" />
              <rect x="14" y="46" width="30" height="3.5" rx="1.75" fill="rgba(255,255,255,.4)" />
              <circle cx="60" cy="84" r="9" fill="rgba(245,158,11,.9)" />
            </g>
            <g transform="translate(30 62)">
              <rect x="0" y="0" width="76" height="64" rx="10" fill="url(#printerG)" />
              <rect x="0" y="0" width="76" height="18" rx="8" fill="#e2e8f0" />
              <rect x="8" y="54" width="60" height="16" rx="4" fill="url(#paperG)" />
              <rect x="16" y="24" width="44" height="8" rx="4" fill="#94a3b8" />
              <circle cx="64" cy="10" r="3" fill="#22c55e" />
              <rect x="10" y="38" width="14" height="5" rx="2.5" fill="#3b82f6" />
              <rect x="28" y="38" width="14" height="5" rx="2.5" fill="#f59e0b" />
            </g>
            <g fill="#f59e0b" opacity=".9">
              <circle cx="238" cy="46" r="3" />
              <circle cx="258" cy="70" r="2" />
              <circle cx="220" cy="26" r="2" />
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
