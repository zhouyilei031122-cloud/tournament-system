import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params
    const { searchParams } = new URL(request.url)
    const tier = searchParams.get('tier')

    const where: Record<string, unknown> = { eventId }
    if (tier) {
      where.tier = parseInt(tier, 10)
    }

    const players = await prisma.player.findMany({
      where,
      orderBy: [{ tier: 'asc' }, { nickname: 'asc' }],
    })

    return NextResponse.json(players)
  } catch {
    return NextResponse.json({ error: '获取选手列表失败' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId } = await params
    const body = await request.json()
    const { nickname, gameId, tier, avatar, notes } = body

    if (!nickname || tier === undefined) {
      return NextResponse.json({ error: '缺少必要字段（nickname, tier）' }, { status: 400 })
    }

    // Verify event exists
    const event = await prisma.event.findUnique({ where: { id: eventId } })
    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    const player = await prisma.player.create({
      data: {
        eventId,
        nickname,
        gameId: gameId || null,
        tier: parseInt(String(tier), 10),
        avatar: avatar || null,
        notes: notes || null,
      },
    })

    return NextResponse.json(player, { status: 201 })
  } catch {
    return NextResponse.json({ error: '创建选手失败' }, { status: 500 })
  }
}
