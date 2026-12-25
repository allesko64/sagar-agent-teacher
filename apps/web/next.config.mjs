export default {
  distDir: process.env.KURMA_DIST_DIR || ".next",
  serverExternalPackages: [
    "@electric-sql/pglite",
    "pg",
    "@vercel/sandbox",
    "@jitl/quickjs-singlefile-cjs-release-sync",
  ],
  outputFileTracingIncludes: { "/api/lab": ["./public/runtime/check.cjs"] },
  devIndicators: false,
  experimental: { cpus: 2 },
};
