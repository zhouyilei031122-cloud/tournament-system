"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/use-auth";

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

const statusMap: Record<string, { label: string; color: string; bg: string; border: string }> = {
  not_started: { label: "未开始", color: "text-slate-500", bg: "bg-slate-50", border: "border-l-slate-400" },
  registration: { label: "报名中", color: "text-blue-600", bg: "bg-blue-50", border: "border-l-blue-500" },
  draw_complete: { label: "已抽签", color: "text-purple-600", bg: "bg-purple-50", border: "border-l-purple-500" },
  in_progress: { label: "进行中", color: "text-green-600", bg: "bg-green-50", border: "border-l-green-500" },
  playoff: { label: "附加赛", color: "text-amber-600", bg: "bg-amber-50", border: "border-l-amber-500" },
  knockout: { label: "淘汰赛", color: "text-orange-600", bg: "bg-orange-50", border: "border-l-orange-500" },
  finished: { label: "已结束", color: "text-slate-500", bg: "bg-slate-50", border: "border-l-slate-300" },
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

/* ── Decorative SVG Components ─────────────────────────────────── */

function HexagonPattern() {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.035]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="hex"
          width="56"
          height="100"
          patternUnits="userSpaceOnUse"
          patternTransform="scale(1.2)"
        >
          <path
            d="M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100"
            fill="none"
            stroke="#2563EB"
            strokeWidth="1"
          />
          <path
            d="M28 0L28 34L0 50L0 84L28 100L56 84L56 50L28 34"
            fill="none"
            stroke="#2563EB"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hex)" />
    </svg>
  );
}

function FloatingPentagon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <polygon
        points="50,2 97,35 79,91 21,91 3,35"
        stroke="#2563EB"
        strokeWidth="1.5"
        opacity="0.12"
      />
      <polygon
        points="50,18 82,42 70,80 30,80 18,42"
        stroke="#2563EB"
        strokeWidth="1"
        opacity="0.08"
      />
    </svg>
  );
}

function FieldLines() {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.025]"
      viewBox="0 0 1200 500"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Center circle */}
      <circle cx="600" cy="250" r="120" stroke="#2563EB" strokeWidth="2" fill="none" />
      <circle cx="600" cy="250" r="4" fill="#2563EB" />
      {/* Center line */}
      <line x1="600" y1="0" x2="600" y2="500" stroke="#2563EB" strokeWidth="2" />
      {/* Outer field */}
      <rect x="50" y="20" width="1100" height="460" stroke="#2563EB" strokeWidth="2" fill="none" rx="2" />
      {/* Left penalty area */}
      <rect x="50" y="130" width="180" height="240" stroke="#2563EB" strokeWidth="2" fill="none" />
      <rect x="50" y="180" width="70" height="140" stroke="#2563EB" strokeWidth="1.5" fill="none" />
      <circle cx="180" cy="250" r="3" fill="#2563EB" />
      {/* Right penalty area */}
      <rect x="970" y="130" width="180" height="240" stroke="#2563EB" strokeWidth="2" fill="none" />
      <rect x="1080" y="180" width="70" height="140" stroke="#2563EB" strokeWidth="1.5" fill="none" />
      <circle cx="1020" cy="250" r="3" fill="#2563EB" />
      {/* Corner arcs */}
      <path d="M50,35 Q65,20 80,20" stroke="#2563EB" strokeWidth="1.5" fill="none" />
      <path d="M1120,20 Q1135,20 1150,35" stroke="#2563EB" strokeWidth="1.5" fill="none" />
      <path d="M50,465 Q65,480 80,480" stroke="#2563EB" strokeWidth="1.5" fill="none" />
      <path d="M1120,480 Q1135,480 1150,465" stroke="#2563EB" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

/* ── Stat Card ─────────────────────────────────────────────────── */

