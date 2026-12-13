import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Shell from "@/components/Shell";
import { getSettings } from "@/server/data";
import { getCart } from "@/server/commerce";
import { db } from "@/db";
import { materials } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ALG-BOOKS | إدارة المكتبات والطباعة",
  description:
    "نظام ALG-BOOKS الاحترافي لإدارة المكتبات التعليمية والمذكرات، تقسيم PDF، التسعير الذكي، الطلبات والطباعة والمخزون. تطوير م/ وائل الجمال.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [settings, cart, lowStock] = await Promise.all([
    getSettings(),
    getCart(),
    db.select().from(materials).where(eq(materials.category, "paper")),
  ]);
  const lowStockCount = lowStock.filter((m) => Number(m.quantity) <= Number(m.minQuantity)).length;

  return (
    <html lang="ar" dir="rtl" data-theme={settings.theme === "light" ? "light" : "dark"} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("alg-theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;}}catch(e){}`,
          }}
        />
      </head>
      <body className="antialiased">
        <Shell settings={settings} cartCount={cart.count} lowStockCount={lowStockCount}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
