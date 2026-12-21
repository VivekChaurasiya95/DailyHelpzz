import type { NextConfig } from "next";

const staticExport = process.env.DAILYHELPZ_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  transpilePackages: ["@dailyhelpz/contracts", "@dailyhelpz/shared"],
  ...(staticExport ? { output: "export", trailingSlash: true } : {
    async rewrites() {
      return {
        beforeFiles: [],
        afterFiles: [
          { source: "/family/:profileId", destination: "/family/member" },
          { source: "/requests/:requestId", destination: "/requests/detail" },
        ],
        fallback: [],
      };
    },
  }),
};

export default nextConfig;

