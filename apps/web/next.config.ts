import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O Dockerfile pede o servidor autónomo; `pnpm start` continua a usar o build normal.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
};

export default nextConfig;
