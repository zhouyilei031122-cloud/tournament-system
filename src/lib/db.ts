import { PrismaClient } from '../generated/prisma/client'

let cachedClient: PrismaClient | null = null

export async function getDb(): Promise<PrismaClient> {
  // Vercel deployment: use Turso (libSQL, SQLite-compatible)
  if (process.env.TURSO_DATABASE_URL) {
    if (!cachedClient) {
      const { PrismaLibSql } = await import('@prisma/adapter-libsql')
      const adapter = new PrismaLibSql({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      })
      cachedClient = new PrismaClient({ adapter })
    }
    return cachedClient
  }

  // Cloudflare deployment: use D1
  const { getCloudflareContext } = await import('@opennextjs/cloudflare')
  const { PrismaD1 } = await import('@prisma/adapter-d1')
  const { env } = await getCloudflareContext()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new PrismaClient({ adapter: new PrismaD1(env.DB as any) })
}
