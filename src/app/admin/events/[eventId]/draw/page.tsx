'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'

interface Player {
  id: string
  nickname: string
  tier: number
  swissRank?: number | null
}

interface Match {
  id: string
  round: number
  phase: string
  playerAId: string
  playerBId: string
  scoreA: number | null
  scoreB: number | null
  status: string
  playerA?: Player
  playerB?: Player
}

interface EventInfo {
  id: string
  name: string
  status: string
  swissRounds: number
  config?: {
    allowSameTierMatch: boolean
    directQualifyCount: number
    playoffCount: number
  } | null
}

interface KnockoutDrawInfo {
  eventStatus: string
  directQualifiers?: { id: string; nickname: string; swissRank: number | null }[]
  playoffWinners?: { id: string; nickname: string; swissRank: number | null }[]
  players?: { id: string; nickname: string; swissRank: number | null }[]
  rounds: Record<string, Match[]>
  totalMatches: number
}

const tierColors: Record<number, string> = {
  1: 'bg-red-100 text-red-700',
  2: 'bg-orange-100 text-orange-700',
  3: 'bg-blue-100 text-blue-700',
  4: 'bg-green-100 text-green-700',
}

const KNOCKOUT_ELIGIBLE_STATUSES = [
  'playoff_complete',
  'knockout_draw',
  'knockout_in_progress',
  'finished',
]

