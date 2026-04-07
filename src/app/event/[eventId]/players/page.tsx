"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Player {
  id: string;
  nickname: string;
  avatar: string | null;
  tier: number;
}

const tierConfig: Record<
  number,
  { label: string; color: string; borderColor: string; bg: string; badgeBg: string }
> = {
  1: {
    label: "第1档",
    color: "text-tier1",
    borderColor: "border-tier1",
    bg: "bg-amber-50",
    badgeBg: "bg-amber-50 text-tier1 border border-amber-200",
  },
  2: {
    label: "第2档",
    color: "text-tier2",
    borderColor: "border-tier2",
    bg: "bg-purple-50",
    badgeBg: "bg-purple-50 text-tier2 border border-purple-200",
  },
  3: {
    label: "第3档",
    color: "text-tier3",
    borderColor: "border-tier3",
    bg: "bg-emerald-50",
    badgeBg: "bg-emerald-50 text-tier3 border border-emerald-200",
  },
  4: {
    label: "第4档",
    color: "text-tier4",
    borderColor: "border-tier4",
    bg: "bg-gray-50",
    badgeBg: "bg-gray-100 text-tier4 border border-gray-200",
  },
};

const tierCircleBg: Record<number, string> = {
  1: "bg-amber-50 border-2 border-tier1",
  2: "bg-purple-50 border-2 border-tier2",
  3: "bg-emerald-50 border-2 border-tier3",
  4: "bg-gray-100 border-2 border-tier4",
};

export default function PlayersPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTier, setActiveTier] = useState<number | null>(null);

  useEffect(() => {
    fetch(`/api/events/${eventId}/players`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setPlayers)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  const filtered =
    activeTier === null
      ? players
      : players.filter((p) => p.tier === activeTier);

  const tierCounts: Record<number, number> = {};
  for (const p of players) {
    tierCounts[p.tier] = (tierCounts[p.tier] || 0) + 1;
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-9 w-20 bg-card-border/40 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-card-border/40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">选手一览</h2>
        <span className="text-sm text-muted">
          共 {players.length} 名选手
        </span>
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveTier(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTier === null
              ? "bg-primary text-white shadow-sm"
              : "bg-card-bg text-muted hover:text-foreground border border-card-border"
          }`}
        >
          全部 ({players.length})
        </button>
        {[1, 2, 3, 4].map((tier) => {
          const cfg = tierConfig[tier];
          const count = tierCounts[tier] || 0;
          if (count === 0) return null;
          return (
            <button
              key={tier}
              onClick={() => setActiveTier(tier)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
                activeTier === tier
                  ? `${cfg.badgeBg} shadow-sm`
                  : "bg-card-bg text-muted hover:text-foreground border-card-border"
              }`}
            >
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Players Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-1.053M18 10.5a3 3 0 11-6 0 3 3 0 016 0zm-9-3a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <p className="text-foreground font-medium">暂无选手</p>
          <p className="text-muted text-sm mt-1">选手信息录入后将显示在此</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((player) => {
            const cfg = tierConfig[player.tier] || tierConfig[4];
            return (
              <div
                key={player.id}
                className="bg-card-bg border border-card-border rounded-xl p-4 hover:shadow-md hover:border-primary/30 transition-all shadow-sm"
              >
                <div className="flex items-center gap-3">
                  {/* Avatar initial circle */}
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shrink-0 ${
                      tierCircleBg[player.tier] || tierCircleBg[4]
                    } ${cfg.color}`}
                  >
                    {player.avatar ? (
                      <img
                        src={player.avatar}
                        alt={player.nickname}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      player.nickname.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">
                      {player.nickname}
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${cfg.badgeBg}`}
                  >
                    {cfg.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