function StatCard({
  value,
  label,
  icon,
  borderColor,
}: {
  value: number | string;
  label: string;
  icon: React.ReactNode;
  borderColor: string;
}) {
  return (
    <div
      className={`relative bg-white rounded-xl border border-slate-200/80 px-5 py-5 shadow-lg shadow-slate-200/50 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-200/60`}
    >
      <div className={`absolute top-0 left-0 right-0 h-[3px] ${borderColor}`} />
      <div className="flex items-center gap-4">
        <div className="shrink-0 w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center">
          {icon}
        </div>
        <div>
          <div className="text-2xl font-extrabold text-foreground tracking-tight leading-none">
            {value}
          </div>
          <div className="text-xs text-muted mt-1 font-medium">{label}</div>
        </div>
      </div>
    </div>
  );
}

/* ── Loading Skeleton ──────────────────────────────────────────── */

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="bg-white rounded-xl border border-slate-200/80 p-6 animate-pulse"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="h-5 bg-slate-100 rounded-md w-3/5" />
            <div className="h-5 bg-slate-100 rounded-full w-14 ml-auto" />
          </div>
          <div className="flex gap-2 mb-5">
            <div className="h-5 bg-slate-100 rounded w-12" />
            <div className="h-5 bg-slate-100 rounded w-20" />
          </div>
          <div className="h-2 bg-slate-100 rounded-full w-full mb-4" />
          <div className="h-4 bg-slate-100 rounded w-20 mt-2" />
        </div>
      ))}
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────── */

