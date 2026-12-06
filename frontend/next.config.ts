import type { NextConfig } from "next";

// The FastAPI backend. All browser requests go to /api/* on this origin and are proxied there.
const API = process.env.FP_API_URL ?? "http://127.0.0.1:8000";
// On Vercel with services (vercel.json), /api/* is routed to the backend service before it reaches Next.js,
// so Next only proxies when running elsewhere or when FP_API_URL points at a separately hosted backend.
const PROXY = !process.env.VERCEL || Boolean(process.env.FP_API_URL);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Tutor and project-drafting calls wait on a language model; the default 30 s proxy limit is too short.
  experimental: { proxyTimeout: 120_000 },
  async rewrites() {
    return PROXY ? [{ source: "/api/:path*", destination: `${API}/api/:path*` }] : [];
  },
};

export default nextConfig;
