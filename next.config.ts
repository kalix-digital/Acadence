import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Authenticated routes read the request session on every render, so Cache
  // Components is left off until the app has stable per-tenant caching needs.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The preview proxy forwards its own host, so a request from the browser
  // reports a different origin. Only set this variable in a preview or tunnel.
  // allowedDevOrigins serves the dev server's own code files to the browser in
  // development; without it the browser loads HTML but hydration never starts,
  // so client components (for example the generation monitor) stay dead.
  ...(process.env.PREVIEW_SERVER_ACTIONS_ORIGIN
    ? {
        allowedDevOrigins: [process.env.PREVIEW_SERVER_ACTIONS_ORIGIN],
        experimental: {
          serverActions: {
            allowedOrigins: [process.env.PREVIEW_SERVER_ACTIONS_ORIGIN],
          },
        },
      }
    : {}),
};

export default nextConfig;
