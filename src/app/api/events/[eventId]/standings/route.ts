import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { calculatePlayerStats, rankPlayers } from '@/lib/scoring'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params

    // Get event config for scoring rules
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { config: true },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Get all completed swiss matches
    const completedMatches = await prisma.match.findMany({
      where: {
        eventId,
        phase: 'swiss',
        status: 'completed',
      },
      select: {
        playerAId: true,
        playerBId: true,
        scoreA: true,
        scoreB: true,
      },
    })

    // Convert to MatchResult format (scores are guaranteed non-null for completed matches)
    const matchResults = completedMatches.map((m) => ({
      playerAId: m.playerAId,
      playerBId: m.playerBId,
      scoreA: m.scoreA!,
      scoreB: m.scoreB!,
    }))

    // Get all players
    const players = await prisma.player.findMany({
      where: { eventId },
      select: {
        id: true,
        nickname: true,
        tier: true,
        avatar: true,
      },
    })

    // Calculate stats for each player
    const winPoints = event.config?.winPoints ?? 3
    const drawPoints = event.config?.drawPoints ?? 1
    const lossPoints = event.config?.lossPoints ?? 0
    const tiebreakerOrder = (event.config?.tiebreakerOrder ?? 'gd,gf,h2h,ga').split(',')

    const playerStats = players.map((player) =>
      calculatePlayerStats(player.id, matchResults, winPoints, drawPoints, lossPoints)
    )

    // Rank players
    const ranked = rankPlayers(playerStats, tiebreakerOrder, matchResults)

    // Merge player info with stats and add rank
    const standings = ranked.map((stats, index) => {
      const playerInfo = players.find((p) => p.id === stats.id)
      return {
        rank: index + 1,
        ...playerInfo,
        ...stats,
      }
    })

    return NextResponse.json({
      standings,
      totalPlayers: players.length,
      completedMatches: completedMatches.length,
    })
  } catch {
    return NextResponse.json({ error: '获取积分榜失败' }, { status: 500 })
  }
}
