'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'

interface Player {
  id: string
  nickname: string
  gameId: string
  tier: number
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
  swissRounds: number
  config?: {
    allowSameTierMatch: boolean
  } | null
}

const tierColors: Record<number, string> = {
  1: 'bg-red-100 text-red-700',
  2: 'bg-orange-100 text-orange-700',
  3: 'bg-blue-100 text-blue-700',
  4: 'bg-green-100 text-green-700',
}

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

      if (evtRes.ok) setEvent(await evtRes.json())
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

  // Group matches by round
  const rounds: Record<number, Match[]> = {}
  matches.forEach((m) => {
    if (!rounds[m.round]) rounds[m.round] = []
    rounds[m.round].push(m)
  })
  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b)

  const hasMatches = matches.length > 0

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

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">抽签管理</h2>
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
        <div className="bg-white rounded-lg shadow p-12 text-center">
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
        <div className="space-y-6">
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
    </div>
  )
}
