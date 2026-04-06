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
  matchOrder: number;
  playerA: PlayerInfo;
  playerB: PlayerInfo;
  scoreA: number | null;
  scoreB: number | null;
  status: string;
  winnerId: string | null;
}

interface BracketMatch {
  id: string;
  playerA: { name: string; score: number | null; isWinner: boolean };
  playerB: { name: string; score: number | null; isWinner: boolean };
  status: string;
}

function getRoundName(round: number, maxRound: number): string {
  const fromEnd = maxRound - round;
  if (fromEnd === 0) return "决赛";
  if (fromEnd === 1) return "半决赛";
  if (fromEnd === 2) return "8强";
  if (fromEnd === 3) return "16强";
  return `第${round}轮`;
}

export default function BracketPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [champion, setChampion] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/events/${eventId}/matches?phase=knockout`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: MatchInfo[]) => {
        setMatches(data);

        // Find champion (winner of final round)
        if (data.length > 0) {
          const maxRound = Math.max(...data.map((m) => m.round));
          const finalMatch = data.find(
            (m) => m.round === maxRound && m.status === "completed"
          );
          if (finalMatch?.winnerId) {
            const winner =
              finalMatch.winnerId === finalMatch.playerA.id
                ? finalMatch.playerA.nickname
                : finalMatch.playerB.nickname;
            setChampion(winner);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-card-bg rounded w-1/4" />
        <div className="flex gap-8 overflow-x-auto py-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-4 shrink-0">
              {Array.from({ length: Math.pow(2, 3 - i) }).map((_, j) => (
                <div key={j} className="h-20 w-56 bg-card-bg rounded-xl" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">🏆</div>
        <p className="text-gray-400 text-lg">淘汰赛暂无数据</p>
        <p className="text-gray-500 text-sm mt-2">
          附加赛结束后将开始淘汰赛阶段
        </p>
      </div>
    );
  }

  // Organize by round
  const roundMap: Record<number, MatchInfo[]> = {};
  for (const m of matches) {
    if (!roundMap[m.round]) roundMap[m.round] = [];
    roundMap[m.round].push(m);
  }
  for (const r of Object.keys(roundMap)) {
    roundMap[Number(r)].sort((a, b) => a.matchOrder - b.matchOrder);
  }

  const roundNums = Object.keys(roundMap)
    .map(Number)
    .sort((a, b) => a - b);
  const maxRound = roundNums[roundNums.length - 1];

  // Build bracket data for each round
  const bracketRounds: { name: string; matches: BracketMatch[] }[] =
    roundNums.map((round) => ({
      name: getRoundName(round, maxRound),
      matches: roundMap[round].map((m) => ({
        id: m.id,
        playerA: {
          name: m.playerA.nickname,
          score: m.scoreA,
          isWinner:
            m.status === "completed" && m.winnerId === m.playerA.id,
        },
        playerB: {
          name: m.playerB.nickname,
          score: m.scoreB,
          isWinner:
            m.status === "completed" && m.winnerId === m.playerB.id,
        },
        status: m.status,
      })),
    }));

  // Calculate how many first-round matches for sizing
  const firstRoundCount = bracketRounds[0]?.matches.length || 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">淘汰赛</h2>
      </div>

      {/* Champion banner */}
      {champion && (
        <div className="bg-gradient-to-r from-tier1/20 via-card-bg to-tier1/20 border border-tier1/30 rounded-xl p-6 text-center">
          <div className="text-3xl mb-2">🏆</div>
          <p className="text-tier1 font-bold text-xl">{champion}</p>
          <p className="text-sm text-gray-400 mt-1">冠军</p>
        </div>
      )}

      {/* Bracket - Desktop */}
      <div className="hidden md:block overflow-x-auto pb-4">
        <div className="flex items-stretch gap-0 min-w-max py-4">
          {bracketRounds.map((round, roundIdx) => (
            <div key={roundIdx} className="flex flex-col">
              {/* Round header */}
              <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-4 text-center px-4">
                {round.name}
              </div>

              {/* Matches in this round */}
              <div
                className="flex flex-col justify-around flex-1"
                style={{
                  gap: `${Math.pow(2, roundIdx) * 16}px`,
                  paddingTop: `${roundIdx > 0 ? (Math.pow(2, roundIdx) - 1) * 32 : 0}px`,
                  paddingBottom: `${roundIdx > 0 ? (Math.pow(2, roundIdx) - 1) * 32 : 0}px`,
                }}
              >
                {round.matches.map((match, matchIdx) => (
                  <div key={match.id} className="flex items-center">
                    {/* Connector from left */}
                    {roundIdx > 0 && (
                      <div className="w-6 border-t border-card-border" />
                    )}

                    {/* Match card */}
                    <div className="w-52 bg-card-bg border border-card-border rounded-lg overflow-hidden shadow-lg shrink-0">
                      {/* Player A */}
                      <div
                        className={`flex items-center justify-between px-3 py-2.5 border-b border-card-border/50 ${
                          match.playerA.isWinner ? "bg-success/10" : ""
                        }`}
                      >
                        <span
                          className={`text-sm font-medium truncate flex-1 ${
                            match.playerA.isWinner
                              ? "text-success"
                              : match.playerB.isWinner
                              ? "text-gray-500"
                              : "text-white"
                          }`}
                        >
                          {match.playerA.name || "待定"}
                        </span>
                        <span
                          className={`text-sm font-bold ml-2 ${
                            match.playerA.isWinner
                              ? "text-success"
                              : "text-gray-500"
                          }`}
                        >
                          {match.playerA.score ?? "-"}
                        </span>
                      </div>

                      {/* Player B */}
                      <div
                        className={`flex items-center justify-between px-3 py-2.5 ${
                          match.playerB.isWinner ? "bg-success/10" : ""
                        }`}
                      >
                        <span
                          className={`text-sm font-medium truncate flex-1 ${
                            match.playerB.isWinner
                              ? "text-success"
                              : match.playerA.isWinner
                              ? "text-gray-500"
                              : "text-white"
                          }`}
                        >
                          {match.playerB.name || "待定"}
                        </span>
                        <span
                          className={`text-sm font-bold ml-2 ${
                            match.playerB.isWinner
                              ? "text-success"
                              : "text-gray-500"
                          }`}
                        >
                          {match.playerB.score ?? "-"}
                        </span>
                      </div>
                    </div>

                    {/* Connector to right */}
                    {roundIdx < bracketRounds.length - 1 && (
                      <div className="relative w-6 flex items-center">
                        <div className="w-full border-t border-card-border" />
                        {/* Vertical connector */}
                        {matchIdx % 2 === 0 && (
                          <div
                            className="absolute right-0 border-r border-card-border"
                            style={{
                              top: "0",
                              height: `${Math.pow(2, roundIdx) * 16 + 64}px`,
                            }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Champion column */}
          {champion && (
            <div className="flex flex-col">
              <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-4 text-center px-4">
                冠军
              </div>
              <div className="flex items-center justify-center flex-1">
                <div className="w-6 border-t border-tier1/50" />
                <div className="w-52 bg-gradient-to-r from-tier1/20 to-tier1/10 border border-tier1/30 rounded-lg p-4 text-center">
                  <div className="text-xl mb-1">🏆</div>
                  <p className="text-tier1 font-bold">{champion}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile-friendly list view */}
      <div className="md:hidden space-y-6">
        {bracketRounds.map((round, roundIdx) => (
          <div key={roundIdx}>
            <h3 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded bg-primary/20 text-primary text-xs font-bold flex items-center justify-center">
                {roundIdx + 1}
              </span>
              {round.name}
            </h3>
            <div className="space-y-2">
              {round.matches.map((match) => (
                <div
                  key={match.id}
                  className="bg-card-bg border border-card-border rounded-lg overflow-hidden"
                >
                  <div
                    className={`flex items-center justify-between px-4 py-3 border-b border-card-border/30 ${
                      match.playerA.isWinner ? "bg-success/5" : ""
                    }`}
                  >
                    <span
                      className={`font-medium ${
                        match.playerA.isWinner
                          ? "text-success"
                          : match.playerB.isWinner
                          ? "text-gray-500"
                          : "text-white"
                      }`}
                    >
                      {match.playerA.name || "待定"}
                    </span>
                    <span
                      className={`font-bold ${
                        match.playerA.isWinner ? "text-success" : "text-gray-400"
                      }`}
                    >
                      {match.playerA.score ?? "-"}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between px-4 py-3 ${
                      match.playerB.isWinner ? "bg-success/5" : ""
                    }`}
                  >
                    <span
                      className={`font-medium ${
                        match.playerB.isWinner
                          ? "text-success"
                          : match.playerA.isWinner
                          ? "text-gray-500"
                          : "text-white"
                      }`}
                    >
                      {match.playerB.name || "待定"}
                    </span>
                    <span
                      className={`font-bold ${
                        match.playerB.isWinner ? "text-success" : "text-gray-400"
                      }`}
                    >
                      {match.playerB.score ?? "-"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
