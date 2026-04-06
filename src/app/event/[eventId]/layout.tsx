"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

interface EventInfo {
  id: string;
  name: string;
  type: string;
  status: string;
}

const tabs = [
  { label: "赛事介绍", path: "" },
  { label: "选手一览", path: "/players" },
  { label: "抽签结果", path: "/draw" },
  { label: "瑞士轮赛程", path: "/league" },
  { label: "积分榜", path: "/standings" },
  { label: "附加赛", path: "/playoff" },
  { label: "淘汰赛", path: "/bracket" },
  { label: "最终排名", path: "/results" },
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

  useEffect(() => {
    if (!eventId) return;
    fetch(`/api/events/${eventId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setEvent(data);
      })
      .catch(() => {});
  }, [eventId]);

  function isActive(tabPath: string) {
    const base = `/event/${eventId}`;
    if (tabPath === "") {
      return pathname === base || pathname === base + "/";
    }
    return pathname.startsWith(base + tabPath);
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="border-b border-card-border bg-card-bg/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="text-gray-400 hover:text-white transition-colors text-sm flex items-center gap-1"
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
              <div className="h-5 w-px bg-card-border" />
              <h1 className="text-lg font-semibold text-white truncate max-w-xs sm:max-w-md">
                {event?.name || "加载中..."}
              </h1>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex gap-1 overflow-x-auto scrollbar-none pb-px">
            {tabs.map((tab) => (
              <Link
                key={tab.path}
                href={`/event/${eventId}${tab.path}`}
                className={`whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  isActive(tab.path)
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-600"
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
      <footer className="border-t border-card-border mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-xs text-gray-500">
            足球电竞赛事管理系统 &copy; {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}
