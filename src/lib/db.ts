import { PrismaClient } from '../generated/prisma/client'
import { PrismaD1 } from '@prisma/adapter-d1'
import { getCloudflareContext } from '@opennextjs/cloudflare'

export async function getDb(): Promise<PrismaClient> {
  const { env } = await getCloudflareContext()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adapter = new PrismaD1(env.DB as any)
  return new PrismaClient({ adapter })
}