export default function HomePage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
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
  }, [authLoading]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted text-sm">加载中...</div>
      </div>
    );
  }

  const liveEvents = events.filter(
    (e) => e.status === "in_progress" || e.status === "playoff" || e.status === "knockout"
  );
  const totalPlayers = events.reduce((sum, e) => sum + e._count.players, 0);
  const finishedCount = events.filter((e) => e.status === "finished").length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Navigation ──────────────────────────────────────────── */}
      <nav className="bg-white/80 backdrop-blur-lg border-b border-slate-200/60 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              {/* Logo */}
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-blue-500/20">
                <svg
                  viewBox="0 0 24 24"
                  className="w-[18px] h-[18px] text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polygon points="12,2 14,8 12,6 10,8" fill="currentColor" stroke="none" />
                  <polygon points="22,12 16,14 18,12 16,10" fill="currentColor" stroke="none" />
                  <polygon points="12,22 10,16 12,18 14,16" fill="currentColor" stroke="none" />
                  <polygon points="2,12 8,10 6,12 8,14" fill="currentColor" stroke="none" />
                  <circle cx="12" cy="12" r="3.5" />
                </svg>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-extrabold text-foreground tracking-tight">
                  eFootball
                </span>
                <span className="text-[11px] font-semibold text-muted tracking-widest uppercase hidden sm:inline">
                  赛事中心
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="#events"
                className="text-sm font-medium text-muted hover:text-foreground px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors"
              >
                赛事列表
              </a>
              {liveEvents.length > 0 && (
                <span className="relative flex items-center gap-1.5 text-sm font-medium text-green-600 px-3 py-2 rounded-lg bg-green-50/60">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                  </span>
                  直播中
                </span>
              )}
              {user && (
                <div className="flex items-center gap-2 ml-2 pl-2 border-l border-slate-200">
                  <span className="text-sm text-muted hidden sm:inline">
                    {user.nickname || user.username}
                  </span>
                  <button
                    onClick={logout}
                    className="text-xs text-muted hover:text-danger px-2 py-1 rounded hover:bg-red-50 transition-colors"
                  >
                    退出
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* ── Hero Section ────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-white to-primary-light/50">
        {/* Background layers */}
        <HexagonPattern />
        <FieldLines />

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/90 via-transparent to-primary-light/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary-light/30 via-transparent to-white/60" />

        {/* Floating decorative pentagons */}
        <FloatingPentagon className="absolute top-12 right-[12%] w-32 h-32 animate-[spin_40s_linear_infinite]" />
        <FloatingPentagon className="absolute bottom-16 left-[8%] w-24 h-24 animate-[spin_55s_linear_infinite_reverse]" />
        <FloatingPentagon className="absolute top-1/3 left-[20%] w-16 h-16 animate-[spin_35s_linear_infinite]" />
        <FloatingPentagon className="absolute bottom-1/4 right-[25%] w-20 h-20 animate-[spin_45s_linear_infinite_reverse]" />

        {/* Decorative diagonal stripes */}
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, #2563EB 0px, #2563EB 1px, transparent 1px, transparent 16px)",
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28 pb-32 sm:pb-40">
          <div className="text-center">
            {/* Season badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 backdrop-blur border border-slate-200/60 shadow-sm mb-8">
              <div className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span className="text-xs font-semibold text-muted tracking-wide uppercase">
                Championship Series 2026
              </span>
            </div>

            {/* Main heading */}
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.05]">
              <span className="bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text">
                eFootball
              </span>
              <br />
              <span className="bg-gradient-to-r from-primary to-blue-400 bg-clip-text text-transparent">
                赛事中心
              </span>
            </h1>

            {/* Subtle decorative line */}
            <div className="flex items-center justify-center gap-3 mt-8">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-slate-300" />
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-secondary" fill="currentColor">
                <polygon points="12,2 15,9 22,9 16,14 18,21 12,17 6,21 8,14 2,9 9,9" />
              </svg>
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-slate-300" />
            </div>

            {/* Quick action pills */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-10">
              <a
                href="#events"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white font-semibold text-sm transition-all duration-200 shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 14h18M3 18h18M3 6h18" />
                </svg>
                查看积分榜
              </a>
              <a
                href="#events"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 text-foreground font-semibold text-sm border border-slate-200 transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                赛程安排
              </a>
              <a
                href="#events"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 text-foreground font-semibold text-sm border border-slate-200 transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                淘汰赛对阵
              </a>
            </div>
          </div>
        </div>

        {/* Bottom fade into stats */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
      </section>

      {/* ── Stats Section (overlapping hero) ────────────────────── */}
      {!loading && !error && events.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-14 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              value={events.length}
              label="总赛事"
              borderColor="bg-primary"
              icon={
                <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              }
            />
            <StatCard
              value={liveEvents.length}
              label="进行中"
              borderColor="bg-green-500"
              icon={
                <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
            <StatCard
              value={totalPlayers}
              label="总选手"
              borderColor="bg-purple-500"
              icon={
                <svg className="w-5 h-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            />
            <StatCard
              value={finishedCount}
              label="已完赛"
              borderColor="bg-amber-500"
              icon={
                <svg className="w-5 h-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
          </div>
        </section>
      )}

      {/* ── Featured / Live Section ─────────────────────────────── */}
      {!loading && liveEvents.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
          {liveEvents.map((event) => {
            const st = statusMap[event.status] || {
              label: event.status,
              color: "text-green-600",
              bg: "bg-green-50",
              border: "border-l-green-500",
            };
            return (
              <Link
                key={event.id}
                href={`/event/${event.id}`}
                className="group block mb-4 last:mb-0"
              >
                <div className="relative overflow-hidden rounded-2xl border border-green-200/60 bg-gradient-to-r from-green-50/80 via-emerald-50/40 to-white shadow-sm hover:shadow-lg transition-all duration-300">
                  {/* Subtle pattern overlay */}
                  <div
                    className="absolute inset-0 opacity-[0.02]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, #16A34A 0px, #16A34A 1px, transparent 1px, transparent 12px)",
                    }}
                  />

                  <div className="relative px-6 sm:px-8 py-6 sm:py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        {/* LIVE badge */}
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-green-600 text-white text-[11px] font-bold tracking-wider uppercase shadow-sm">
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
                          </span>
                          LIVE
                        </span>
                        <span className={`${st.color} ${st.bg} text-[11px] px-2 py-0.5 rounded font-semibold`}>
                          {st.label}
                        </span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-foreground group-hover:text-green-700 transition-colors truncate">
                        {event.name}
                      </h3>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted">
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          {event._count.players} 名选手
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          {event.currentPhase || `${event.swissRounds} 轮瑞士轮`}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 text-sm font-semibold text-green-700 group-hover:text-green-800 transition-colors">
                      查看实时积分
                      <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                      </svg>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      {/* ── Events Grid ─────────────────────────────────────────── */}
      <section id="events" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16">
        {/* Section header */}
        <div className="flex items-center gap-4 mb-8">
          <h2 className="text-xl font-bold text-foreground whitespace-nowrap">全部赛事</h2>
          <div className="flex-1 h-px bg-gradient-to-r from-slate-200 to-transparent" />
          {!loading && !error && (
            <span className="text-xs font-medium text-muted bg-slate-100 px-3 py-1 rounded-full whitespace-nowrap">
              共 {events.length} 项
            </span>
          )}
        </div>

        {loading && <LoadingSkeleton />}

        {error && (
          <div className="text-center py-20">
            <div className="inline-flex items-center gap-2.5 text-red-600 bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 text-sm font-medium">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className="text-center py-28">
            <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-slate-100 flex items-center justify-center">
              <svg className="w-10 h-10 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-muted text-sm font-medium">暂无赛事</p>
            <p className="text-slate-400 text-xs mt-1">赛事将在创建后显示在这里</p>
          </div>
        )}

        {!loading && !error && events.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const st = statusMap[event.status] || {
                label: event.status,
                color: "text-slate-500",
                bg: "bg-slate-50",
                border: "border-l-slate-300",
              };
              const progress =
                event.playerCount > 0
                  ? Math.round((event._count.players / event.playerCount) * 100)
                  : 0;
              const createdDate = new Date(event.createdAt).toLocaleDateString("zh-CN", {
                year: "numeric",
                month: "short",
                day: "numeric",
              });

              return (
                <Link
                  key={event.id}
                  href={`/event/${event.id}`}
                  className={`group relative bg-white rounded-xl border border-slate-200/80 border-l-[3px] ${st.border} overflow-hidden hover:shadow-xl hover:shadow-slate-200/60 hover:-translate-y-1 transition-all duration-300`}
                >
                  <div className="p-6">
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h3 className="text-[15px] font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1 leading-snug">
                        {event.name}
                      </h3>
                      <span
                        className={`${st.color} ${st.bg} text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 whitespace-nowrap border ${st.bg.replace("bg-", "border-").replace("50", "200")}`}
                      >
                        {st.label}
                      </span>
                    </div>

                    {/* Meta tags */}
                    <div className="flex items-center gap-2 mb-5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600">
                        {typeMap[event.type] || event.type}
                      </span>
                      <span className="text-xs text-muted flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {event.swissRounds} 轮瑞士轮
                      </span>
                    </div>

                    {/* Player progress */}
                    <div className="mb-5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-muted font-medium">选手人数</span>
                        <span className="text-xs font-bold text-foreground">
                          {event._count.players}
                          <span className="text-muted font-normal"> / {event.playerCount}</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-primary to-blue-400 rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Footer row */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {createdDate}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:text-primary-hover transition-colors">
                        进入赛事
                        <svg
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-slate-200/60 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <circle cx="12" cy="12" r="3.5" />
                </svg>
              </div>
              <div>
                <span className="text-sm font-bold text-foreground">eFootball 赛事中心</span>
                <span className="mx-2 text-slate-300">|</span>
                <span className="text-xs text-muted font-medium">Championship Series</span>
              </div>
            </div>
            <span className="text-xs text-slate-400">
              &copy; {new Date().getFullYear()} eFootball 赛事中心. All rights reserved.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
