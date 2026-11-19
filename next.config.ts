import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Realtime uses a websocket to the same Supabase host.
const supabaseWs = supabaseUrl.replace(/^https:/, "wss:");

// Content Security Policy: tells the browser where scripts, styles and network
// calls may come from. Nonces would be stricter, but they don't work with
// Partial Prerendering, so this follows the Next.js "without nonces" setup.
// 'unsafe-inline' is needed for Next.js's own inline scripts; dev also needs
// 'unsafe-eval' for React's error overlay.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${supabaseUrl} ${supabaseWs}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Only when deployed (Vercel sets VERCEL=1), so local tests on plain
  // http://localhost aren't switched to https.
  ...(process.env.VERCEL ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Don't guess file types (stops a text file being run as a script).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send only the site origin to other sites, never full URLs with run ids.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Older browsers' version of frame-ancestors 'none' (no clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Turn off browser features the app never uses.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  // Always use HTTPS for two years (browsers ignore this on plain http).
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
