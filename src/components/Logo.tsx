import type { ReactNode } from "react";

export function Logo({ size = 40, showText = false }: { size?: number; showText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="ALG-BOOKS logo">
        <rect x="1.5" y="1.5" width="45" height="45" rx="13" fill="url(#algGrad)" />
        <rect x="1.5" y="1.5" width="45" height="45" rx="13" stroke="rgba(255,255,255,.22)" />
        <path d="M14 15.5h13.5a4.5 4.5 0 0 1 4.5 4.5v6H14v-10.5Z" fill="rgba(255,255,255,.16)" stroke="#fff" strokeWidth="1.8" />
        <rect x="14" y="26" width="18" height="7.5" rx="2" fill="#F59E0B" />
        <path d="M17 33.5h12v3.5H17z" fill="#fff" opacity=".9" />
        <path d="M20 14V9.5A1.5 1.5 0 0 1 21.5 8h7A1.5 1.5 0 0 1 30 9.5V14" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="28.6" cy="20.4" r="1.5" fill="#34D399" />
        <path d="M33.5 31.5h3.5v6h-3.5z" fill="#fff" opacity=".55" />
        <defs>
          <linearGradient id="algGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#0B1E4B" />
          </linearGradient>
        </defs>
      </svg>
      {showText ? (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-wide text-white">ALG-BOOKS</span>
          <span className="block text-[10px] font-semibold text-white/60">إدارة المكتبات والطباعة</span>
        </span>
      ) : null}
    </span>
  );
}

export default Logo;
