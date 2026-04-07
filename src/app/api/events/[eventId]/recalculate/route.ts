import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'
import { calculatePlayerStats } from '@/lib/scoring'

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
      include: { config: true },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Get all completed matches (all phases)
    const completedMatches = await prisma.match.findMany({
      where: {
        eventId,
        status: 'completed',
      },
      select: {
        playerAId: true,
        playerBId: true,
        scoreA: true,
        scoreB: true,
      },
    })

    const matchResults = completedMatches.map((m) => ({
      playerAId: m.playerAId,
      playerBId: m.playerBId,
      scoreA: m.scoreA!,
      scoreB: m.scoreB!,
    }))

    // Get all players
    const players = await prisma.player.findMany({
      where: { eventId },
      select: { id: true },
    })

    const winPoints = event.config?.winPoints ?? 3
    const drawPoints = event.config?.drawPoints ?? 1
    const lossPoints = event.config?.lossPoints ?? 0

    // Recalculate and update each player's stats
    let updatedCount = 0
    for (const player of players) {
      const stats = calculatePlayerStats(player.id, matchResults, winPoints, drawPoints, lossPoints)

      await prisma.player.update({
        where: { id: player.id },
        data: {
          totalPoints: stats.totalPoints,
          totalGF: stats.totalGF,
          totalGA: stats.totalGA,
          totalGD: stats.totalGD,
          wins: stats.wins,
          draws: stats.draws,
          losses: stats.losses,
          played: stats.played,
        },
      })

      updatedCount++
    }

    return NextResponse.json({
      success: true,
      updatedPlayers: updatedCount,
      matchesProcessed: completedMatches.length,
    })
  } catch {
    return NextResponse.json({ error: '重新计算失败' }, { status: 500 })
  }
}
