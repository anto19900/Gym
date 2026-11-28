import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versione desktop (.exe): server autonomo con solo i file necessari (vedi scripts/prepara-desktop.mjs)
  ...(process.env.DESKTOP_BUILD === "1" ? { output: "standalone" as const } : {}),
  // @react-pdf/renderer va eseguito come pacchetto Node esterno (non bundlato)
  serverExternalPackages: ["@react-pdf/renderer"],
  experimental: {
    serverActions: { bodySizeLimit: "15mb" },
  },
};

export default nextConfig;
