'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface EventDetail {
  id: string
  name: string
  type: string
  status: string
  currentPhase: string | null
  playerCount: number
  swissRounds: number
  description: string | null
  createdAt: string
  config: {
    directQualifyCount: number
    playoffCount: number
    playoffFormat: string
    knockoutFormat: string
    allowSameTierMatch: boolean
    winPoints: number
    drawPoints: number
    lossPoints: number
  } | null
  _count: { players: number; matches: number }
}

const statusMap: Record<string, { label: string; color: string }> = {
  not_started: { label: '未开始', color: 'bg-gray-100 text-gray-700' },
  registration: { label: '报名中', color: 'bg-blue-100 text-blue-700' },
  draw_complete: { label: '抽签完成', color: 'bg-purple-100 text-purple-700' },
  swiss_in_progress: { label: '瑞士轮进行中', color: 'bg-yellow-100 text-yellow-700' },
  swiss_complete: { label: '瑞士轮结束', color: 'bg-orange-100 text-orange-700' },
  playoff_in_progress: { label: '附加赛进行中', color: 'bg-amber-100 text-amber-700' },
  playoff_complete: { label: '附加赛结束', color: 'bg-teal-100 text-teal-700' },
  knockout_in_progress: { label: '淘汰赛进行中', color: 'bg-red-100 text-red-700' },
  completed: { label: '已结束', color: 'bg-green-100 text-green-700' },
}

const typeMap: Record<string, string> = {
  pc: '端游',
  mobile: '手游',
  other: '其他',
}

// All phases in order
const allPhases = [
  { key: 'not_started', label: '创建完成' },
  { key: 'registration', label: '选手录入' },
  { key: 'draw_complete', label: '抽签完成' },
  { key: 'swiss_in_progress', label: '瑞士轮' },
  { key: 'swiss_complete', label: '瑞士轮结束' },
  { key: 'playoff_in_progress', label: '附加赛' },
  { key: 'playoff_complete', label: '附加赛结束' },
  { key: 'knockout_in_progress', label: '淘汰赛' },
  { key: 'completed', label: '已结束' },
]

