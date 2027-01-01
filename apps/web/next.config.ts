import type { NextConfig } from "next";

const pagesBuild = process.env.PAGES_BUILD === "true";
const basePath = pagesBuild ? "/EstheticDental" : "";

const config: NextConfig = {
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
