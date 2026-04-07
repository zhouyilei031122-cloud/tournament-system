import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'
import { calculatePlayerStats, rankPlayers } from '@/lib/scoring'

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
    const { importType } = body

    if (!importType) {
      return NextResponse.json({ error: '缺少 importType' }, { status: 400 })
    }

    if (importType !== 'playoff' && importType !== 'knockout') {
      return NextResponse.json({ error: 'importType 必须是 playoff 或 knockout' }, { status: 400 })
    }

    const targetEvent = await prisma.event.findUnique({ where: { id: eventId } })
    if (!targetEvent) {
      return NextResponse.json({ error: '目标赛事不存在' }, { status: 404 })
    }

    // Clear existing players and matches in target event before importing
    await prisma.match.deleteMany({ where: { eventId } })
    await prisma.player.deleteMany({ where: { eventId } })

    // ─── importType === "playoff" ───────────────────────────────────────
    if (importType === 'playoff') {
      const { sourceEventId } = body
      if (!sourceEventId) {
        return NextResponse.json({ error: '缺少 sourceEventId' }, { status: 400 })
      }

      const sourceEvent = await prisma.event.findUnique({
        where: { id: sourceEventId },
        include: { config: true },
      })
      if (!sourceEvent) {
        return NextResponse.json({ error: '源赛事不存在' }, { status: 404 })
      }

      // Source should be a swiss event
      const standings = await getSwissStandings(prisma, sourceEventId, sourceEvent.config)

      const directQualifyCount = sourceEvent.config?.directQualifyCount ?? 8
      const playoffCount = sourceEvent.config?.playoffCount ?? 16

      // Players ranked from directQualifyCount+1 to directQualifyCount+playoffCount
      const playoffPlayers = standings.slice(directQualifyCount, directQualifyCount + playoffCount)

      if (playoffPlayers.length < 2) {
        return NextResponse.json({ error: '附加赛选手人数不足' }, { status: 400 })
      }

      // Get full player data from source
      const sourcePlayerIds = playoffPlayers.map((p) => p.id)
      const sourcePlayers = await prisma.player.findMany({
        where: { id: { in: sourcePlayerIds } },
      })

      // Build a map from source player id to source player data
      const sourceMap = new Map(sourcePlayers.map((p) => [p.id, p]))

      // Create new player records in target event (preserve order from standings)
      const createdPlayers = []
      for (const ranked of playoffPlayers) {
        const src = sourceMap.get(ranked.id)
        if (!src) continue
        const newPlayer = await prisma.player.create({
          data: {
            eventId,
            nickname: src.nickname,
            gameId: src.gameId,
            tier: src.tier,
            swissRank: src.swissRank,
          },
        })
        createdPlayers.push(newPlayer)
      }

      // Auto-generate playoff matches: first vs last by swiss ranking order
      const matches = []
      const half = Math.floor(createdPlayers.length / 2)
      for (let i = 0; i < half; i++) {
        const playerA = createdPlayers[i]
        const playerB = createdPlayers[createdPlayers.length - 1 - i]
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

      if (matches.length > 0) {
        await prisma.match.createMany({ data: matches })
      }

      return NextResponse.json({
        success: true,
        importedPlayers: createdPlayers.length,
        matchesCreated: matches.length,
      })
    }

    // ─── importType === "knockout" ──────────────────────────────────────
    if (importType === 'knockout') {
      const { swissEventId, playoffEventId } = body

      if (!swissEventId || !playoffEventId) {
        return NextResponse.json(
          { error: '淘汰赛导入需要 swissEventId 和 playoffEventId' },
          { status: 400 }
        )
      }

      // Validate swiss event
      const swissEvent = await prisma.event.findUnique({
        where: { id: swissEventId },
        include: { config: true },
      })
      if (!swissEvent) {
        return NextResponse.json({ error: '瑞士轮赛事不存在' }, { status: 404 })
      }

      // Validate playoff event
      const playoffEvent = await prisma.event.findUnique({
        where: { id: playoffEventId },
      })
      if (!playoffEvent) {
        return NextResponse.json({ error: '附加赛赛事不存在' }, { status: 404 })
      }

      const directQualifyCount = swissEvent.config?.directQualifyCount ?? 8

      // From swiss event: get direct qualifiers (top N by swissRank)
      const directQualifiers = await prisma.player.findMany({
        where: {
          eventId: swissEventId,
          swissRank: { lte: directQualifyCount, not: null },
        },
        orderBy: { swissRank: 'asc' },
      })

      // From playoff event: get winners of completed matches
      const playoffMatches = await prisma.match.findMany({
        where: { eventId: playoffEventId, phase: 'playoff', status: 'completed' },
      })
      const playoffWinnerIds = playoffMatches
        .filter((m) => m.winnerId)
        .map((m) => m.winnerId!)

      const playoffWinners = await prisma.player.findMany({
        where: { id: { in: playoffWinnerIds } },
      })

      // Import all players into current event
      const allSourcePlayers = [
        ...directQualifiers.map((p) => ({ ...p, importTier: 1 })),
        ...playoffWinners.map((p) => ({ ...p, importTier: 2 })),
      ]

      const createdPlayers = []
      for (const src of allSourcePlayers) {
        const newPlayer = await prisma.player.create({
          data: {
            eventId,
            nickname: src.nickname,
            gameId: src.gameId,
            tier: src.importTier,
          },
        })
        createdPlayers.push(newPlayer)
      }

      // Fisher-Yates shuffle
      const shuffled = [...createdPlayers]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }

      // Generate first round knockout matches from adjacent pairs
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

      if (matches.length > 0) {
        await prisma.match.createMany({ data: matches })
      }

      return NextResponse.json({
        success: true,
        importedPlayers: createdPlayers.length,
        directQualifiers: directQualifiers.length,
        playoffWinners: playoffWinners.length,
        matchesCreated: matches.length,
      })
    }

    return NextResponse.json({ error: '无效的 importType' }, { status: 400 })
  } catch (error) {
    const message = error instanceof Error ? error.message : '导入选手失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// Helper to get swiss standings from a swiss event
async function getSwissStandings(
  prisma: Awaited<ReturnType<typeof getDb>>,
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
