import type { NextConfig } from "next";

// The FastAPI backend. All browser requests go to /api/* on this origin and are proxied there.
const API = process.env.FP_API_URL ?? "http://127.0.0.1:8000";
if (process.env.VERCEL && !process.env.FP_API_URL) {
  // Without this the deployed site would proxy to localhost and every page would fail to load data.
  throw new Error("Set FP_API_URL in the Vercel project settings to the backend URL, e.g. https://frontier-path-api.onrender.com");
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Tutor and project-drafting calls wait on a language model; the default 30 s proxy limit is too short.
  experimental: { proxyTimeout: 120_000 },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};

export default nextConfig;