function getPhaseIndex(status: string): number {
  const idx = allPhases.findIndex((p) => p.key === status)
  return idx >= 0 ? idx : 0
}

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const router = useRouter()
  const [event, setEvent] = useState<EventDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [advancing, setAdvancing] = useState(false)
  const [pendingSubmissions, setPendingSubmissions] = useState(0)

  useEffect(() => {
    fetchEvent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function fetchEvent() {
    try {
      const res = await fetch(`/api/events/${eventId}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setEvent(data)
      // Fetch pending submissions count
      try {
        const subRes = await fetch(`/api/events/${eventId}/submissions?status=pending`)
        if (subRes.ok) {
          const subs = await subRes.json()
          if (Array.isArray(subs)) setPendingSubmissions(subs.length)
        }
      } catch { /* ignore */ }
    } catch {
      setEvent(null)
    } finally {
      setLoading(false)
    }
  }

  async function advancePhase() {
    if (!event) return
    const currentIdx = getPhaseIndex(event.status)
    if (currentIdx >= allPhases.length - 1) return

    const nextPhase = allPhases[currentIdx + 1]
    if (
      !confirm(
        `确定要将赛事推进到「${nextPhase.label}」阶段吗？`
      )
    )
      return

    setAdvancing(true)
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextPhase.key,
          currentPhase: nextPhase.key,
        }),
      })
      if (res.ok) {
        await fetchEvent()
      } else {
        const data = await res.json()
        alert(data.error || '操作失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setAdvancing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="text-gray-400 text-lg">加载中...</span>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-gray-500 mb-4">赛事不存在或加载失败</p>
        <Link href="/admin/events" className="text-blue-600 hover:underline">
          返回赛事列表
        </Link>
      </div>
    )
  }

  const currentPhaseIdx = getPhaseIndex(event.status)
  const st = statusMap[event.status] || {
    label: event.status,
    color: 'bg-gray-100 text-gray-700',
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">
          赛事管理
        </Link>
        <span>/</span>
        <span className="text-gray-800">{event.name}</span>
      </div>

      {/* Event info header */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">{event.name}</h2>
              <span
                className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${st.color}`}
              >
                {st.label}
              </span>
            </div>
            <p className="text-sm text-gray-500">
              {typeMap[event.type] || event.type} · {event._count.players}/
              {event.playerCount} 选手 · {event.swissRounds} 轮瑞士轮 ·
              创建于 {new Date(event.createdAt).toLocaleDateString('zh-CN')}
            </p>
            {event.description && (
              <p className="text-sm text-gray-600 mt-2">{event.description}</p>
            )}
          </div>
          <button
            onClick={() => router.push('/admin/events')}
            className="text-sm text-gray-400 hover:text-gray-600"
          >
            返回列表
          </button>
        </div>
      </div>

      {/* Phase progress */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">赛事阶段进度</h3>
        <div className="flex items-center overflow-x-auto pb-2">
          {allPhases.map((phase, idx) => {
            const isCompleted = idx < currentPhaseIdx
            const isCurrent = idx === currentPhaseIdx
            return (
              <div key={phase.key} className="flex items-center flex-shrink-0">
                {/* Step circle */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      isCompleted
                        ? 'bg-green-500 border-green-500 text-white'
                        : isCurrent
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-gray-300 text-gray-400'
                    }`}
                  >
                    {isCompleted ? '✓' : idx + 1}
                  </div>
                  <span
                    className={`text-xs mt-1 whitespace-nowrap ${
                      isCurrent
                        ? 'text-blue-600 font-semibold'
                        : isCompleted
                        ? 'text-green-600'
                        : 'text-gray-400'
                    }`}
                  >
                    {phase.label}
                  </span>
                </div>
                {/* Connector line */}
                {idx < allPhases.length - 1 && (
                  <div
                    className={`w-8 h-0.5 mx-1 mt-[-14px] ${
                      idx < currentPhaseIdx ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Link
          href={`/admin/events/${eventId}/players`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
        >
          <div className="text-2xl mb-2">👥</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            选手管理
          </h4>
          <p className="text-sm text-gray-500 mt-1">
            {event._count.players}/{event.playerCount} 已录入
          </p>
        </Link>

        <Link
          href={`/admin/events/${eventId}/draw`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
        >
          <div className="text-2xl mb-2">🎲</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            抽签管理
          </h4>
          <p className="text-sm text-gray-500 mt-1">
            {event._count.matches > 0 ? '已完成抽签' : '尚未抽签'}
          </p>
        </Link>

        <Link
          href={`/admin/events/${eventId}/scores`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
        >
          <div className="text-2xl mb-2">📝</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            比分录入
          </h4>
          <p className="text-sm text-gray-500 mt-1">查看和录入比赛比分</p>
        </Link>

        <Link
          href={`/admin/events/${eventId}/review`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group relative"
        >
          <div className="text-2xl mb-2">🤖</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            报分审核
          </h4>
          <p className="text-sm text-gray-500 mt-1">机器人/选手自助报分</p>
          {pendingSubmissions > 0 && (
            <span className="absolute top-3 right-3 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center">
              {pendingSubmissions}
            </span>
          )}
        </Link>

        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-2xl mb-2">⚡</div>
          <h4 className="font-semibold text-gray-800 mb-2">阶段推进</h4>
          {currentPhaseIdx < allPhases.length - 1 ? (
            <button
              onClick={advancePhase}
              disabled={advancing}
              className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {advancing
                ? '推进中...'
                : `推进到: ${allPhases[currentPhaseIdx + 1].label}`}
            </button>
          ) : (
            <span className="text-sm text-green-600 font-medium">
              赛事已结束
            </span>
          )}
        </div>
      </div>

      {/* Event config details */}
      {event.config && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">赛事配置</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-500">积分规则</span>
              <p className="font-medium text-gray-800 mt-0.5">
                胜{event.config.winPoints} / 平{event.config.drawPoints} / 负
                {event.config.lossPoints}
              </p>
            </div>
            <div>
              <span className="text-gray-500">直接晋级</span>
              <p className="font-medium text-gray-800 mt-0.5">
                {event.config.directQualifyCount} 人
              </p>
            </div>
            <div>
              <span className="text-gray-500">附加赛名额</span>
              <p className="font-medium text-gray-800 mt-0.5">
                {event.config.playoffCount} 人
              </p>
            </div>
            <div>
              <span className="text-gray-500">附加赛赛制</span>
              <p className="font-medium text-gray-800 mt-0.5">
                {event.config.playoffFormat === 'two_leg' ? '两回合制' : '单场制'}
              </p>
            </div>
            <div>
              <span className="text-gray-500">淘汰赛赛制</span>
              <p className="font-medium text-gray-800 mt-0.5">
                {event.config.knockoutFormat === 'two_leg' ? '两回合制' : '单场制'}
              </p>
            </div>
            <div>
              <span className="text-gray-500">允许同档交手</span>
              <p className="font-medium text-gray-800 mt-0.5">
                {event.config.allowSameTierMatch ? '是' : '否'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
