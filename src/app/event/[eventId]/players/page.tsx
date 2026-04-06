"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Player {
  id: string;
  nickname: string;
  gameId: string;
  avatar: string | null;
  tier: number;
}

const tierConfig: Record<number, { label: string; color: string; bg: string }> = {
  1: { label: "第1档", color: "text-tier1", bg: "bg-tier1/15 border-tier1/30" },
  2: { label: "第2档", color: "text-tier2", bg: "bg-tier2/15 border-tier2/30" },
  3: { label: "第3档", color: "text-tier3", bg: "bg-tier3/15 border-tier3/30" },
  4: { label: "第4档", color: "text-tier4", bg: "bg-tier4/15 border-tier4/30" },
};

const tierBgColors: Record<number, string> = {
  1: "from-tier1/20",
  2: "from-tier2/20",
  3: "from-tier3/20",
  4: "from-tier4/20",
};

const tierTextColors: Record<number, string> = {
  1: "text-tier1",
  2: "text-tier2",
  3: "text-tier3",
  4: "text-tier4",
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
            <div key={i} className="h-9 w-20 bg-card-bg rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-card-bg rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">选手一览</h2>
        <span className="text-sm text-gray-400">共 {players.length} 名选手</span>
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveTier(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTier === null
              ? "bg-primary text-white"
              : "bg-card-bg text-gray-400 hover:text-white border border-card-border"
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
                  ? cfg.bg + " " + cfg.color
                  : "bg-card-bg text-gray-400 hover:text-white border-card-border"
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
          <p className="text-gray-400">暂无选手</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((player) => {
            const cfg = tierConfig[player.tier] || tierConfig[4];
            return (
              <div
                key={player.id}
                className={`bg-card-bg border border-card-border rounded-xl p-4 hover:border-primary/30 transition-all relative overflow-hidden`}
              >
                <div
                  className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${tierBgColors[player.tier] || "from-gray-500/20"} to-transparent`}
                />
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-lg font-bold shrink-0 ${
                      tierTextColors[player.tier] || "text-gray-400"
                    } bg-gray-800`}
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
                    <p className="font-semibold text-white truncate">
                      {player.nickname}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      ID: {player.gameId}
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${cfg.bg} ${cfg.color}`}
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
