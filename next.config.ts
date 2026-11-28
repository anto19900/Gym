import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versione desktop (.exe): server autonomo con solo i file necessari (vedi scripts/prepara-desktop.mjs)
  ...(process.env.DESKTOP_BUILD === "1" ? { output: "standalone" as const } : {}),
  // Pacchetti Node esterni (non bundlati): motore PDF e driver SQLite nativo
  serverExternalPackages: ["@react-pdf/renderer", "@prisma/adapter-libsql", "@libsql/client", "libsql"],
  experimental: {
    serverActions: { bodySizeLimit: "15mb" },
  },
};

export default nextConfig;
