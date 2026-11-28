// Shared hosting (CloudLinux/cPanel) caps processes per account. Next spawns
// one build worker per CPU core of the *whole server*, which hits that cap
// (`spawn ... EAGAIN`). deploy-cpanel.sh sets NEXT_BUILD_CPUS=1; unset locally.
const buildCpus = Number(process.env.NEXT_BUILD_CPUS) || undefined;

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(buildCpus && {
    experimental: {
      cpus: buildCpus,
      workerThreads: false,
      webpackBuildWorker: false, // build in-process: one less child process
    },
  }),
  // Self-hosted deployment
  output: "standalone",
  // deploy-cpanel.sh builds into a separate folder and swaps it in afterwards,
  // so the live site keeps serving the old build while the new one compiles.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Server deploys can skip the slow type-check step (run `npm run typecheck`
  // before pushing instead). Never skipped unless explicitly requested.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1" },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
