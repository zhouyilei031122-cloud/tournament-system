import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

// GET: Return current knockout draw/bracket info
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { config: true },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Get all knockout matches grouped by round
    const knockoutMatches = await prisma.match.findMany({
      where: { eventId, phase: 'knockout' },
      include: {
        playerA: { select: { id: true, nickname: true, tier: true, swissRank: true } },
        playerB: { select: { id: true, nickname: true, tier: true, swissRank: true } },
        winner: { select: { id: true, nickname: true } },
      },
      orderBy: [{ round: 'asc' }, { matchOrder: 'asc' }],
    })

    // Group by round
    const rounds: Record<number, typeof knockoutMatches> = {}
    for (const match of knockoutMatches) {
      if (!rounds[match.round]) rounds[match.round] = []
      rounds[match.round].push(match)
    }

    // Get all players in this knockout event
    const players = await prisma.player.findMany({
      where: { eventId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, nickname: true, tier: true, swissRank: true },
    })

    // Identify 3rd place match
    const thirdPlaceMatch = knockoutMatches.find((m) => m.matchOrder === -1)

    return NextResponse.json({
      eventStatus: event.status,
      players,
      rounds,
      totalMatches: knockoutMatches.length,
      thirdPlaceMatchId: thirdPlaceMatch?.id || null,
    })
  } catch {
    return NextResponse.json({ error: '获取淘汰赛抽签信息失败' }, { status: 500 })
  }
}

// POST: Redo the knockout draw (re-randomize) using players already in this event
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

    const event = await prisma.event.findUnique({
      where: { id: eventId },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Get all players in this knockout event
    const players = await prisma.player.findMany({
      where: { eventId },
      select: { id: true, nickname: true, swissRank: true },
    })

    if (players.length < 2) {
      return NextResponse.json({ error: '淘汰赛选手人数不足' }, { status: 400 })
    }

    // Delete all existing knockout matches
    await prisma.match.deleteMany({
      where: { eventId, phase: 'knockout' },
    })

    // RANDOM shuffle (Fisher-Yates)
    const shuffled = [...players]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }

    // Create first round matches: adjacent pairs
    const matches = []
    const pairCount = Math.floor(shuffled.length / 2)
    for (let i = 0; i < pairCount; i++) {
      matches.push({
        eventId,
        phase: 'knockout',
        round: 1,
        playerAId: shuffled[i * 2].id,
        playerBId: shuffled[i * 2 + 1].id,
        status: 'pending',
        matchOrder: i,
      })
    }

    await prisma.match.createMany({ data: matches })

    // Update event status
    await prisma.event.update({
      where: { id: eventId },
      data: { status: 'knockout_draw', currentPhase: 'knockout_draw' },
    })

    // Fetch created matches with player info for response
    const createdMatches = await prisma.match.findMany({
      where: { eventId, phase: 'knockout', round: 1 },
      include: {
        playerA: { select: { id: true, nickname: true, swissRank: true } },
        playerB: { select: { id: true, nickname: true, swissRank: true } },
      },
      orderBy: { matchOrder: 'asc' },
    })

    return NextResponse.json({
      success: true,
      currentPhase: 'knockout_draw',
      matches: createdMatches,
      totalPlayers: shuffled.length,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : '淘汰赛抽签失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
