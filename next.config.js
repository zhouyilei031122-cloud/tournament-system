/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    '@prisma/adapter-d1',
    '@prisma/adapter-libsql',
    '@libsql/client',
  ],
}

module.exports = nextConfig
