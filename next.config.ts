import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Client-only AI — no server routes required
  serverExternalPackages: ["@mlc-ai/web-llm"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
