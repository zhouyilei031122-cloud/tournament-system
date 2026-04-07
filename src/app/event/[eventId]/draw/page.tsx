"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface PlayerInfo {
  id: string;
  nickname: string;
  tier: number;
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

const tierBadge: Record<number, string> = {
  1: "bg-amber-50 text-tier1 border border-amber-200",
  2: "bg-purple-50 text-tier2 border border-purple-200",
  3: "bg-emerald-50 text-tier3 border border-emerald-200",
  4: "bg-gray-100 text-tier4 border border-gray-200",
};

const tierLabel: Record<number, string> = {
  1: "1档",
  2: "2档",
  3: "3档",
  4: "4档",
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
        <div className="h-6 bg-card-border/40 rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 bg-card-border/40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!drawData || drawData.totalMatches === 0) {
    return (
      <div className="text-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 00-3.7-3.7 48.678 48.678 0 00-7.324 0 4.006 4.006 0 00-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3l-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 003.7 3.7 48.656 48.656 0 007.324 0 4.006 4.006 0 003.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3l-3 3" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">暂无抽签结果</p>
        <p className="text-muted text-sm mt-1">抽签完成后将在此显示</p>
      </div>
    );
  }

  const rounds = drawData.rounds;
  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b);

  // Build player -> opponents map for "by player" view
  const playerMap = new Map<
    string,
    { info: PlayerInfo; opponents: { round: number; opponent: PlayerInfo }[] }
  >();

  for (const [roundStr, matches] of Object.entries(rounds)) {
    const round = Number(roundStr);
    for (const match of matches) {
      if (!playerMap.has(match.playerA.id)) {
        playerMap.set(match.playerA.id, {
          info: match.playerA,
          opponents: [],
        });
      }
      if (!playerMap.has(match.playerB.id)) {
        playerMap.set(match.playerB.id, {
          info: match.playerB,
          opponents: [],
        });
      }
      playerMap
        .get(match.playerA.id)!
        .opponents.push({ round, opponent: match.playerB });
      playerMap
        .get(match.playerB.id)!
        .opponents.push({ round, opponent: match.playerA });
    }
  }

  const allPlayers = Array.from(playerMap.values()).sort(
    (a, b) =>
      a.info.tier - b.info.tier ||
      a.info.nickname.localeCompare(b.info.nickname)
  );

  const filteredPlayers = searchTerm
    ? allPlayers.filter(
        (p) =>
          p.info.nickname.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : allPlayers;

  const selectedPlayerData = selectedPlayer
    ? playerMap.get(selectedPlayer)
    : null;

  function TierBadge({ tier }: { tier: number }) {
    return (
      <span
        className={`text-xs px-1.5 py-0.5 rounded-md font-medium ${tierBadge[tier] || tierBadge[4]}`}
      >
        {tierLabel[tier] || "4档"}
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h2 className="text-xl font-bold text-foreground">抽签结果</h2>
        {/* View Toggle */}
        <div className="flex bg-gray-100 rounded-lg p-0.5">
          <button
            onClick={() => setViewMode("round")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
              viewMode === "round"
                ? "bg-card-bg text-primary shadow-sm"
                : "text-muted hover:text-foreground"
            }`}
          >
            按轮次
          </button>
          <button
            onClick={() => setViewMode("player")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
              viewMode === "player"
                ? "bg-card-bg text-primary shadow-sm"
                : "text-muted hover:text-foreground"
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
              <h3 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary text-sm font-bold flex items-center justify-center">
                  {round}
                </span>
                第{round}轮
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rounds[round].map((match) => (
                  <div
                    key={match.id}
                    className="bg-card-bg border border-card-border rounded-xl p-4 flex items-center justify-between gap-3 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <TierBadge tier={match.playerA.tier} />
                      <span className="font-medium text-foreground truncate">
                        {match.playerA.nickname}
                      </span>
                    </div>
                    <span className="text-xs text-muted font-bold px-3 py-1 bg-gray-100 rounded-full shrink-0">
                      VS
                    </span>
                    <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                      <span className="font-medium text-foreground truncate">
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
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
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
              className="w-full pl-10 pr-4 py-2.5 bg-card-bg border border-card-border rounded-lg text-sm text-foreground placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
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
                className={`text-left bg-card-bg border rounded-xl p-4 transition-all shadow-sm ${
                  selectedPlayer === p.info.id
                    ? "border-primary ring-2 ring-primary/10 shadow-md"
                    : "border-card-border hover:border-primary/30 hover:shadow-md"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      {p.info.nickname}
                    </span>
                    <TierBadge tier={p.info.tier} />
                  </div>
                  <span className="text-xs text-muted">
                    {p.opponents.length} 场对阵
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Player Details */}
          {selectedPlayerData && (
            <div className="bg-card-bg border border-primary/30 rounded-xl p-6 shadow-sm">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                {selectedPlayerData.info.nickname}
                <TierBadge tier={selectedPlayerData.info.tier} />
                <span className="text-sm font-normal text-muted">
                  的对阵表
                </span>
              </h3>
              <div className="space-y-0">
                {selectedPlayerData.opponents
                  .sort((a, b) => a.round - b.round)
                  .map((opp) => (
                    <div
                      key={`${opp.round}-${opp.opponent.id}`}
                      className="flex items-center gap-3 py-2.5 border-b border-card-border/50 last:border-0"
                    >
                      <span className="text-xs text-muted font-medium w-14 shrink-0">
                        第{opp.round}轮
                      </span>
                      <span className="text-sm text-muted">vs</span>
                      <span className="font-medium text-foreground">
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
