/**
 * 自然语言比分解析器
 * 
 * 支持的格式：
 *   "张三 3:1 李四"
 *   "张三 3-1 李四"
 *   "张三3比1李四"
 *   "张三 vs 李四 3:1"
 *   "张三VS李四 3-1"
 *   "张三 3 1 李四"
 *   "张三赢了李四 3比1"
 *   "张三 胜 李四 3:1"
 *   "@机器人 张三 3:1 李四"
 *   "报分 张三 3:1 李四"
 */

export interface ParsedResult {
  playerA: string
  playerB: string
  scoreA: number
  scoreB: number
  confidence: number  // 0-1, how confident we are in the parse
  raw: string
}

export function parseMatchResult(text: string): ParsedResult | null {
  // Clean the input
  let cleaned = text.trim()

  // Remove common bot prefixes: @xxx, /report, 报分, 录入, etc.
  cleaned = cleaned.replace(/^[@＠][^\s]+\s*/g, '')
  cleaned = cleaned.replace(/^(报分|录入|比分|结果|成绩|提交)[：:\s]*/g, '')
  cleaned = cleaned.replace(/^\/(report|score|submit)\s*/gi, '')
  cleaned = cleaned.trim()

  if (!cleaned) return null

  // Strategy 1: "PlayerA <score>:<score> PlayerB" or "PlayerA <score>-<score> PlayerB"
  // Most common: "张三 3:1 李四" / "张三 3-1 李四"
  const pattern1 = /^(.+?)\s*(\d+)\s*[:：\-]\s*(\d+)\s+(.+?)$/
  const m1 = cleaned.match(pattern1)
  if (m1) {
    return {
      playerA: cleanPlayerName(m1[1]),
      scoreA: parseInt(m1[2]),
      scoreB: parseInt(m1[3]),
      playerB: cleanPlayerName(m1[4]),
      confidence: 0.95,
      raw: text,
    }
  }

  // Strategy 2: "PlayerA vs PlayerB <score>:<score>"
  const pattern2 = /^(.+?)\s*(?:vs|VS|ＶＳ|对阵|对|打)\s*(.+?)\s+(\d+)\s*[:：\-]\s*(\d+)\s*$/
  const m2 = cleaned.match(pattern2)
  if (m2) {
    return {
      playerA: cleanPlayerName(m2[1]),
      playerB: cleanPlayerName(m2[2]),
      scoreA: parseInt(m2[3]),
      scoreB: parseInt(m2[4]),
      confidence: 0.9,
      raw: text,
    }
  }

  // Strategy 3: "PlayerA <score>比<score> PlayerB"
  const pattern3 = /^(.+?)\s*(\d+)\s*比\s*(\d+)\s*(.+?)$/
  const m3 = cleaned.match(pattern3)
  if (m3) {
    return {
      playerA: cleanPlayerName(m3[1]),
      scoreA: parseInt(m3[2]),
      scoreB: parseInt(m3[3]),
      playerB: cleanPlayerName(m3[4]),
      confidence: 0.9,
      raw: text,
    }
  }

  // Strategy 4: "PlayerA vs/对 PlayerB <score>比<score>"
  const pattern4 = /^(.+?)\s*(?:vs|VS|对阵|对|打)\s*(.+?)\s+(\d+)\s*比\s*(\d+)\s*$/
  const m4 = cleaned.match(pattern4)
  if (m4) {
    return {
      playerA: cleanPlayerName(m4[1]),
      playerB: cleanPlayerName(m4[2]),
      scoreA: parseInt(m4[3]),
      scoreB: parseInt(m4[4]),
      confidence: 0.85,
      raw: text,
    }
  }

  // Strategy 5: "PlayerA 赢/胜 PlayerB score:score"
  const pattern5 = /^(.+?)\s*(?:赢了?|胜了?|击败)\s*(.+?)\s+(\d+)\s*[:：\-比]\s*(\d+)\s*$/
  const m5 = cleaned.match(pattern5)
  if (m5) {
    return {
      playerA: cleanPlayerName(m5[1]),
      playerB: cleanPlayerName(m5[2]),
      scoreA: parseInt(m5[3]),
      scoreB: parseInt(m5[4]),
      confidence: 0.8,
      raw: text,
    }
  }

  // Strategy 6: Score before names "3:1 PlayerA vs PlayerB"
  const pattern6 = /^(\d+)\s*[:：\-]\s*(\d+)\s+(.+?)\s*(?:vs|VS|对阵|对)\s*(.+?)$/
  const m6 = cleaned.match(pattern6)
  if (m6) {
    return {
      scoreA: parseInt(m6[1]),
      scoreB: parseInt(m6[2]),
      playerA: cleanPlayerName(m6[3]),
      playerB: cleanPlayerName(m6[4]),
      confidence: 0.75,
      raw: text,
    }
  }

  // Strategy 7: Loose pattern - two names and two numbers somewhere
  const numbers = cleaned.match(/\d+/g)
  if (numbers && numbers.length >= 2) {
    // Remove numbers and separators to find names
    const namesPart = cleaned
      .replace(/\d+/g, '|')
      .replace(/[:：\-比vs对VS打赢胜了击败]/g, '|')
      .split('|')
      .map(s => s.trim())
      .filter(s => s.length > 0)
    
    if (namesPart.length >= 2) {
      return {
        playerA: cleanPlayerName(namesPart[0]),
        playerB: cleanPlayerName(namesPart[namesPart.length > 2 ? namesPart.length - 1 : 1]),
        scoreA: parseInt(numbers[0]),
        scoreB: parseInt(numbers[1]),
        confidence: 0.5,
        raw: text,
      }
    }
  }

  return null
}

