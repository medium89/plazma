import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const config: NextConfig = {
  basePath,
  ...(staticExport ? { output: "export", trailingSlash: true } : {
    output: "standalone",
    async rewrites() {
      const backend = process.env.PLAZMA_API_ORIGIN || "http://127.0.0.1:8093";
      return [{ source: "/api/:path*", destination: backend + "/api/:path*" }];
    },
  }),
  poweredByHeader: false,
};
export default config;
