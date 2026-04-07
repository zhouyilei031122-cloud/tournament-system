"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useAuth } from "@/lib/use-auth";

interface EventInfo {
  id: string;
  name: string;
  type: string;
  status: string;
  category: string;
}

const statusMap: Record<string, { label: string; className: string }> = {
  not_started: {
    label: "未开始",
    className: "bg-gray-100 text-gray-600 border border-gray-200",
  },
  registration: {
    label: "报名中",
    className: "bg-blue-50 text-primary border border-blue-200",
  },
  draw_complete: {
    label: "已抽签",
    className: "bg-purple-50 text-tier2 border border-purple-200",
  },
  in_progress: {
    label: "进行中",
    className: "bg-green-50 text-success border border-green-200",
  },
  playoff: {
    label: "附加赛",
    className: "bg-amber-50 text-warning border border-amber-200",
  },
  knockout: {
    label: "淘汰赛",
    className: "bg-orange-50 text-orange-600 border border-orange-200",
  },
  finished: {
    label: "已结束",
    className: "bg-gray-100 text-gray-500 border border-gray-200",
  },
};

const swissTabs = [
  { label: "赛事介绍", path: "" },
  { label: "选手一览", path: "/players" },
  { label: "抽签结果", path: "/draw" },
  { label: "瑞士轮赛程", path: "/league" },
  { label: "积分榜", path: "/standings" },
  { label: "附加赛", path: "/playoff" },
  { label: "淘汰赛", path: "/bracket" },
  { label: "最终排名", path: "/results" },
];

const playoffKnockoutTabs = [
  { label: "对阵赛程", path: "" },
  { label: "选手一览", path: "/players" },
];

export default function EventLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const eventId = params.eventId as string;
  const [event, setEvent] = useState<EventInfo | null>(null);
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    if (!eventId || authLoading) return;
    fetch(`/api/events/${eventId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setEvent(data);
      })
      .catch(() => {});
  }, [eventId, authLoading]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted text-sm">加载中...</div>
      </div>
    );
  }

  function isActive(tabPath: string) {
    const base = `/event/${eventId}`;
    if (tabPath === "") {
      return pathname === base || pathname === base + "/";
    }
    return pathname.startsWith(base + tabPath);
  }

  const st = event
    ? statusMap[event.status] || {
        label: event.status,
        className: "bg-gray-100 text-gray-600 border border-gray-200",
      }
    : null;

  const category = event?.category || "swiss";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-card-bg border-b border-card-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            {/* Left: back + event name */}
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/"
                className="text-muted hover:text-primary transition-colors text-sm flex items-center gap-1 shrink-0"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                返回首页
              </Link>
              <div className="h-4 w-px bg-card-border shrink-0" />
              <h1 className="text-base font-semibold text-foreground truncate">
                {event?.name || (
                  <span className="text-muted">加载中...</span>
                )}
              </h1>
            </div>

            {/* Right: status badge */}
            {st && (
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${st.className}`}
              >
                {st.label}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex gap-0 overflow-x-auto scrollbar-none">
            {(category === "playoff" || category === "knockout"
              ? playoffKnockoutTabs
              : swissTabs
            ).map((tab) => (
              <Link
                key={tab.path}
                href={`/event/${eventId}${tab.path}`}
                className={`whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  isActive(tab.path)
                    ? "border-primary text-primary"
                    : "border-transparent text-muted hover:text-foreground hover:border-gray-300"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-card-border mt-auto bg-card-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-xs text-muted">
            足球电竞赛事管理系统 &copy; {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}
