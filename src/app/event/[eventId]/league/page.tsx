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
  winner: { id: string; nickname: string } | null;
}

interface DrawData {
  rounds: Record<string, MatchInfo[]>;
  totalMatches: number;
}

const tierDot: Record<number, string> = {
  1: "bg-tier1",
  2: "bg-tier2",
  3: "bg-tier3",
  4: "bg-tier4",
};

export default function LeaguePage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [drawData, setDrawData] = useState<DrawData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRound, setActiveRound] = useState<number>(1);

  useEffect(() => {
    fetch(`/api/events/${eventId}/draw`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: DrawData) => {
        setDrawData(data);
        // Default to the latest round with some completed matches, or the first round
        if (data.rounds) {
          const roundNums = Object.keys(data.rounds)
            .map(Number)
            .sort((a, b) => a - b);
          // Find last round that has any completed match
          let latestActive = roundNums[0] || 1;
          for (const r of roundNums) {
            const hasActivity = data.rounds[r]?.some(
              (m: MatchInfo) => m.status === "completed" || m.status === "in_progress"
            );
            if (hasActivity) latestActive = r;
          }
          setActiveRound(latestActive);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-card-bg rounded w-1/4" />
        <div className="flex gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 w-16 bg-card-bg rounded-lg" />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 bg-card-bg rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!drawData || drawData.totalMatches === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">📅</div>
        <p className="text-gray-400 text-lg">瑞士轮赛程暂无数据</p>
        <p className="text-gray-500 text-sm mt-2">抽签完成后将显示赛程</p>
      </div>
    );
  }

  const rounds = drawData.rounds;
  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b);
  const currentMatches = rounds[activeRound] || [];

  const completedCount = currentMatches.filter(
    (m) => m.status === "completed"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">瑞士轮赛程</h2>
        <span className="text-sm text-gray-400">
          共 {drawData.totalMatches} 场比赛
        </span>
      </div>

      {/* Round Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {roundNumbers.map((round) => {
          const roundMatches = rounds[round] || [];
          const allDone = roundMatches.every(
            (m: MatchInfo) => m.status === "completed"
          );
          const hasStarted = roundMatches.some(
            (m: MatchInfo) => m.status === "completed" || m.status === "in_progress"
          );
          return (
            <button
              key={round}
              onClick={() => setActiveRound(round)}
              className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeRound === round
                  ? "bg-primary text-white"
                  : "bg-card-bg text-gray-400 hover:text-white border border-card-border"
              }`}
            >
              第{round}轮
              {allDone && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-success rounded-full" />
              )}
              {hasStarted && !allDone && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-warning rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Round Info */}
      <div className="text-sm text-gray-400">
        第{activeRound}轮 · 已完成 {completedCount}/{currentMatches.length} 场
      </div>

      {/* Match List */}
      <div className="space-y-3">
        {currentMatches.map((match) => {
          const isCompleted = match.status === "completed";
          const aWon =
            isCompleted &&
            match.scoreA !== null &&
            match.scoreB !== null &&
            match.scoreA > match.scoreB;
          const bWon =
            isCompleted &&
            match.scoreA !== null &&
            match.scoreB !== null &&
            match.scoreB > match.scoreA;
          const isDraw =
            isCompleted &&
            match.scoreA !== null &&
            match.scoreB !== null &&
            match.scoreA === match.scoreB;

          return (
            <div
              key={match.id}
              className={`bg-card-bg border border-card-border rounded-xl p-4 transition-all ${
                isCompleted ? "" : "opacity-80"
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Player A */}
                <div
                  className={`flex items-center gap-2 flex-1 min-w-0 ${
                    aWon ? "" : bWon ? "opacity-60" : ""
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      tierDot[match.playerA.tier] || "bg-gray-500"
                    }`}
                  />
                  <span
                    className={`font-medium truncate ${
                      aWon ? "text-success" : "text-white"
                    }`}
                  >
                    {match.playerA.nickname}
                  </span>
                </div>

                {/* Score */}
                <div className="flex items-center gap-2 shrink-0">
                  {isCompleted ? (
                    <>
                      <span
                        className={`text-lg font-bold w-8 text-center ${
                          aWon
                            ? "text-success"
                            : isDraw
                            ? "text-gray-300"
                            : "text-gray-500"
                        }`}
                      >
                        {match.scoreA}
                      </span>
                      <span className="text-xs text-gray-600">:</span>
                      <span
                        className={`text-lg font-bold w-8 text-center ${
                          bWon
                            ? "text-success"
                            : isDraw
                            ? "text-gray-300"
                            : "text-gray-500"
                        }`}
                      >
                        {match.scoreB}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-gray-500 bg-gray-800 px-3 py-1 rounded-full">
                      待进行
                    </span>
                  )}
                </div>

                {/* Player B */}
                <div
                  className={`flex items-center gap-2 flex-1 min-w-0 justify-end ${
                    bWon ? "" : aWon ? "opacity-60" : ""
                  }`}
                >
                  <span
                    className={`font-medium truncate ${
                      bWon ? "text-success" : "text-white"
                    }`}
                  >
                    {match.playerB.nickname}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      tierDot[match.playerB.tier] || "bg-gray-500"
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
