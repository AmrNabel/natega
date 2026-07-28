/** @type {import('next').NextConfig} */
const nextConfig = {
  // better-sqlite3 is a native module — keep it external so webpack doesn't bundle it.
  serverExternalPackages: ['better-sqlite3'],
  // Ship the 85MB DB inside the /api/search serverless function.
  outputFileTracingIncludes: {
    '/api/search': ['./db/natega.sqlite'],
  },
};
export default nextConfig;
