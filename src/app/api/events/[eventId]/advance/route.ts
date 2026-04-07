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

    const category = event.category || 'swiss'

    // ═══════════════════════════════════════════════════════════════════════
    // SWISS events
    // ═══════════════════════════════════════════════════════════════════════
    if (category === 'swiss') {
      // ─── swiss_in_progress: Start swiss rounds ────────────────────────
      if (targetPhase === 'swiss_in_progress') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'swiss_in_progress', currentPhase: 'swiss_in_progress' },
        })
        return NextResponse.json({ success: true, currentPhase: 'swiss_in_progress' })
      }

      // ─── swiss_complete: Validate all matches done, calc standings ────
      if (targetPhase === 'swiss_complete') {
        const pendingSwiss = await prisma.match.count({
          where: { eventId, phase: 'swiss', status: { not: 'completed' } },
        })
        if (pendingSwiss > 0) {
          return NextResponse.json(
            { error: `还有 ${pendingSwiss} 场瑞士轮比赛未完成` },
            { status: 400 }
          )
        }

        const standings = await getStandings(prisma, eventId, event.config)

        // Update all player swissRank
        for (let i = 0; i < standings.length; i++) {
          await prisma.player.update({
            where: { id: standings[i].id },
            data: { swissRank: i + 1 },
          })
        }

        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'swiss_complete', currentPhase: 'swiss_complete' },
        })

        return NextResponse.json({
          success: true,
          currentPhase: 'swiss_complete',
          standingsCount: standings.length,
        })
      }

      // ─── finished: Mark swiss event as finished ───────────────────────
      if (targetPhase === 'finished') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'finished', currentPhase: 'finished' },
        })
        return NextResponse.json({ success: true, currentPhase: 'finished' })
      }

      return NextResponse.json({ error: '瑞士轮赛事无效的目标阶段' }, { status: 400 })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PLAYOFF events
    // ═══════════════════════════════════════════════════════════════════════
    if (category === 'playoff') {
      // ─── importing_players: mark as importing ─────────────────────────
      if (targetPhase === 'importing_players') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'importing_players', currentPhase: 'importing_players' },
        })
        return NextResponse.json({ success: true, currentPhase: 'importing_players' })
      }

      // ─── in_progress: Start playoff matches ───────────────────────────
      if (targetPhase === 'in_progress') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'in_progress', currentPhase: 'in_progress' },
        })
        return NextResponse.json({ success: true, currentPhase: 'in_progress' })
      }

      // ─── finished: Validate all matches done, mark finished ───────────
      if (targetPhase === 'finished') {
        const pendingPlayoff = await prisma.match.count({
          where: { eventId, phase: 'playoff', status: { not: 'completed' } },
        })
        if (pendingPlayoff > 0) {
          return NextResponse.json(
            { error: `还有 ${pendingPlayoff} 场附加赛比赛未完成` },
            { status: 400 }
          )
        }

        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'finished', currentPhase: 'finished' },
        })
        return NextResponse.json({ success: true, currentPhase: 'finished' })
      }

      return NextResponse.json({ error: '附加赛赛事无效的目标阶段' }, { status: 400 })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // KNOCKOUT events
    // ═══════════════════════════════════════════════════════════════════════
    if (category === 'knockout') {
      // ─── importing_players: mark as importing ─────────────────────────
      if (targetPhase === 'importing_players') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'importing_players', currentPhase: 'importing_players' },
        })
        return NextResponse.json({ success: true, currentPhase: 'importing_players' })
      }

      // ─── knockout_draw: mark as draw phase ────────────────────────────
      if (targetPhase === 'knockout_draw') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'knockout_draw', currentPhase: 'knockout_draw' },
        })
        return NextResponse.json({ success: true, currentPhase: 'knockout_draw' })
      }

      // ─── in_progress: Start knockout matches ──────────────────────────
      if (targetPhase === 'in_progress') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'in_progress', currentPhase: 'in_progress' },
        })
        return NextResponse.json({ success: true, currentPhase: 'in_progress' })
      }

      // ─── next_round: Generate next round from winners ─────────────────
      if (targetPhase === 'next_round') {
        // Find the current (highest) knockout round
        const latestMatch = await prisma.match.findFirst({
          where: { eventId, phase: 'knockout' },
          orderBy: { round: 'desc' },
        })

        if (!latestMatch) {
          return NextResponse.json({ error: '没有淘汰赛比赛' }, { status: 400 })
        }

        const currentRound = latestMatch.round

        // Check all matches in current round are completed
        const pendingKnockout = await prisma.match.count({
          where: { eventId, phase: 'knockout', round: currentRound, status: { not: 'completed' } },
        })
        if (pendingKnockout > 0) {
          return NextResponse.json(
            { error: `当前轮次还有 ${pendingKnockout} 场比赛未完成` },
            { status: 400 }
          )
        }

        // Collect winners of current round regular matches (exclude 3rd/4th place match), ordered by matchOrder
        const currentMatches = await prisma.match.findMany({
          where: { eventId, phase: 'knockout', round: currentRound },
          orderBy: { matchOrder: 'asc' },
        })

        const regularMatches = currentMatches.filter((m) => m.matchOrder >= 0)
        const winners = regularMatches
          .filter((m) => m.winnerId)
          .map((m) => m.winnerId!)

        if (winners.length === 0) {
          return NextResponse.json({ error: '没有获胜者' }, { status: 400 })
        }

        // If only 1 winner from regular matches, we're at the final round.
        // Check that all matches in current round are completed (including 3rd/4th place match).
        if (winners.length === 1) {
          // Find the final match (matchOrder >= 0) and the 3rd/4th place match (matchOrder === -1)
          const finalMatch = currentMatches.find((m) => m.matchOrder >= 0 && m.winnerId)
          const thirdPlaceMatch = currentMatches.find((m) => m.matchOrder === -1)

          // Check if 3rd/4th place match still pending
          if (thirdPlaceMatch && thirdPlaceMatch.status !== 'completed') {
            return NextResponse.json(
              { error: '三四名决赛尚未完成，请先录入三四名决赛比分' },
              { status: 400 }
            )
          }

          if (!finalMatch) {
            return NextResponse.json({ error: '未找到决赛比赛' }, { status: 400 })
          }

          // Set final ranks: 1st = final winner, 2nd = final loser
          const championId = finalMatch.winnerId!
          const runnerUpId = finalMatch.playerAId === championId
            ? finalMatch.playerBId
            : finalMatch.playerAId

          await prisma.player.update({
            where: { id: championId },
            data: { finalRank: 1 },
          })
          await prisma.player.update({
            where: { id: runnerUpId },
            data: { finalRank: 2 },
          })

          // Set 3rd/4th place ranks from the 3rd/4th place match
          if (thirdPlaceMatch && thirdPlaceMatch.winnerId) {
            const thirdId = thirdPlaceMatch.winnerId
            const fourthId = thirdPlaceMatch.playerAId === thirdId
              ? thirdPlaceMatch.playerBId
              : thirdPlaceMatch.playerAId

            await prisma.player.update({
              where: { id: thirdId },
              data: { finalRank: 3 },
            })
            await prisma.player.update({
              where: { id: fourthId },
              data: { finalRank: 4 },
            })
          }

          await prisma.event.update({
            where: { id: eventId },
            data: { status: 'finished', currentPhase: 'finished' },
          })

          return NextResponse.json({
            success: true,
            currentPhase: 'finished',
            champion: championId,
          })
        }

        // Otherwise, pair winners for next round: [0] vs [1], [2] vs [3], etc.
        const nextRound = currentRound + 1
        const nextMatches = []
        const nextPairCount = Math.floor(winners.length / 2)
        for (let i = 0; i < nextPairCount; i++) {
          nextMatches.push({
            eventId,
            phase: 'knockout',
            round: nextRound,
            playerAId: winners[i * 2],
            playerBId: winners[i * 2 + 1],
            status: 'pending',
            matchOrder: i,
          })
        }

        // When there are exactly 2 winners (semi-final → final),
        // also create a 3rd/4th place match from the 2 losers
        if (winners.length === 2) {
          const losers = regularMatches
            .filter((m) => m.winnerId)
            .map((m) => {
              return m.winnerId === m.playerAId ? m.playerBId : m.playerAId
            })

          if (losers.length === 2) {
            nextMatches.push({
              eventId,
              phase: 'knockout',
              round: nextRound,
              playerAId: losers[0],
              playerBId: losers[1],
              status: 'pending',
              matchOrder: -1, // Special marker: 3rd/4th place match
            })
          }
        }

        await prisma.match.createMany({ data: nextMatches })

        return NextResponse.json({
          success: true,
          currentPhase: 'in_progress',
          round: nextRound,
          matchesCreated: nextMatches.length,
          remainingPlayers: winners.length,
        })
      }

      // ─── finished: Mark knockout event as finished ────────────────────
      if (targetPhase === 'finished') {
        await prisma.event.update({
          where: { id: eventId },
          data: { status: 'finished', currentPhase: 'finished' },
        })
        return NextResponse.json({ success: true, currentPhase: 'finished' })
      }

      return NextResponse.json({ error: '淘汰赛赛事无效的目标阶段' }, { status: 400 })
    }

    return NextResponse.json({ error: '未知的赛事类别: ' + category }, { status: 400 })
  } catch (error) {
    const message = error instanceof Error ? error.message : '阶段推进失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// Helper to get current swiss standings
async function getStandings(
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
