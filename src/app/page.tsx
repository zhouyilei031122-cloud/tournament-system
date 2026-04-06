"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Event {
  id: string;
  name: string;
  type: string;
  coverImage: string | null;
  description: string | null;
  playerCount: number;
  swissRounds: number;
  status: string;
  currentPhase: string | null;
  createdAt: string;
  _count: { players: number };
}

const statusMap: Record<string, { label: string; color: string }> = {
  not_started: { label: "未开始", color: "bg-gray-500" },
  registration: { label: "报名中", color: "bg-blue-500" },
  draw_complete: { label: "已抽签", color: "bg-purple-500" },
  in_progress: { label: "进行中", color: "bg-success" },
  playoff: { label: "附加赛", color: "bg-warning" },
  knockout: { label: "淘汰赛", color: "bg-orange-500" },
  finished: { label: "已结束", color: "bg-gray-600" },
};

const typeMap: Record<string, string> = {
  pc: "端游",
  mobile: "手游",
  other: "其他",
};

const statusOrder: Record<string, number> = {
  in_progress: 0,
  playoff: 1,
  knockout: 2,
  registration: 3,
  draw_complete: 4,
  not_started: 5,
  finished: 6,
};

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="bg-card-bg border border-card-border rounded-xl p-6 animate-pulse"
        >
          <div className="h-6 bg-gray-700 rounded w-3/4 mb-4" />
          <div className="h-4 bg-gray-700 rounded w-1/2 mb-3" />
          <div className="h-4 bg-gray-700 rounded w-1/3 mb-6" />
          <div className="h-10 bg-gray-700 rounded" />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/events")
      .then((res) => {
        if (!res.ok) throw new Error("获取赛事列表失败");
        return res.json();
      })
      .then((data) => {
        const sorted = [...data].sort(
          (a: Event, b: Event) =>
            (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
        );
        setEvents(sorted);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/80 via-background to-purple-900/40" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.15),transparent_50%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32">
          <div className="text-center">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight">
              <span className="bg-gradient-to-r from-blue-400 via-blue-300 to-purple-400 bg-clip-text text-transparent">
                足球电竞赛事平台
              </span>
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-gray-400 max-w-2xl mx-auto">
              专业赛事管理 · 瑞士轮赛制 · 实时积分追踪
            </p>
            <div className="mt-10 flex justify-center gap-4">
              <a
                href="#events"
                className="inline-flex items-center px-6 py-3 rounded-lg bg-primary hover:bg-primary-hover text-white font-medium transition-colors"
              >
                浏览赛事
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Events Section */}
      <section id="events" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold">赛事列表</h2>
          <span className="text-sm text-gray-400">
            共 {events.length} 项赛事
          </span>
        </div>

        {loading && <LoadingSkeleton />}

        {error && (
          <div className="text-center py-12">
            <p className="text-danger">{error}</p>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🏟️</div>
            <p className="text-gray-400 text-lg">暂无赛事</p>
            <p className="text-gray-500 text-sm mt-2">请稍后再来查看</p>
          </div>
        )}

        {!loading && !error && events.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const st = statusMap[event.status] || {
                label: event.status,
                color: "bg-gray-500",
              };
              return (
                <div
                  key={event.id}
                  className="group bg-card-bg border border-card-border rounded-xl overflow-hidden hover:border-primary/50 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5"
                >
                  {/* Card gradient header */}
                  <div className="h-2 bg-gradient-to-r from-blue-500 to-purple-500" />
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-lg font-semibold text-white group-hover:text-primary transition-colors line-clamp-1">
                        {event.name}
                      </h3>
                      <span
                        className={`${st.color} text-white text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ml-2`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mb-4 text-sm text-gray-400">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-700/50 text-xs">
                        {typeMap[event.type] || event.type}
                      </span>
                      <span>{event._count.players}/{event.playerCount} 名选手</span>
                    </div>
                    {event.description && (
                      <p className="text-sm text-gray-500 mb-4 line-clamp-2">
                        {event.description}
                      </p>
                    )}
                    <Link
                      href={`/event/${event.id}`}
                      className="block w-full text-center py-2.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-medium text-sm transition-colors"
                    >
                      进入赛事
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-card-border mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-500">
            <p>足球电竞赛事管理系统</p>
            <p className="mt-1">&copy; {new Date().getFullYear()} All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
