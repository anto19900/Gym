import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @react-pdf/renderer va eseguito come pacchetto Node esterno (non bundlato)
  serverExternalPackages: ["@react-pdf/renderer"],
  experimental: {
    serverActions: { bodySizeLimit: "15mb" },
  },
};

export default nextConfig;
