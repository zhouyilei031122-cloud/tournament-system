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
        if (data.rounds) {
          const roundNums = Object.keys(data.rounds)
            .map(Number)
            .sort((a, b) => a - b);
          let latestActive = roundNums[0] || 1;
          for (const r of roundNums) {
            const hasActivity = data.rounds[r]?.some(
              (m: MatchInfo) =>
                m.status === "completed" || m.status === "in_progress"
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
        <div className="h-6 bg-card-border/40 rounded w-1/4" />
        <div className="flex gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 w-16 bg-card-border/40 rounded-lg" />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">瑞士轮赛程暂无数据</p>
        <p className="text-muted text-sm mt-1">抽签完成后将显示赛程</p>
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
        <h2 className="text-xl font-bold text-foreground">瑞士轮赛程</h2>
        <span className="text-sm text-muted">
          共 {drawData.totalMatches} 场比赛
        </span>
      </div>

      {/* Round Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        {roundNumbers.map((round) => {
          const roundMatches = rounds[round] || [];
          const allDone = roundMatches.every(
            (m: MatchInfo) => m.status === "completed"
          );
          const hasStarted = roundMatches.some(
            (m: MatchInfo) =>
              m.status === "completed" || m.status === "in_progress"
          );
          return (
            <button
              key={round}
              onClick={() => setActiveRound(round)}
              className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeRound === round
                  ? "bg-primary text-white shadow-sm"
                  : "bg-card-bg text-muted hover:text-foreground border border-card-border"
              }`}
            >
              第{round}轮
              {/* Status dot */}
              {allDone && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-success rounded-full border-2 border-background" />
              )}
              {hasStarted && !allDone && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-warning rounded-full border-2 border-background" />
              )}
              {!hasStarted && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-gray-300 rounded-full border-2 border-background" />
              )}
            </button>
          );
        })}
      </div>

      {/* Round Info */}
      <div className="text-sm text-muted flex items-center gap-2">
        <span className="font-medium text-foreground">第{activeRound}轮</span>
        <span className="text-card-border">|</span>
        已完成 {completedCount}/{currentMatches.length} 场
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
              className={`bg-card-bg border border-card-border rounded-xl p-4 shadow-sm transition-all ${
                isCompleted ? "" : "opacity-70"
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Player A */}
                <div
                  className={`flex items-center gap-2 flex-1 min-w-0 ${
                    bWon ? "opacity-50" : ""
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      tierDot[match.playerA.tier] || "bg-gray-400"
                    }`}
                  />
                  <span
                    className={`font-medium truncate ${
                      aWon ? "text-primary font-bold" : "text-foreground"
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
                            ? "text-primary"
                            : isDraw
                              ? "text-foreground"
                              : "text-muted"
                        }`}
                      >
                        {match.scoreA}
                      </span>
                      <span className="text-xs text-card-border font-bold">
                        :
                      </span>
                      <span
                        className={`text-lg font-bold w-8 text-center ${
                          bWon
                            ? "text-primary"
                            : isDraw
                              ? "text-foreground"
                              : "text-muted"
                        }`}
                      >
                        {match.scoreB}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-muted bg-gray-100 px-3 py-1 rounded-full font-medium">
                      待进行
                    </span>
                  )}
                </div>

                {/* Player B */}
                <div
                  className={`flex items-center gap-2 flex-1 min-w-0 justify-end ${
                    aWon ? "opacity-50" : ""
                  }`}
                >
                  <span
                    className={`font-medium truncate ${
                      bWon ? "text-primary font-bold" : "text-foreground"
                    }`}
                  >
                    {match.playerB.nickname}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      tierDot[match.playerB.tier] || "bg-gray-400"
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
