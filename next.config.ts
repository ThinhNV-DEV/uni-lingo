import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App chạy hoàn toàn trong trình duyệt nên xuất ra web tĩnh.
  output: "export",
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