function cleanPlayerName(name: string): string {
  return name
    .replace(/^[《「【\[(<（]+/, '')
    .replace(/[》」】\])>）]+$/, '')
    .replace(/^选手/, '')
    .trim()
}

/**
 * Try to match parsed player names to actual players in the database
 * Returns the best matching player id or null
 */
export function fuzzyMatchPlayer(
  name: string,
  players: { id: string; nickname: string; gameId: string }[]
): { id: string; nickname: string; score: number } | null {
  if (!name) return null
  
  const lower = name.toLowerCase()

  // Exact match on nickname
  const exact = players.find(
    p => p.nickname.toLowerCase() === lower || p.gameId.toLowerCase() === lower
  )
  if (exact) return { id: exact.id, nickname: exact.nickname, score: 1.0 }

  // Contains match
  const contains = players.find(
    p =>
      p.nickname.toLowerCase().includes(lower) ||
      lower.includes(p.nickname.toLowerCase()) ||
      p.gameId.toLowerCase().includes(lower) ||
      lower.includes(p.gameId.toLowerCase())
  )
  if (contains) return { id: contains.id, nickname: contains.nickname, score: 0.7 }

  // Character overlap for Chinese names (partial match)
  let bestMatch: { id: string; nickname: string; score: number } | null = null
  for (const p of players) {
    const overlap = calculateOverlap(lower, p.nickname.toLowerCase())
    if (overlap > 0.5 && (!bestMatch || overlap > bestMatch.score)) {
      bestMatch = { id: p.id, nickname: p.nickname, score: overlap }
    }
    const overlapId = calculateOverlap(lower, p.gameId.toLowerCase())
    if (overlapId > 0.5 && (!bestMatch || overlapId > bestMatch.score)) {
      bestMatch = { id: p.id, nickname: p.nickname, score: overlapId }
    }
  }

  return bestMatch
}

function calculateOverlap(a: string, b: string): number {
  if (a.length === 0 || b.length === 0) return 0
  const setA = new Set([...a])
  const setB = new Set([...b])
  let common = 0
  for (const c of setA) {
    if (setB.has(c)) common++
  }
  return (2 * common) / (setA.size + setB.size)
}
