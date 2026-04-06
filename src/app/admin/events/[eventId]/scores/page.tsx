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
  winnerId: string | null
  status: string
}

interface EventInfo {
  id: string
  name: string
  swissRounds: number
}

type PhaseType = 'swiss' | 'playoff' | 'knockout'

const phaseLabels: Record<PhaseType, string> = {
  swiss: '瑞士轮',
  playoff: '附加赛',
  knockout: '淘汰赛',
}

export default function ScoresPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [phase, setPhase] = useState<PhaseType>('swiss')
  const [round, setRound] = useState(1)

  // Local score edits: matchId -> { scoreA, scoreB }
  const [scoreEdits, setScoreEdits] = useState<
    Record<string, { scoreA: string; scoreB: string }>
  >({})

  useEffect(() => {
    fetchEventAndPlayers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  useEffect(() => {
    fetchMatches()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, phase, round])

  async function fetchEventAndPlayers() {
    try {
      const [evtRes, plRes] = await Promise.all([
        fetch(`/api/events/${eventId}`),
        fetch(`/api/events/${eventId}/players`),
      ])
      if (evtRes.ok) setEvent(await evtRes.json())
      if (plRes.ok) {
        const plData = await plRes.json()
        if (Array.isArray(plData)) setPlayers(plData)
      }
    } catch {
      // ignore
    }
  }

  async function fetchMatches() {
    setLoading(true)
    setScoreEdits({})
    try {
      const res = await fetch(
        `/api/events/${eventId}/matches?phase=${phase}&round=${round}`
      )
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setMatches(data)
          // Init score edits from existing data
          const edits: Record<string, { scoreA: string; scoreB: string }> = {}
          data.forEach((m: Match) => {
            edits[m.id] = {
              scoreA: m.scoreA !== null ? String(m.scoreA) : '',
              scoreB: m.scoreB !== null ? String(m.scoreB) : '',
            }
          })
          setScoreEdits(edits)
        }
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

  function updateScore(
    matchId: string,
    field: 'scoreA' | 'scoreB',
    value: string
  ) {
    setScoreEdits((prev) => ({
      ...prev,
      [matchId]: { ...prev[matchId], [field]: value },
    }))
  }

  async function saveMatch(matchId: string) {
    const edit = scoreEdits[matchId]
    if (!edit) return

    const scoreA = parseInt(edit.scoreA)
    const scoreB = parseInt(edit.scoreB)
    if (isNaN(scoreA) || isNaN(scoreB)) {
      alert('请输入有效的比分')
      return
    }

    try {
      const res = await fetch(`/api/events/${eventId}/matches/${matchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scoreA, scoreB }),
      })

      if (res.ok) {
        const updated = await res.json()
        setMatches((prev) =>
          prev.map((m) => (m.id === matchId ? updated : m))
        )
      } else {
        const data = await res.json()
        alert(data.error || '保存失败')
      }
    } catch {
      alert('网络错误')
    }
  }

  async function submitAllScores() {
    if (!confirm('确定要提交本轮所有比分吗？')) return

    setSaving(true)
    const pendingMatches = matches.filter((m) => m.status !== 'completed')
    let successCount = 0

    for (const match of pendingMatches) {
      const edit = scoreEdits[match.id]
      if (!edit) continue

      const scoreA = parseInt(edit.scoreA)
      const scoreB = parseInt(edit.scoreB)
      if (isNaN(scoreA) || isNaN(scoreB)) continue

      try {
        const res = await fetch(
          `/api/events/${eventId}/matches/${match.id}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scoreA, scoreB }),
          }
        )
        if (res.ok) successCount++
      } catch {
        // continue with rest
      }
    }

    await fetchMatches()
    setSaving(false)
    alert(`成功提交 ${successCount} 场比赛的比分`)
  }

  // Available rounds for the selected phase
  const maxRound =
    phase === 'swiss' ? event?.swissRounds || 8 : 8 // default max
  const roundOptions = Array.from({ length: maxRound }, (_, i) => i + 1)

  const completedCount = matches.filter((m) => m.status === 'completed').length
  const totalCount = matches.length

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
        <span className="text-gray-800">比分录入</span>
      </div>

      <h2 className="text-2xl font-bold text-gray-900 mb-6">比分录入</h2>

      {/* Phase & round selectors */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">阶段:</label>
            <div className="flex gap-1">
              {(Object.keys(phaseLabels) as PhaseType[]).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setPhase(p)
                    setRound(1)
                  }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    phase === p
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {phaseLabels[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">轮次:</label>
            <select
              value={round}
              onChange={(e) => setRound(parseInt(e.target.value))}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              {roundOptions.map((r) => (
                <option key={r} value={r}>
                  第 {r} 轮
                </option>
              ))}
            </select>
          </div>

          <div className="ml-auto text-sm text-gray-500">
            已完成: {completedCount}/{totalCount}
          </div>
        </div>
      </div>

      {/* Match list */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">加载中...</div>
        ) : matches.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <p>当前阶段/轮次暂无比赛</p>
            <p className="text-xs mt-2">请先完成抽签生成对阵表</p>
          </div>
        ) : (
          <>
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    #
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                    选手A
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-center">
                    比分
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    选手B
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-center">
                    状态
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-center">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {matches.map((match, idx) => {
                  const pA = getPlayer(match.playerAId)
                  const pB = getPlayer(match.playerBId)
                  const edit = scoreEdits[match.id] || {
                    scoreA: '',
                    scoreB: '',
                  }
                  const isCompleted = match.status === 'completed'

                  return (
                    <tr
                      key={match.id}
                      className={`${
                        isCompleted ? 'bg-green-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <td className="px-6 py-3 text-sm text-gray-400">
                        {idx + 1}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span className="font-medium text-gray-900">
                          {pA?.nickname || '未知'}
                        </span>
                        {pA && (
                          <span className="text-xs text-gray-400 ml-1">
                            ({pA.tier}档)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={edit.scoreA}
                            onChange={(e) =>
                              updateScore(match.id, 'scoreA', e.target.value)
                            }
                            disabled={isCompleted}
                            className={`w-14 text-center px-2 py-1 border rounded-lg text-sm outline-none ${
                              isCompleted
                                ? 'bg-gray-100 border-gray-200 text-gray-600'
                                : 'border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                            }`}
                          />
                          <span className="text-gray-400 font-bold">-</span>
                          <input
                            type="number"
                            min={0}
                            value={edit.scoreB}
                            onChange={(e) =>
                              updateScore(match.id, 'scoreB', e.target.value)
                            }
                            disabled={isCompleted}
                            className={`w-14 text-center px-2 py-1 border rounded-lg text-sm outline-none ${
                              isCompleted
                                ? 'bg-gray-100 border-gray-200 text-gray-600'
                                : 'border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                            }`}
                          />
                        </div>
                      </td>
                      <td className="px-6 py-3">
                        <span className="font-medium text-gray-900">
                          {pB?.nickname || '未知'}
                        </span>
                        {pB && (
                          <span className="text-xs text-gray-400 ml-1">
                            ({pB.tier}档)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                            isCompleted
                              ? 'bg-green-100 text-green-700'
                              : 'bg-yellow-100 text-yellow-700'
                          }`}
                        >
                          {isCompleted ? '已完成' : '待录入'}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-center">
                        {!isCompleted && (
                          <button
                            onClick={() => saveMatch(match.id)}
                            className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                          >
                            保存
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Bulk submit */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <span className="text-sm text-gray-500">
                已完成 {completedCount}/{totalCount} 场比赛
              </span>
              <div className="flex items-center gap-3">
                {completedCount < totalCount && (
                  <button
                    onClick={submitAllScores}
                    disabled={saving}
                    className="bg-blue-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {saving ? '提交中...' : '提交本轮所有比分'}
                  </button>
                )}
                {completedCount === totalCount && totalCount > 0 && (
                  <span className="text-sm text-green-600 font-medium">
                    本轮所有比赛已完成
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
