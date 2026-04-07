'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

type EventCategory = 'swiss' | 'playoff' | 'knockout'
type FilterTab = 'all' | EventCategory

interface EventItem {
  id: string
  name: string
  type: string
  status: string
  category?: EventCategory
  playerCount: number
  createdAt: string
  _count: { players: number }
}

const statusMap: Record<string, { label: string; color: string }> = {
  not_started: { label: '未开始', color: 'bg-gray-100 text-gray-700' },
  registration: { label: '报名中', color: 'bg-blue-100 text-blue-700' },
  importing_players: { label: '导入选手', color: 'bg-blue-100 text-blue-700' },
  draw_complete: { label: '抽签完成', color: 'bg-purple-100 text-purple-700' },
  swiss_in_progress: { label: '瑞士轮进行中', color: 'bg-yellow-100 text-yellow-700' },
  swiss_complete: { label: '瑞士轮结束', color: 'bg-orange-100 text-orange-700' },
  playoff_in_progress: { label: '附加赛进行中', color: 'bg-amber-100 text-amber-700' },
  playoff_complete: { label: '附加赛结束', color: 'bg-teal-100 text-teal-700' },
  knockout_draw: { label: '淘汰赛抽签', color: 'bg-indigo-100 text-indigo-700' },
  knockout_in_progress: { label: '淘汰赛进行中', color: 'bg-red-100 text-red-700' },
  in_progress: { label: '进行中', color: 'bg-yellow-100 text-yellow-700' },
  completed: { label: '已结束', color: 'bg-green-100 text-green-700' },
  finished: { label: '已结束', color: 'bg-green-100 text-green-700' },
}

const typeMap: Record<string, string> = {
  pc: '端游',
  mobile: '手游',
  other: '其他',
}

const categoryMap: Record<string, { label: string; color: string }> = {
  swiss: { label: '瑞士轮', color: 'bg-blue-100 text-blue-700' },
  playoff: { label: '附加赛', color: 'bg-amber-100 text-amber-700' },
  knockout: { label: '淘汰赛', color: 'bg-purple-100 text-purple-700' },
}

const filterTabs: { value: FilterTab; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'swiss', label: '瑞士轮' },
  { value: 'playoff', label: '附加赛' },
  { value: 'knockout', label: '淘汰赛' },
]

export default function EventsListPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')

  useEffect(() => {
    fetchEvents()
  }, [])

  async function fetchEvents() {
    setLoading(true)
    try {
      const res = await fetch('/api/events')
      const data = await res.json()
      if (Array.isArray(data)) setEvents(data)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(eventId: string, eventName: string) {
    if (!confirm(`确定要删除赛事「${eventName}」吗？此操作不可撤销。`)) return

    try {
      const res = await fetch(`/api/events/${eventId}`, { method: 'DELETE' })
      if (res.ok) {
        setEvents((prev) => prev.filter((e) => e.id !== eventId))
      } else {
        const data = await res.json()
        alert(data.error || '删除失败')
      }
    } catch {
      alert('网络错误')
    }
  }

  const filteredEvents =
    activeTab === 'all'
      ? events
      : events.filter((e) => (e.category || 'swiss') === activeTab)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">赛事管理</h2>
        <Link
          href="/admin/events/new"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          创建赛事
        </Link>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-1 w-fit">
        {filterTabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === tab.value
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
            {tab.value !== 'all' && (
              <span className="ml-1.5 text-xs text-gray-400">
                {events.filter((e) => (e.category || 'swiss') === tab.value).length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">加载中...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            {activeTab === 'all' ? (
              <>
                <p className="mb-4">暂无赛事</p>
                <Link
                  href="/admin/events/new"
                  className="text-blue-600 hover:underline"
                >
                  创建第一个赛事
                </Link>
              </>
            ) : (
              <p>
                暂无
                {filterTabs.find((t) => t.value === activeTab)?.label}
                赛事
              </p>
            )}
          </div>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  赛事名称
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  类别
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  类型
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  选手
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  创建时间
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredEvents.map((event) => {
                const st = statusMap[event.status] || {
                  label: event.status,
                  color: 'bg-gray-100 text-gray-700',
                }
                const cat = categoryMap[event.category || 'swiss'] || categoryMap.swiss
                return (
                  <tr key={event.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/events/${event.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {event.name}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${cat.color}`}
                      >
                        {cat.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {typeMap[event.type] || event.type}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${st.color}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {event._count?.players || 0}/{event.playerCount}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(event.createdAt).toLocaleDateString('zh-CN')}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/events/${event.id}`}
                          className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          编辑
                        </Link>
                        <button
                          onClick={() => handleDelete(event.id, event.name)}
                          className="text-sm text-red-500 hover:text-red-700"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
