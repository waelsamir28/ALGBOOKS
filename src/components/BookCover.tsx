import { BookOpen, CheckCircle2, Palette } from "lucide-react";
import { COVER_COLORS } from "@/lib/constants";

export default function BookCover({
  title,
  teacher,
  color,
  isSolved,
  isColored,
  academicYear = "2025 / 2026",
  pages,
  compact = false,
  coverUrl,
}: {
  title: string;
  teacher?: string | null;
  color?: string | null;
  isSolved?: boolean;
  isColored?: boolean;
  academicYear?: string;
  pages?: number;
  compact?: boolean;
  coverUrl?: string | null;
}) {
  const base = color || COVER_COLORS[0];
  return (
    <div
      className="cover-shadow relative w-full overflow-hidden rounded-lg"
      style={{
        aspectRatio: compact ? "4 / 3" : "3 / 4",
        background: `linear-gradient(150deg, ${base} 0%, color-mix(in srgb, ${base} 62%, #050b18) 62%, #050b18 100%)`,
      }}
    >
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt={title} className="absolute inset-0 size-full object-cover" />
      ) : null}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(circle at 85% 0%, rgba(245,158,11,.55), transparent 42%), radial-gradient(circle at 10% 100%, rgba(255,255,255,.28), transparent 45%)",
        }}
      />
      <svg className="absolute left-0 top-0 h-full w-full opacity-[0.13]" viewBox="0 0 120 160" fill="none">
        <path d="M0 120L120 40M0 150L120 70M20 0L0 20M60 0L0 60" stroke="white" strokeWidth="1.5" />
      </svg>
      <div className="relative flex h-full flex-col justify-between p-3 text-white">
        <div className="flex items-start justify-between gap-1">
          <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[8px] font-bold backdrop-blur">
            {academicYear}
          </span>
          <span className="flex gap-1">
            {isSolved ? (
              <span title="محلول" className="grid size-5 place-items-center rounded-md bg-emerald-500/90">
                <CheckCircle2 size={11} />
              </span>
            ) : null}
            {isColored ? (
              <span title="ألوان" className="grid size-5 place-items-center rounded-md bg-amber-500/90 text-[#231503]">
                <Palette size={11} />
              </span>
            ) : null}
          </span>
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1 text-[8px] font-bold text-white/70">
            <BookOpen size={10} />
            <span>ALG-BOOKS</span>
          </div>
          <p className={`font-extrabold leading-snug drop-shadow-sm ${compact ? "line-clamp-2 text-[11px]" : "line-clamp-3 text-[12.5px]"}`}>
            {title}
          </p>
          {teacher ? <p className="mt-1 truncate text-[9.5px] text-white/75">{teacher}</p> : null}
        </div>

        <div className="flex items-center justify-between border-t border-white/20 pt-1.5 text-[8.5px] text-white/70">
          <span>{pages ? `${pages} صفحة` : "بدون ملف"}</span>
          <span className="font-bold text-accent">ALG</span>
        </div>
      </div>
    </div>
  );
}
