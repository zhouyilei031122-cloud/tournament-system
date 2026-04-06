"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface EventDetail {
  id: string;
  name: string;
  type: string;
  coverImage: string | null;
  description: string | null;
  playerCount: number;
  swissRounds: number;
  status: string;
  currentPhase: string | null;
  config: {
    directQualifyCount: number;
    playoffCount: number;
    winPoints: number;
    drawPoints: number;
    lossPoints: number;
  } | null;
  _count: { players: number; matches: number };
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

const phaseMap: Record<string, string> = {
  swiss_round_1: "瑞士轮 第1轮",
  swiss_round_2: "瑞士轮 第2轮",
  swiss_round_3: "瑞士轮 第3轮",
  swiss_round_4: "瑞士轮 第4轮",
  swiss_round_5: "瑞士轮 第5轮",
  swiss_round_6: "瑞士轮 第6轮",
  swiss_round_7: "瑞士轮 第7轮",
  swiss_round_8: "瑞士轮 第8轮",
  playoff: "附加赛阶段",
  knockout: "淘汰赛阶段",
  finished: "赛事已结束",
};

const quickLinks = [
  { label: "选手一览", path: "players", icon: "👥" },
  { label: "积分榜", path: "standings", icon: "📊" },
  { label: "瑞士轮赛程", path: "league", icon: "📅" },
  { label: "抽签结果", path: "draw", icon: "🎲" },
  { label: "淘汰赛", path: "bracket", icon: "🏆" },
  { label: "最终排名", path: "results", icon: "🥇" },
];

export default function EventIntroPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/events/${eventId}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setEvent)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-48 bg-card-bg rounded-xl" />
        <div className="h-8 bg-card-bg rounded w-1/3" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-card-bg rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-400 text-lg">赛事不存在或加载失败</p>
      </div>
    );
  }

  const st = statusMap[event.status] || {
    label: event.status,
    color: "bg-gray-500",
  };

  return (
    <div className="space-y-8">
      {/* Cover / Hero */}
      <div className="relative rounded-2xl overflow-hidden">
        {event.coverImage ? (
          <img
            src={event.coverImage}
            alt={event.name}
            className="w-full h-48 sm:h-64 object-cover"
          />
        ) : (
          <div className="w-full h-48 sm:h-64 bg-gradient-to-br from-blue-600/30 via-purple-600/20 to-card-bg flex items-center justify-center">
            <span className="text-6xl opacity-30">⚽</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/30 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-2">
            <span
              className={`${st.color} text-white text-xs px-2.5 py-1 rounded-full font-medium`}
            >
              {st.label}
            </span>
            <span className="text-xs text-gray-300 px-2 py-0.5 rounded bg-gray-700/60">
              {typeMap[event.type] || event.type}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {event.name}
          </h1>
        </div>
      </div>

      {/* Description */}
      {event.description && (
        <div className="bg-card-bg border border-card-border rounded-xl p-6">
          <h2 className="text-sm font-medium text-gray-400 mb-2">赛事简介</h2>
          <p className="text-gray-200 leading-relaxed whitespace-pre-wrap">
            {event.description}
          </p>
        </div>
      )}

      {/* Key Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="参赛人数" value={`${event._count.players}/${event.playerCount}`} />
        <StatCard label="瑞士轮轮次" value={`${event.swissRounds} 轮`} />
        <StatCard
          label="当前阶段"
          value={event.currentPhase ? (phaseMap[event.currentPhase] || event.currentPhase) : "未开始"}
        />
        <StatCard label="总比赛场次" value={`${event._count.matches} 场`} />
      </div>

      {/* Config Info */}
      {event.config && (
        <div className="bg-card-bg border border-card-border rounded-xl p-6">
          <h2 className="text-sm font-medium text-gray-400 mb-4">赛事规则</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-6 text-sm">
            <div>
              <span className="text-gray-500">胜场积分：</span>
              <span className="text-white">{event.config.winPoints} 分</span>
            </div>
            <div>
              <span className="text-gray-500">平场积分：</span>
              <span className="text-white">{event.config.drawPoints} 分</span>
            </div>
            <div>
              <span className="text-gray-500">负场积分：</span>
              <span className="text-white">{event.config.lossPoints} 分</span>
            </div>
            <div>
              <span className="text-gray-500">直接晋级：</span>
              <span className="text-white">前 {event.config.directQualifyCount} 名</span>
            </div>
            <div>
              <span className="text-gray-500">附加赛名额：</span>
              <span className="text-white">第 {event.config.directQualifyCount + 1}-{event.config.directQualifyCount + event.config.playoffCount} 名</span>
            </div>
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div>
        <h2 className="text-sm font-medium text-gray-400 mb-4">快速导航</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {quickLinks.map((link) => (
            <Link
              key={link.path}
              href={`/event/${eventId}/${link.path}`}
              className="flex items-center gap-3 bg-card-bg border border-card-border rounded-xl p-4 hover:border-primary/50 hover:bg-card-bg/80 transition-all"
            >
              <span className="text-2xl">{link.icon}</span>
              <span className="font-medium text-sm">{link.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card-bg border border-card-border rounded-xl p-4">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-lg font-semibold text-white">{value}</p>
    </div>
  );
}
