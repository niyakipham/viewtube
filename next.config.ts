import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  distDir: "dist",
  output: "export",
};

export default nextConfig;
