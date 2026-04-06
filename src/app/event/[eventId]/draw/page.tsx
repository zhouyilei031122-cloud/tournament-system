"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface PlayerInfo {
  id: string;
  nickname: string;
  tier: number;
  gameId: string;
}

interface MatchInfo {
  id: string;
  round: number;
  playerA: PlayerInfo;
  playerB: PlayerInfo;
  scoreA: number | null;
  scoreB: number | null;
  status: string;
  winnerId: string | null;
}

interface DrawData {
  rounds: Record<string, MatchInfo[]>;
  totalMatches: number;
}

const tierConfig: Record<number, { label: string; color: string; bg: string }> = {
  1: { label: "1档", color: "text-tier1", bg: "bg-tier1/15" },
  2: { label: "2档", color: "text-tier2", bg: "bg-tier2/15" },
  3: { label: "3档", color: "text-tier3", bg: "bg-tier3/15" },
  4: { label: "4档", color: "text-tier4", bg: "bg-tier4/15" },
};

export default function DrawPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [drawData, setDrawData] = useState<DrawData | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"round" | "player">("round");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/events/${eventId}/draw`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setDrawData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-card-bg rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 bg-card-bg rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!drawData || drawData.totalMatches === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">🎲</div>
        <p className="text-gray-400 text-lg">暂无抽签结果</p>
        <p className="text-gray-500 text-sm mt-2">抽签完成后将在此显示</p>
      </div>
    );
  }

  const rounds = drawData.rounds;
  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b);

  // Build player -> opponents map for "by player" view
  const playerMap = new Map<string, { info: PlayerInfo; opponents: { round: number; opponent: PlayerInfo }[] }>();

  for (const [roundStr, matches] of Object.entries(rounds)) {
    const round = Number(roundStr);
    for (const match of matches) {
      if (!playerMap.has(match.playerA.id)) {
        playerMap.set(match.playerA.id, { info: match.playerA, opponents: [] });
      }
      if (!playerMap.has(match.playerB.id)) {
        playerMap.set(match.playerB.id, { info: match.playerB, opponents: [] });
      }
      playerMap.get(match.playerA.id)!.opponents.push({ round, opponent: match.playerB });
      playerMap.get(match.playerB.id)!.opponents.push({ round, opponent: match.playerA });
    }
  }

  const allPlayers = Array.from(playerMap.values()).sort(
    (a, b) => a.info.tier - b.info.tier || a.info.nickname.localeCompare(b.info.nickname)
  );

  const filteredPlayers = searchTerm
    ? allPlayers.filter(
        (p) =>
          p.info.nickname.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.info.gameId.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : allPlayers;

  const selectedPlayerData = selectedPlayer ? playerMap.get(selectedPlayer) : null;

  function TierBadge({ tier }: { tier: number }) {
    const cfg = tierConfig[tier] || tierConfig[4];
    return (
      <span className={`text-xs px-1.5 py-0.5 rounded ${cfg.bg} ${cfg.color} font-medium`}>
        {cfg.label}
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h2 className="text-xl font-bold">抽签结果</h2>
        <div className="flex bg-card-bg border border-card-border rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode("round")}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              viewMode === "round"
                ? "bg-primary text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            按轮次
          </button>
          <button
            onClick={() => setViewMode("player")}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              viewMode === "player"
                ? "bg-primary text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            按选手
          </button>
        </div>
      </div>

      {viewMode === "round" ? (
        <div className="space-y-8">
          {roundNumbers.map((round) => (
            <div key={round}>
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-primary/20 text-primary text-sm font-bold flex items-center justify-center">
                  {round}
                </span>
                第{round}轮
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rounds[round].map((match) => (
                  <div
                    key={match.id}
                    className="bg-card-bg border border-card-border rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <TierBadge tier={match.playerA.tier} />
                      <span className="font-medium text-white truncate">
                        {match.playerA.nickname}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 font-medium px-2 shrink-0">
                      VS
                    </span>
                    <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                      <span className="font-medium text-white truncate">
                        {match.playerB.nickname}
                      </span>
                      <TierBadge tier={match.playerB.tier} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              placeholder="搜索选手昵称或ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-card-bg border border-card-border rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary"
            />
          </div>

          {/* Player List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredPlayers.map((p) => (
              <button
                key={p.info.id}
                onClick={() =>
                  setSelectedPlayer(
                    selectedPlayer === p.info.id ? null : p.info.id
                  )
                }
                className={`text-left bg-card-bg border rounded-xl p-4 transition-all ${
                  selectedPlayer === p.info.id
                    ? "border-primary bg-primary/5"
                    : "border-card-border hover:border-primary/30"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white">
                      {p.info.nickname}
                    </span>
                    <TierBadge tier={p.info.tier} />
                  </div>
                  <span className="text-xs text-gray-500">
                    {p.opponents.length} 场对阵
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Player Details */}
          {selectedPlayerData && (
            <div className="bg-card-bg border border-primary/30 rounded-xl p-6 mt-4">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                {selectedPlayerData.info.nickname}
                <TierBadge tier={selectedPlayerData.info.tier} />
                <span className="text-sm font-normal text-gray-400">
                  的对阵表
                </span>
              </h3>
              <div className="space-y-2">
                {selectedPlayerData.opponents
                  .sort((a, b) => a.round - b.round)
                  .map((opp) => (
                    <div
                      key={`${opp.round}-${opp.opponent.id}`}
                      className="flex items-center gap-3 py-2 border-b border-card-border/50 last:border-0"
                    >
                      <span className="text-xs text-gray-500 w-14 shrink-0">
                        第{opp.round}轮
                      </span>
                      <span className="text-sm text-gray-300">vs</span>
                      <span className="font-medium text-white">
                        {opp.opponent.nickname}
                      </span>
                      <TierBadge tier={opp.opponent.tier} />
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
