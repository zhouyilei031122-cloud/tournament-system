import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'
import { generateSwissDraw } from '@/lib/draw-algorithm'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params

    const matches = await prisma.match.findMany({
      where: { eventId, phase: 'swiss' },
      include: {
        playerA: { select: { id: true, nickname: true, tier: true } },
        playerB: { select: { id: true, nickname: true, tier: true } },
        winner: { select: { id: true, nickname: true } },
      },
      orderBy: [{ round: 'asc' }, { matchOrder: 'asc' }],
    })

    // Organize by round
    const rounds: Record<number, typeof matches> = {}
    for (const match of matches) {
      if (!rounds[match.round]) {
        rounds[match.round] = []
      }
      rounds[match.round].push(match)
    }

    return NextResponse.json({ rounds, totalMatches: matches.length })
  } catch {
    return NextResponse.json({ error: '获取抽签结果失败' }, { status: 500 })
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

    // Get event with config
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { config: true },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Get all players
    const players = await prisma.player.findMany({
      where: { eventId },
      select: { id: true, tier: true },
    })

    if (players.length < 2) {
      return NextResponse.json({ error: '选手人数不足，至少需要2人' }, { status: 400 })
    }

    if (players.length % 2 !== 0) {
      return NextResponse.json({ error: '选手人数必须为偶数' }, { status: 400 })
    }

    // Delete existing swiss matches for this event
    await prisma.match.deleteMany({
      where: { eventId, phase: 'swiss' },
    })

    // Run draw algorithm
    const allowSameTier = event.config?.allowSameTierMatch ?? true
    const drawResults = generateSwissDraw(players, event.swissRounds, allowSameTier)

    // Create match records in bulk
    const matchData = drawResults.map((draw, index) => ({
      eventId,
      phase: 'swiss' as const,
      round: draw.round,
      playerAId: draw.playerAId,
      playerBId: draw.playerBId,
      status: 'pending' as const,
      matchOrder: index,
    }))

    await prisma.match.createMany({
      data: matchData,
    })

    // Update event status
    await prisma.event.update({
      where: { id: eventId },
      data: {
        status: 'draw_complete',
        currentPhase: 'swiss_round_1',
      },
    })

    // Return the created matches organized by round
    const createdMatches = await prisma.match.findMany({
      where: { eventId, phase: 'swiss' },
      include: {
        playerA: { select: { id: true, nickname: true, tier: true } },
        playerB: { select: { id: true, nickname: true, tier: true } },
      },
      orderBy: [{ round: 'asc' }, { matchOrder: 'asc' }],
    })

    const rounds: Record<number, typeof createdMatches> = {}
    for (const match of createdMatches) {
      if (!rounds[match.round]) {
        rounds[match.round] = []
      }
      rounds[match.round].push(match)
    }

    return NextResponse.json({
      success: true,
      totalMatches: createdMatches.length,
      rounds,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : '抽签失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
