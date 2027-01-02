import type { NextConfig } from "next";

const pagesBuild = process.env.PAGES_BUILD === "true";
const basePath = pagesBuild ? "/EstheticDental" : "";

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
  poweredByHeader: false,
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  ...(pagesBuild && {
    output: "export" as const,
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};
export default config;