export default function DrawPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [drawing, setDrawing] = useState(false)
  const [publishing, setPublishing] = useState(false)

  // Knockout draw state
  const [knockoutDraw, setKnockoutDraw] = useState<KnockoutDrawInfo | null>(null)
  const [knockoutDrawing, setKnockoutDrawing] = useState(false)
  const [loadingKnockout, setLoadingKnockout] = useState(false)

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function fetchData() {
    setLoading(true)
    try {
      const [evtRes, plRes, matchRes] = await Promise.all([
        fetch(`/api/events/${eventId}`),
        fetch(`/api/events/${eventId}/players`),
        fetch(`/api/events/${eventId}/matches?phase=swiss`),
      ])

      if (evtRes.ok) {
        const evtData = await evtRes.json()
        setEvent(evtData)
        // Fetch knockout draw info if in an eligible phase
        if (KNOCKOUT_ELIGIBLE_STATUSES.includes(evtData.status)) {
          fetchKnockoutDraw()
        }
      }
      if (plRes.ok) {
        const plData = await plRes.json()
        if (Array.isArray(plData)) setPlayers(plData)
      }
      if (matchRes.ok) {
        const mData = await matchRes.json()
        if (Array.isArray(mData)) setMatches(mData)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  async function fetchKnockoutDraw() {
    setLoadingKnockout(true)
    try {
      const res = await fetch(`/api/events/${eventId}/knockout-draw`)
      if (res.ok) {
        setKnockoutDraw(await res.json())
      }
    } catch {
      // ignore
    } finally {
      setLoadingKnockout(false)
    }
  }

  function getPlayer(id: string): Player | undefined {
    return players.find((p) => p.id === id)
  }

  async function handleDraw() {
    if (!confirm('确定要开始抽签吗？这将为所有瑞士轮轮次生成对阵表。')) return

    setDrawing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/draw`, {
        method: 'POST',
      })

      if (res.ok) {
        await fetchData()
      } else {
        const data = await res.json()
        alert(data.error || '抽签失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setDrawing(false)
    }
  }

  async function handleRedraw() {
    if (
      !confirm(
        '确定要重新抽签吗？这将清除当前所有对阵和已录入的比分，此操作不可撤销！'
      )
    )
      return

    setDrawing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/draw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redraw: true }),
      })

      if (res.ok) {
        await fetchData()
      } else {
        const data = await res.json()
        alert(data.error || '重新抽签失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setDrawing(false)
    }
  }

  async function handlePublish() {
    if (!confirm('确定要确认并发布抽签结果吗？')) return

    setPublishing(true)
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'draw_complete',
          currentPhase: 'draw_complete',
        }),
      })

      if (res.ok) {
        await fetchData()
      } else {
        const data = await res.json()
        alert(data.error || '发布失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setPublishing(false)
    }
  }

  async function handleKnockoutDraw() {
    if (!confirm('确定要进行淘汰赛抽签吗？这将随机分配对阵。')) return

    setKnockoutDrawing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/knockout-draw`, {
        method: 'POST',
      })

      if (res.ok) {
        await fetchKnockoutDraw()
        // Refresh event status
        const evtRes = await fetch(`/api/events/${eventId}`)
        if (evtRes.ok) setEvent(await evtRes.json())
      } else {
        const data = await res.json()
        alert(data.error || '淘汰赛抽签失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setKnockoutDrawing(false)
    }
  }

  async function handleKnockoutRedraw() {
    if (
      !confirm(
        '确定要重新进行淘汰赛抽签吗？这将清除当前淘汰赛对阵，此操作不可撤销！'
      )
    )
      return

    setKnockoutDrawing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/knockout-draw`, {
        method: 'POST',
      })

      if (res.ok) {
        await fetchKnockoutDraw()
        const evtRes = await fetch(`/api/events/${eventId}`)
        if (evtRes.ok) setEvent(await evtRes.json())
      } else {
        const data = await res.json()
        alert(data.error || '重新抽签失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setKnockoutDrawing(false)
    }
  }

  // Group swiss matches by round
  const rounds: Record<number, Match[]> = {}
  matches.forEach((m) => {
    if (!rounds[m.round]) rounds[m.round] = []
    rounds[m.round].push(m)
  })
  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b)

  const hasMatches = matches.length > 0
  const showKnockoutSection = event && KNOCKOUT_ELIGIBLE_STATUSES.includes(event.status)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="text-gray-400 text-lg">加载中...</span>
      </div>
    )
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">
          赛事管理
        </Link>
        <span>/</span>
        <Link href={`/admin/events/${eventId}`} className="hover:text-blue-600">
          {event?.name || '...'}
        </Link>
        <span>/</span>
        <span className="text-gray-800">抽签管理</span>
      </div>

      {/* ─── Swiss Draw Section ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">瑞士轮抽签</h2>
        <div className="flex items-center gap-3">
          {hasMatches ? (
            <>
              <button
                onClick={handleRedraw}
                disabled={drawing}
                className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
              >
                {drawing ? '抽签中...' : '重新抽签'}
              </button>
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {publishing ? '发布中...' : '确认发布'}
              </button>
            </>
          ) : (
            <button
              onClick={handleDraw}
              disabled={drawing || players.length < 2}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {drawing ? '抽签中...' : '开始抽签'}
            </button>
          )}
        </div>
      </div>

      {/* Player summary */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="flex items-center gap-6 text-sm">
          <span className="text-gray-500">
            选手总数:{' '}
            <span className="font-semibold text-gray-800">{players.length}</span>
          </span>
          {[1, 2, 3, 4].map((t) => {
            const count = players.filter((p) => p.tier === t).length
            return (
              <span key={t} className="text-gray-500">
                第{t}档:{' '}
                <span className="font-semibold text-gray-800">{count}</span>
              </span>
            )
          })}
          {event && (
            <span className="text-gray-500">
              轮次:{' '}
              <span className="font-semibold text-gray-800">
                {event.swissRounds}
              </span>
            </span>
          )}
        </div>
      </div>

      {!hasMatches ? (
        <div className="bg-white rounded-lg shadow p-12 text-center mb-8">
          <div className="text-4xl mb-4">🎲</div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            尚未进行抽签
          </h3>
          <p className="text-sm text-gray-500 mb-4">
            确认选手名单后，点击"开始抽签"生成所有瑞士轮对阵
          </p>
          {players.length < 2 && (
            <p className="text-sm text-yellow-600">
              需要至少 2 名选手才能开始抽签
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-6 mb-8">
          {roundNumbers.map((round) => (
            <div key={round} className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800">
                  第 {round} 轮
                </h3>
              </div>
              <div className="divide-y divide-gray-100">
                {rounds[round].map((match, idx) => {
                  const pA = getPlayer(match.playerAId)
                  const pB = getPlayer(match.playerBId)
                  const tierA = pA ? tierColors[pA.tier] || 'bg-gray-100 text-gray-700' : ''
                  const tierB = pB ? tierColors[pB.tier] || 'bg-gray-100 text-gray-700' : ''

                  return (
                    <div
                      key={match.id}
                      className="px-6 py-3 flex items-center gap-4"
                    >
                      <span className="text-xs text-gray-400 w-8">
                        #{idx + 1}
                      </span>
                      <div className="flex-1 flex items-center justify-center gap-3">
                        <div className="flex items-center gap-2 justify-end flex-1">
                          <span className="font-medium text-gray-900">
                            {pA?.nickname || '未知'}
                          </span>
                          {pA && (
                            <span
                              className={`text-xs px-1.5 py-0.5 rounded ${tierA}`}
                            >
                              {pA.tier}档
                            </span>
                          )}
                        </div>
                        <span className="text-gray-400 font-bold px-3">VS</span>
                        <div className="flex items-center gap-2 flex-1">
                          {pB && (
                            <span
                              className={`text-xs px-1.5 py-0.5 rounded ${tierB}`}
                            >
                              {pB.tier}档
                            </span>
                          )}
                          <span className="font-medium text-gray-900">
                            {pB?.nickname || '未知'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Knockout Draw Section ──────────────────────────────────────── */}
      {showKnockoutSection && (
        <div className="mt-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">淘汰赛抽签</h2>
            <div className="flex items-center gap-3">
              {knockoutDraw && knockoutDraw.totalMatches > 0 ? (
                <button
                  onClick={handleKnockoutRedraw}
                  disabled={knockoutDrawing || event?.status === 'knockout_in_progress' || event?.status === 'finished'}
                  className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  {knockoutDrawing ? '抽签中...' : '重新抽签'}
                </button>
              ) : (
                <button
                  onClick={handleKnockoutDraw}
                  disabled={knockoutDrawing}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {knockoutDrawing ? '抽签中...' : '淘汰赛抽签'}
                </button>
              )}
            </div>
          </div>

          {loadingKnockout ? (
            <div className="bg-white rounded-lg shadow p-12 text-center text-gray-400">
              加载中...
            </div>
          ) : !knockoutDraw || knockoutDraw.totalMatches === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <div className="text-4xl mb-4">🏆</div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                尚未进行淘汰赛抽签
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                点击"淘汰赛抽签"随机生成淘汰赛对阵
              </p>
              {knockoutDraw && (
                <p className="text-sm text-gray-400">
                  直接晋级: {knockoutDraw.directQualifiers?.length ?? 0} 人 ·
                  附加赛晋级: {knockoutDraw.playoffWinners?.length ?? 0} 人
                    {knockoutDraw.players && !knockoutDraw.directQualifiers && (
                      <> · 总选手: {knockoutDraw.players.length} 人</>
                    )}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Qualifier summary */}
              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center gap-6 text-sm">
                  <span className="text-gray-500">
                    直接晋级:{' '}
                    <span className="font-semibold text-gray-800">
                      {knockoutDraw.directQualifiers?.length ?? 0} 人
                    </span>
                  </span>
                  <span className="text-gray-500">
                    附加赛晋级:{' '}
                    <span className="font-semibold text-gray-800">
                      {knockoutDraw.playoffWinners?.length ?? 0} 人
                    </span>
                  </span>
                  <span className="text-gray-500">
                    总参赛:{' '}
                    <span className="font-semibold text-gray-800">
                      {((knockoutDraw.directQualifiers?.length ?? 0) + (knockoutDraw.playoffWinners?.length ?? 0)) || (knockoutDraw.players?.length ?? 0)} 人
                    </span>
                  </span>
                </div>
              </div>

              {/* Knockout round 1 pairings */}
              {Object.entries(knockoutDraw.rounds)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([roundNum, roundMatches]) => (
                  <div key={roundNum} className="bg-white rounded-lg shadow">
                    <div className="px-6 py-4 border-b border-gray-200">
                      <h3 className="text-lg font-semibold text-gray-800">
                        淘汰赛 第 {roundNum} 轮
                      </h3>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {roundMatches.map((match: Match, idx: number) => {
                        const pA = match.playerA
                        const pB = match.playerB
                        return (
                          <div
                            key={match.id}
                            className="px-6 py-3 flex items-center gap-4"
                          >
                            <span className="text-xs text-gray-400 w-8">
                              #{idx + 1}
                            </span>
                            <div className="flex-1 flex items-center justify-center gap-3">
                              <div className="flex items-center gap-2 justify-end flex-1">
                                <span className="font-medium text-gray-900">
                                  {pA?.nickname || '未知'}
                                </span>
                                {pA?.swissRank && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                    #{pA.swissRank}
                                  </span>
                                )}
                              </div>
                              <span className="text-gray-400 font-bold px-3">VS</span>
                              <div className="flex items-center gap-2 flex-1">
                                {pB?.swissRank && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                    #{pB.swissRank}
                                  </span>
                                )}
                                <span className="font-medium text-gray-900">
                                  {pB?.nickname || '未知'}
                                </span>
                              </div>
                            </div>
                            {match.status === 'completed' && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                                已完成
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
