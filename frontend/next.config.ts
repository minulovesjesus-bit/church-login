import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const frontendRoot = dirname(fileURLToPath(import.meta.url));
const fastApiOrigin = process.env.FASTAPI_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.0.153"],
  turbopack: { root: frontendRoot },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${fastApiOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
