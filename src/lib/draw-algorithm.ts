// Swiss-round draw algorithm
// Each player plays X rounds, facing opponents from different tiers
// Constraints: 
// - Each player has exactly swissRounds opponents
// - From each tier, face approximately equal number of opponents
// - No repeat matchups
// - Symmetry: if A faces B, B faces A

interface PlayerForDraw {
  id: string
  tier: number
}

interface DrawResult {
  round: number
  playerAId: string
  playerBId: string
}

export function generateSwissDraw(
  players: PlayerForDraw[],
  rounds: number,
  allowSameTier: boolean = true
): DrawResult[] {
  const n = players.length
  if (n % 2 !== 0) {
    throw new Error('Player count must be even')
  }
  
  // Group players by tier
  const tiers: Map<number, string[]> = new Map()
  for (const p of players) {
    if (!tiers.has(p.tier)) tiers.set(p.tier, [])
    tiers.get(p.tier)!.push(p.id)
  }
  
  // Shuffle players within each tier
  for (const [, tierPlayers] of tiers) {
    shuffleArray(tierPlayers)
  }
  
  const results: DrawResult[] = []
  const matchups: Set<string> = new Set() // track "idA-idB" to avoid repeats
  const playerOpponents: Map<string, string[]> = new Map()
  
  for (const p of players) {
    playerOpponents.set(p.id, [])
  }
  
  // Try to generate pairings for each round
  for (let round = 1; round <= rounds; round++) {
    const paired: Set<string> = new Set()
    const roundPairings: DrawResult[] = []
    
    // Shuffle all players for this round for randomness
    const shuffled = [...players]
    shuffleArray(shuffled)
    
    // Sort by number of opponents assigned so far (least first) for balance
    shuffled.sort((a, b) => 
      (playerOpponents.get(a.id)?.length || 0) - (playerOpponents.get(b.id)?.length || 0)
    )
    
    for (let i = 0; i < shuffled.length; i++) {
      const pA = shuffled[i]
      if (paired.has(pA.id)) continue
      
      // Find best opponent for pA
      let bestOpponent: PlayerForDraw | null = null
      let bestScore = -Infinity
      
      for (let j = i + 1; j < shuffled.length; j++) {
        const pB = shuffled[j]
        if (paired.has(pB.id)) continue
        
        const key = [pA.id, pB.id].sort().join('-')
        if (matchups.has(key)) continue // already played
        
        if (!allowSameTier && pA.tier === pB.tier) continue
        
        // Scoring: prefer cross-tier, prefer less-matched tiers
        let score = 0
        if (pA.tier !== pB.tier) score += 10
        
        // Prefer opponents from tiers not yet faced much
        const aOpps = playerOpponents.get(pA.id) || []
        const bOpps = playerOpponents.get(pB.id) || []
        score -= aOpps.filter(id => players.find(p => p.id === id)?.tier === pB.tier).length
        score -= bOpps.filter(id => players.find(p => p.id === id)?.tier === pA.tier).length
        
        if (score > bestScore) {
          bestScore = score
          bestOpponent = pB
        }
      }
      
      if (bestOpponent) {
        const key = [pA.id, bestOpponent.id].sort().join('-')
        matchups.add(key)
        paired.add(pA.id)
        paired.add(bestOpponent.id)
        playerOpponents.get(pA.id)!.push(bestOpponent.id)
        playerOpponents.get(bestOpponent.id)!.push(pA.id)
        roundPairings.push({
          round,
          playerAId: pA.id,
          playerBId: bestOpponent.id
        })
      }
    }
    
    // If some players couldn't be paired (fallback: pair remaining with relaxed constraints)
    const unpaired = shuffled.filter(p => !paired.has(p.id))
    for (let i = 0; i < unpaired.length - 1; i += 2) {
      const pA = unpaired[i]
      const pB = unpaired[i + 1]
      const key = [pA.id, pB.id].sort().join('-')
      if (!matchups.has(key)) {
        matchups.add(key)
        playerOpponents.get(pA.id)!.push(pB.id)
        playerOpponents.get(pB.id)!.push(pA.id)
      }
      roundPairings.push({
        round,
        playerAId: pA.id,
        playerBId: pB.id
      })
    }
    
    results.push(...roundPairings)
  }
  
  return results
}

function shuffleArray<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
}
