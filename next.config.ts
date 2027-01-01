import type { NextConfig } from "next";

// Every screen is personal to the signed-in user, so nothing is cached or prerendered.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/reports/pdf": ["./assets/fonts/*.ttf"] },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      // Invite links carry a token in the path, so never leak it to other sites.
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },
};
export default nextConfig;
