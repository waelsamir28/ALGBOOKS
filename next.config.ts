import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // نسخة مستقلة (standalone) تُستخدم لبناء ملف EXE موحّد عبر pkg
  output: "standalone",
};

export default nextConfig;
