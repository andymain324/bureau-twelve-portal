import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Every page here is private and per-person, so we render fresh on each request
  // and never cache one client's page where another could receive it.
  cacheComponents: false,
  // The Collection Schedule PDF reads its fonts and logo from disk at request time.
  outputFileTracingIncludes: {
    "/collection/schedule": ["./src/assets/**/*"],
    "/admin/clients/*/schedule": ["./src/assets/**/*"],
  },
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
