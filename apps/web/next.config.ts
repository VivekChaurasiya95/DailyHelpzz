import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@dailyhelpz/contracts", "@dailyhelpz/shared"],
};

export default nextConfig;

