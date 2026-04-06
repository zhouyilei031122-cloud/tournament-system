import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'
import { calculatePlayerStats, rankPlayers } from '@/lib/scoring'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId } = await params
    const body = await request.json()
    const { targetPhase } = body

    if (!targetPhase) {
      return NextResponse.json({ error: '缺少目标阶段参数' }, { status: 400 })
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { config: true },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Handle different phase transitions
    if (targetPhase.startsWith('swiss_round_')) {
      // Advance to the next swiss round
      await prisma.event.update({
        where: { id: eventId },
        data: {
          currentPhase: targetPhase,
          status: 'in_progress',
        },
      })

      return NextResponse.json({ success: true, currentPhase: targetPhase })
    }

    if (targetPhase === 'playoff') {
      // Generate playoff matches from standings
      const standings = await getStandings(eventId, event.config)

      const directQualify = event.config?.directQualifyCount ?? 8
      const playoffCount = event.config?.playoffCount ?? 16

      // Players ranked directQualify+1 to directQualify+playoffCount are in playoffs
      // They are paired: 9th vs 24th, 10th vs 23rd, etc.
      const playoffPlayers = standings.slice(directQualify, directQualify + playoffCount)

      if (playoffPlayers.length < 2) {
        return NextResponse.json({ error: '附加赛选手人数不足' }, { status: 400 })
      }

      // Delete existing playoff matches
      await prisma.match.deleteMany({
        where: { eventId, phase: 'playoff' },
      })

      // Pair: first vs last, second vs second-to-last, etc.
      const matches = []
      const half = Math.floor(playoffPlayers.length / 2)
      for (let i = 0; i < half; i++) {
        const playerA = playoffPlayers[i]
        const playerB = playoffPlayers[playoffPlayers.length - 1 - i]
        matches.push({
          eventId,
          phase: 'playoff',
          round: 1,
          playerAId: playerA.id,
          playerBId: playerB.id,
          status: 'pending',
          matchOrder: i,
        })
      }

      await prisma.match.createMany({ data: matches })

      await prisma.event.update({
        where: { id: eventId },
        data: { currentPhase: 'playoff', status: 'in_progress' },
      })

      // Update swiss ranks
      for (let i = 0; i < standings.length; i++) {
        await prisma.player.update({
          where: { id: standings[i].id },
          data: { swissRank: i + 1 },
        })
      }

      return NextResponse.json({
        success: true,
        currentPhase: 'playoff',
        playoffMatches: matches.length,
      })
    }

    if (targetPhase === 'knockout') {
      // Generate knockout bracket from direct qualifiers + playoff winners
      const standings = await getStandings(eventId, event.config)
      const directQualify = event.config?.directQualifyCount ?? 8

      // Direct qualifiers (top N from swiss)
      const directPlayers = standings.slice(0, directQualify)

      // Playoff winners
      const playoffMatches = await prisma.match.findMany({
        where: { eventId, phase: 'playoff', status: 'completed' },
      })
      const playoffWinnerIds = playoffMatches
        .filter((m) => m.winnerId)
        .map((m) => m.winnerId!)

      const playoffWinners = await prisma.player.findMany({
        where: { id: { in: playoffWinnerIds } },
        select: { id: true },
      })

      // Combine: direct qualifiers + playoff winners
      const knockoutPlayers = [
        ...directPlayers.map((p) => p.id),
        ...playoffWinners.map((p) => p.id),
      ]

      if (knockoutPlayers.length < 2) {
        return NextResponse.json({ error: '淘汰赛选手人数不足' }, { status: 400 })
      }

      // Delete existing knockout matches
      await prisma.match.deleteMany({
        where: { eventId, phase: 'knockout' },
      })

      // Generate first round knockout bracket
      // Seed: 1st vs last, 2nd vs second-to-last, etc.
      const matches = []
      const half = Math.floor(knockoutPlayers.length / 2)
      for (let i = 0; i < half; i++) {
        matches.push({
          eventId,
          phase: 'knockout',
          round: 1,
          playerAId: knockoutPlayers[i],
          playerBId: knockoutPlayers[knockoutPlayers.length - 1 - i],
          status: 'pending',
          matchOrder: i,
        })
      }

      await prisma.match.createMany({ data: matches })

      await prisma.event.update({
        where: { id: eventId },
        data: { currentPhase: 'knockout', status: 'in_progress' },
      })

      return NextResponse.json({
        success: true,
        currentPhase: 'knockout',
        knockoutMatches: matches.length,
        totalKnockoutPlayers: knockoutPlayers.length,
      })
    }

    if (targetPhase === 'finished') {
      await prisma.event.update({
        where: { id: eventId },
        data: { currentPhase: 'finished', status: 'finished' },
      })

      return NextResponse.json({ success: true, currentPhase: 'finished' })
    }

    return NextResponse.json({ error: '无效的目标阶段' }, { status: 400 })
  } catch (error) {
    const message = error instanceof Error ? error.message : '阶段推进失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// Helper to get current standings
async function getStandings(
  eventId: string,
  config: { winPoints: number; drawPoints: number; lossPoints: number; tiebreakerOrder: string } | null
) {
  const completedMatches = await prisma.match.findMany({
    where: { eventId, phase: 'swiss', status: 'completed' },
    select: { playerAId: true, playerBId: true, scoreA: true, scoreB: true },
  })

  const matchResults = completedMatches.map((m) => ({
    playerAId: m.playerAId,
    playerBId: m.playerBId,
    scoreA: m.scoreA!,
    scoreB: m.scoreB!,
  }))

  const players = await prisma.player.findMany({
    where: { eventId },
    select: { id: true },
  })

  const winPoints = config?.winPoints ?? 3
  const drawPoints = config?.drawPoints ?? 1
  const lossPoints = config?.lossPoints ?? 0
  const tiebreakerOrder = (config?.tiebreakerOrder ?? 'gd,gf,h2h,ga').split(',')

  const stats = players.map((p) =>
    calculatePlayerStats(p.id, matchResults, winPoints, drawPoints, lossPoints)
  )

  return rankPlayers(stats, tiebreakerOrder, matchResults)
}
