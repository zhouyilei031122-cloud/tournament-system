'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface EventItem {
  id: string
  name: string
  type: string
  status: string
  playerCount: number
  createdAt: string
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

function getStatusBadge(status: string) {
  const s = statusMap[status] || { label: status, color: 'bg-gray-100 text-gray-700' }
  return (
    <span className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${s.color}`}>
      {s.label}
    </span>
  )
}

export default function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/events')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setEvents(data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const totalEvents = events.length
  const activeEvents = events.filter(
    (e) => !['not_started', 'completed'].includes(e.status)
  ).length
  const totalPlayers = events.reduce((sum, e) => sum + (e._count?.players || 0), 0)

  const stats = [
    { label: '总赛事数', value: totalEvents, color: 'text-blue-600' },
    { label: '进行中的赛事', value: activeEvents, color: 'text-yellow-600' },
    { label: '总选手数', value: totalPlayers, color: 'text-green-600' },
  ]

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">仪表盘</h2>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-lg shadow p-6">
            <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
            <p className={`text-3xl font-bold ${stat.color}`}>
              {loading ? '-' : stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Events list */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">赛事列表</h3>
          <Link
            href="/admin/events/new"
            className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            创建赛事
          </Link>
        </div>

        {loading ? (
          <div className="p-12 text-center text-gray-400">加载中...</div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center text-gray-400">暂无赛事</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {events.map((event) => (
              <Link
                key={event.id}
                href={`/admin/events/${event.id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-medium text-gray-900 truncate">
                      {event.name}
                    </span>
                    {getStatusBadge(event.status)}
                  </div>
                  <p className="text-sm text-gray-500">
                    {event.type === 'pc' ? '端游' : event.type === 'mobile' ? '手游' : '其他'}
                    {' · '}
                    {event._count?.players || 0}/{event.playerCount} 人
                    {' · '}
                    创建于 {new Date(event.createdAt).toLocaleDateString('zh-CN')}
                  </p>
                </div>
                <span className="text-gray-400 ml-4">→</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
