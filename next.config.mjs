/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-hosted deployment
  output: "standalone",
  // Server deploys can skip the slow type-check step (run `npm run typecheck`
  // before pushing instead). Never skipped unless explicitly requested.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1" },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
