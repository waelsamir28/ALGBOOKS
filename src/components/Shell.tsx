"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Heart,
  Layers3,
  LayoutDashboard,
  LibraryBig,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  Printer,
  ReceiptText,
  Scissors,
  Search,
  Settings,
  ShoppingBasket,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import Logo from "@/components/Logo";
import { APP_NAME, DEVELOPER, NAV_ITEMS, SUPPORT_PHONE } from "@/lib/constants";
import { saveTheme } from "@/server/actions/admin";

const ICONS: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  library: LibraryBig,
  stages: GraduationCap,
  grades: Layers3,
  subjects: BookOpen,
  teachers: Users,
  split: Scissors,
  basket: ShoppingBasket,
  printer: Printer,
  orders: ClipboardList,
  sales: ReceiptText,
  inventory: Boxes,
  reports: BarChart3,
  favorites: Heart,
  settings: Settings,
};

export default function Shell({
  children,
  settings,
  cartCount,
  lowStockCount,
}: {
  children: React.ReactNode;
  settings: Record<string, string>;
  cartCount: number;
  lowStockCount: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [theme, setTheme] = useState(settings.theme === "light" ? "light" : "dark");
  const [, startTransition] = useTransition();

  useEffect(() => {
    const saved = window.localStorage.getItem("alg-sidebar");
    if (saved === "1") setCollapsed(true);
  }, []);

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        router.push("/printing");
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "o") {
        event.preventDefault();
        router.push("/library?import=1");
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        router.push("/library");
      }
      if (event.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [router]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("alg-theme", next);
    startTransition(() => {
      void saveTheme(next);
    });
  }

  function toggleCollapsed() {
    setCollapsed((v) => {
      window.localStorage.setItem("alg-sidebar", v ? "0" : "1");
      return !v;
    });
  }

  const activeItem = [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));

  const sidebar = (
    <aside
      className={`flex h-full shrink-0 flex-col bg-sidebar text-white transition-all duration-300 ${
        collapsed ? "w-[76px]" : "w-[262px]"
      }`}
      style={{
        background: "linear-gradient(180deg, var(--sidebar), var(--sidebar-2))",
        borderLeft: "1px solid rgba(255,255,255,.07)",
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-4">
        <Link href="/" className="flex items-center gap-2 overflow-hidden">
          <Logo size={38} showText={!collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setDrawer(false)}
          className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="إغلاق القائمة"
        >
          <X size={17} />
        </button>
      </div>

      <div className={`mx-3 mb-3 rounded-xl bg-white/5 px-2.5 py-2 ${collapsed ? "text-center" : ""}`}>
        {collapsed ? (
          <Sparkles size={15} className="mx-auto text-accent" />
        ) : (
          <>
            <p className="text-[10px] font-bold text-white/50">العام الدراسي</p>
            <p className="text-xs font-extrabold text-accent">{settings.academicYear}</p>
          </>
        )}
      </div>

      <nav className="nav-scroll flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = activeItem?.href === item.href;
          const isBasket = item.href === "/basket";
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={`group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-all ${
                active
                  ? "bg-white text-[#0f2557] shadow-[0_10px_22px_-16px_rgba(0,0,0,.9)]"
                  : "text-white/72 hover:bg-white/10 hover:text-white"
              } ${collapsed ? "justify-center" : ""}`}
            >
              <Icon size={17} className={active ? "text-[#1d4ed8]" : "text-white/70 group-hover:text-accent"} />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {!collapsed && isBasket && cartCount > 0 ? (
                <span className="mr-auto grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-extrabold text-[#231503]">
                  {cartCount}
                </span>
              ) : null}
              {active ? <span className="absolute inset-y-2 -right-2 w-1 rounded-full bg-accent" /> : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-2">
        <button
          type="button"
          onClick={toggleCollapsed}
          className={`hidden w-full items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-white/70 hover:bg-white/10 hover:text-white lg:flex ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {collapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
          {!collapsed && "طي القائمة"}
        </button>
        <div className={`mt-1 flex items-center gap-2 rounded-xl bg-white/5 px-2.5 py-2 ${collapsed ? "justify-center" : ""}`}>
          <span className="grid size-7 place-items-center rounded-lg bg-accent/20 text-[10px] font-extrabold text-accent">
            و.ج
          </span>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[11px] font-bold">{DEVELOPER}</p>
              <p className="text-[9.5px] text-white/55">الدعم الفني: {SUPPORT_PHONE}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-ink">
      <div className="hidden lg:flex">{sidebar}</div>

      {drawer ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="relative mr-auto h-full">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-16 shrink-0 items-center gap-2 border-b border-line bg-card/70 px-3 backdrop-blur sm:px-5">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="btn btn-xs lg:hidden"
            aria-label="فتح القائمة"
          >
            <Menu size={16} />
          </button>

          <div className="hidden min-w-0 flex-col sm:flex">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-muted">
              <span>{APP_NAME}</span>
              <span className="text-muted/50">/</span>
              <span className="text-primary">{activeItem?.label ?? "لوحة التحكم"}</span>
            </p>
            <p className="truncate text-sm font-extrabold">{activeItem?.label ?? "لوحة التحكم"}</p>
          </div>

          <form action="/library" className="relative mx-auto w-full max-w-md">
            <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              name="q"
              className="input !rounded-xl !bg-card2 pr-9 pl-16"
              placeholder="ابحث عن كتاب، مدرس، مادة…"
              aria-label="البحث"
            />
            <kbd className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 rounded-md border border-line bg-card px-1.5 py-0.5 text-[9px] font-bold text-muted">
              Ctrl K
            </kbd>
          </form>

          <div className="flex items-center gap-1.5">
            <Link href="/inventory" className="relative btn btn-xs" title="تنبيهات نقص المخزون">
              <Bell size={15} />
              {lowStockCount > 0 ? (
                <span className="absolute -left-1 -top-1 grid size-4 place-items-center rounded-full bg-[var(--bad)] text-[9px] font-extrabold text-white">
                  {lowStockCount}
                </span>
              ) : null}
            </Link>
            <Link href="/basket" className="relative btn btn-xs" title="سلة الطلبات">
              <ShoppingBasket size={15} />
              {cartCount > 0 ? (
                <span className="absolute -left-1 -top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-extrabold text-[#231503]">
                  {cartCount}
                </span>
              ) : null}
            </Link>
            <button type="button" onClick={toggleTheme} className="btn btn-xs" title="تبديل الثيم">
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <a href={`tel:${SUPPORT_PHONE}`} className="btn btn-xs hidden sm:inline-flex" title="الدعم الفني">
              <Phone size={14} />
              <span dir="ltr">{SUPPORT_PHONE}</span>
            </a>
            <span className="hidden h-6 w-px bg-line sm:block" />
            <span className="hidden text-left text-[10px] leading-tight sm:block">
              <span className="block font-bold">{settings.libraryName}</span>
              <span className="block text-muted">إصدار 1.0.0</span>
            </span>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1640px] p-4 sm:p-5 lg:p-6">{children}</div>
        </main>

        <footer className="no-print flex h-8 shrink-0 items-center justify-between gap-2 border-t border-line bg-card/80 px-3 text-[10px] text-muted">
          <span className="flex items-center gap-2">
            <span className="status-dot bg-[var(--good)]" />
            قاعدة البيانات متصلة — وضع سطح المكتب المحلي
          </span>
          <span className="hidden items-center gap-3 md:flex">
            <span>Ctrl+O استيراد PDF</span>
            <span>Ctrl+P مركز الطباعة</span>
            <span>Esc إغلاق</span>
          </span>
          <span className="font-semibold text-muted">
            {DEVELOPER} · <span dir="ltr">{SUPPORT_PHONE}</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
