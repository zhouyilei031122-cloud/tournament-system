// Scoring and ranking utilities

interface PlayerStats {
  id: string
  totalPoints: number
  totalGF: number
  totalGA: number
  totalGD: number
  wins: number
  draws: number
  losses: number
  played: number
}

interface MatchResult {
  playerAId: string
  playerBId: string
  scoreA: number
  scoreB: number
}

export function calculatePlayerStats(
  playerId: string,
  matches: MatchResult[],
  winPoints: number = 3,
  drawPoints: number = 1,
  lossPoints: number = 0
): PlayerStats {
  let totalGF = 0, totalGA = 0, wins = 0, draws = 0, losses = 0, played = 0

  for (const m of matches) {
    if (m.playerAId === playerId) {
      totalGF += m.scoreA
      totalGA += m.scoreB
      played++
      if (m.scoreA > m.scoreB) wins++
      else if (m.scoreA === m.scoreB) draws++
      else losses++
    } else if (m.playerBId === playerId) {
      totalGF += m.scoreB
      totalGA += m.scoreA
      played++
      if (m.scoreB > m.scoreA) wins++
      else if (m.scoreB === m.scoreA) draws++
      else losses++
    }
  }

  return {
    id: playerId,
    totalPoints: wins * winPoints + draws * drawPoints + losses * lossPoints,
    totalGF,
    totalGA,
    totalGD: totalGF - totalGA,
    wins,
    draws,
    losses,
    played
  }
}

export function rankPlayers(
  players: PlayerStats[],
  tiebreakerOrder: string[] = ['gd', 'gf', 'h2h', 'ga'],
  matches?: MatchResult[]
): PlayerStats[] {
  return [...players].sort((a, b) => {
    // Primary: points descending
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints

    for (const rule of tiebreakerOrder) {
      switch (rule) {
        case 'gd':
          if (b.totalGD !== a.totalGD) return b.totalGD - a.totalGD
          break
        case 'gf':
          if (b.totalGF !== a.totalGF) return b.totalGF - a.totalGF
          break
        case 'ga':
          if (a.totalGA !== b.totalGA) return a.totalGA - b.totalGA // less is better
          break
        case 'h2h':
          if (matches) {
            const h2h = getH2HResult(a.id, b.id, matches)
            if (h2h !== 0) return -h2h // positive means a is better
          }
          break
      }
    }
    return 0
  })
}

function getH2HResult(idA: string, idB: string, matches: MatchResult[]): number {
  // Returns positive if A beat B, negative if B beat A, 0 if draw/no match
  for (const m of matches) {
    if (m.playerAId === idA && m.playerBId === idB) {
      return m.scoreA - m.scoreB
    }
    if (m.playerAId === idB && m.playerBId === idA) {
      return m.scoreB - m.scoreA
    }
  }
  return 0
}
