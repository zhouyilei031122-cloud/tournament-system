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
  if (fromEnd === 2) return "八强";
  if (fromEnd === 3) return "十六强";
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

        // Find champion (winner of final round, regular match only, matchOrder >= 0)
        if (data.length > 0) {
          const regularData = data.filter((m) => m.matchOrder >= 0);
          const maxRound = Math.max(...regularData.map((m) => m.round));
          const finalMatch = regularData.find(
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
        <div className="h-6 bg-card-border/40 rounded w-1/4" />
        <div className="flex gap-8 overflow-x-auto py-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-4 shrink-0">
              {Array.from({ length: Math.pow(2, 3 - i) }).map((_, j) => (
                <div key={j} className="h-20 w-56 bg-card-border/40 rounded-xl" />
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
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-4.5A3.375 3.375 0 0013.125 10.875h-.75a.375.375 0 01-.375-.375V7.5a3 3 0 00-6 0v3a.375.375 0 01-.375.375h-.75A3.375 3.375 0 001.5 14.25v4.5" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">淘汰赛暂无数据</p>
        <p className="text-muted text-sm mt-1">
          附加赛结束后将开始淘汰赛阶段
        </p>
      </div>
    );
  }

  // Separate 3rd/4th place match (matchOrder === -1) from regular matches
  const regularMatches = matches.filter((m) => m.matchOrder >= 0);
  const thirdPlaceMatchRaw = matches.find((m) => m.matchOrder === -1);

  // Organize regular matches by round
  const roundMap: Record<number, MatchInfo[]> = {};
  for (const m of regularMatches) {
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

  // Build bracket data for each round (regular matches only)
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

  // Build 3rd place match data
  const thirdPlaceMatch: BracketMatch | null = thirdPlaceMatchRaw
    ? {
        id: thirdPlaceMatchRaw.id,
        playerA: {
          name: thirdPlaceMatchRaw.playerA.nickname,
          score: thirdPlaceMatchRaw.scoreA,
          isWinner:
            thirdPlaceMatchRaw.status === "completed" &&
            thirdPlaceMatchRaw.winnerId === thirdPlaceMatchRaw.playerA.id,
        },
        playerB: {
          name: thirdPlaceMatchRaw.playerB.nickname,
          score: thirdPlaceMatchRaw.scoreB,
          isWinner:
            thirdPlaceMatchRaw.status === "completed" &&
            thirdPlaceMatchRaw.winnerId === thirdPlaceMatchRaw.playerB.id,
        },
        status: thirdPlaceMatchRaw.status,
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">淘汰赛</h2>
      </div>

      {/* Champion banner */}
      {champion && (
        <div className="bg-gradient-to-r from-amber-50 via-card-bg to-amber-50 border border-amber-200 rounded-xl p-6 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-100 mb-3">
            <svg className="w-6 h-6 text-tier1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
            </svg>
          </div>
          <p className="text-tier1 font-bold text-xl">{champion}</p>
          <p className="text-sm text-muted mt-1">冠军</p>
        </div>
      )}

      {/* Desktop Bracket */}
      <div className="hidden md:block overflow-x-auto pb-4">
        <div className="flex items-stretch gap-0 min-w-max py-4">
          {bracketRounds.map((round, roundIdx) => (
            <div key={roundIdx} className="flex flex-col">
              {/* Round header */}
              <div className="text-xs text-muted font-semibold uppercase tracking-wider mb-4 text-center px-4">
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
                      <div className="w-6 border-t-2 border-card-border" />
                    )}

                    {/* Match card */}
                    <div className="w-56 bg-card-bg border border-card-border rounded-lg overflow-hidden shadow-sm shrink-0">
                      {/* Player A */}
                      <div
                        className={`flex items-center justify-between px-3 py-2.5 border-b border-card-border/50 ${
                          match.playerA.isWinner ? "bg-blue-50" : ""
                        }`}
                      >
                        <span
                          className={`text-sm font-medium truncate flex-1 ${
                            match.playerA.isWinner
                              ? "text-primary font-bold"
                              : match.playerB.isWinner
                                ? "text-muted"
                                : "text-foreground"
                          }`}
                        >
                          {match.playerA.name || "待定"}
                        </span>
                        <span
                          className={`text-sm font-bold ml-2 ${
                            match.playerA.isWinner
                              ? "text-primary"
                              : "text-muted"
                          }`}
                        >
                          {match.playerA.score ?? "-"}
                        </span>
                      </div>

                      {/* Player B */}
                      <div
                        className={`flex items-center justify-between px-3 py-2.5 ${
                          match.playerB.isWinner ? "bg-blue-50" : ""
                        }`}
                      >
                        <span
                          className={`text-sm font-medium truncate flex-1 ${
                            match.playerB.isWinner
                              ? "text-primary font-bold"
                              : match.playerA.isWinner
                                ? "text-muted"
                                : "text-foreground"
                          }`}
                        >
                          {match.playerB.name || "待定"}
                        </span>
                        <span
                          className={`text-sm font-bold ml-2 ${
                            match.playerB.isWinner
                              ? "text-primary"
                              : "text-muted"
                          }`}
                        >
                          {match.playerB.score ?? "-"}
                        </span>
                      </div>
                    </div>

                    {/* Connector to right */}
                    {roundIdx < bracketRounds.length - 1 && (
                      <div className="relative w-6 flex items-center">
                        <div className="w-full border-t-2 border-card-border" />
                        {/* Vertical connector */}
                        {matchIdx % 2 === 0 && (
                          <div
                            className="absolute right-0 border-r-2 border-card-border"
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
              <div className="text-xs text-muted font-semibold uppercase tracking-wider mb-4 text-center px-4">
                冠军
              </div>
              <div className="flex items-center justify-center flex-1">
                <div className="w-6 border-t-2 border-tier1/50" />
                <div className="w-56 bg-gradient-to-r from-amber-50 to-amber-50/50 border border-amber-200 rounded-lg p-4 text-center shadow-sm">
                  <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 mb-2">
                    <svg className="w-4 h-4 text-tier1" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                    </svg>
                  </div>
                  <p className="text-tier1 font-bold">{champion}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3rd/4th Place Match - below bracket, same card style as final */}
        {thirdPlaceMatch && (
          <div className="flex justify-center mt-4">
            <div className="w-56 bg-card-bg border border-card-border rounded-lg overflow-hidden shadow-sm shrink-0">
              <div
                className={`flex items-center justify-between px-3 py-2.5 border-b border-card-border/50 ${
                  thirdPlaceMatch.playerA.isWinner ? "bg-blue-50" : ""
                }`}
              >
                <span
                  className={`text-sm font-medium truncate flex-1 ${
                    thirdPlaceMatch.playerA.isWinner
                      ? "text-primary font-bold"
                      : thirdPlaceMatch.playerB.isWinner
                        ? "text-muted"
                        : "text-foreground"
                  }`}
                >
                  {thirdPlaceMatch.playerA.name || "待定"}
                </span>
                <span
                  className={`text-sm font-bold ml-2 ${
                    thirdPlaceMatch.playerA.isWinner
                      ? "text-primary"
                      : "text-muted"
                  }`}
                >
                  {thirdPlaceMatch.playerA.score ?? "-"}
                </span>
              </div>
              <div
                className={`flex items-center justify-between px-3 py-2.5 ${
                  thirdPlaceMatch.playerB.isWinner ? "bg-blue-50" : ""
                }`}
              >
                <span
                  className={`text-sm font-medium truncate flex-1 ${
                    thirdPlaceMatch.playerB.isWinner
                      ? "text-primary font-bold"
                      : thirdPlaceMatch.playerA.isWinner
                        ? "text-muted"
                        : "text-foreground"
                  }`}
                >
                  {thirdPlaceMatch.playerB.name || "待定"}
                </span>
                <span
                  className={`text-sm font-bold ml-2 ${
                    thirdPlaceMatch.playerB.isWinner
                      ? "text-primary"
                      : "text-muted"
                  }`}
                >
                  {thirdPlaceMatch.playerB.score ?? "-"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile list view */}
      <div className="md:hidden space-y-6">
        {bracketRounds.map((round, roundIdx) => (
          <div key={roundIdx}>
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                {roundIdx + 1}
              </span>
              {round.name}
            </h3>
            <div className="space-y-2">
              {round.matches.map((match) => (
                <div
                  key={match.id}
                  className="bg-card-bg border border-card-border rounded-lg overflow-hidden shadow-sm"
                >
                  <div
                    className={`flex items-center justify-between px-4 py-3 border-b border-card-border/50 ${
                      match.playerA.isWinner ? "bg-blue-50" : ""
                    }`}
                  >
                    <span
                      className={`font-medium ${
                        match.playerA.isWinner
                          ? "text-primary font-bold"
                          : match.playerB.isWinner
                            ? "text-muted"
                            : "text-foreground"
                      }`}
                    >
                      {match.playerA.name || "待定"}
                    </span>
                    <span
                      className={`font-bold ${
                        match.playerA.isWinner ? "text-primary" : "text-muted"
                      }`}
                    >
                      {match.playerA.score ?? "-"}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between px-4 py-3 ${
                      match.playerB.isWinner ? "bg-blue-50" : ""
                    }`}
                  >
                    <span
                      className={`font-medium ${
                        match.playerB.isWinner
                          ? "text-primary font-bold"
                          : match.playerA.isWinner
                            ? "text-muted"
                            : "text-foreground"
                      }`}
                    >
                      {match.playerB.name || "待定"}
                    </span>
                    <span
                      className={`font-bold ${
                        match.playerB.isWinner ? "text-primary" : "text-muted"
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

        {/* 3rd/4th place match - mobile, same style as other rounds */}
        {thirdPlaceMatch && (
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                3
              </span>
              三四名决赛
            </h3>
            <div className="space-y-2">
              <div className="bg-card-bg border border-card-border rounded-lg overflow-hidden shadow-sm">
                <div
                  className={`flex items-center justify-between px-4 py-3 border-b border-card-border/50 ${
                    thirdPlaceMatch.playerA.isWinner ? "bg-blue-50" : ""
                  }`}
                >
                  <span
                    className={`font-medium ${
                      thirdPlaceMatch.playerA.isWinner
                        ? "text-primary font-bold"
                        : thirdPlaceMatch.playerB.isWinner
                          ? "text-muted"
                          : "text-foreground"
                    }`}
                  >
                    {thirdPlaceMatch.playerA.name || "待定"}
                  </span>
                  <span
                    className={`font-bold ${
                      thirdPlaceMatch.playerA.isWinner ? "text-primary" : "text-muted"
                    }`}
                  >
                    {thirdPlaceMatch.playerA.score ?? "-"}
                  </span>
                </div>
                <div
                  className={`flex items-center justify-between px-4 py-3 ${
                    thirdPlaceMatch.playerB.isWinner ? "bg-blue-50" : ""
                  }`}
                >
                  <span
                    className={`font-medium ${
                      thirdPlaceMatch.playerB.isWinner
                        ? "text-primary font-bold"
                        : thirdPlaceMatch.playerA.isWinner
                          ? "text-muted"
                          : "text-foreground"
                    }`}
                  >
                    {thirdPlaceMatch.playerB.name || "待定"}
                  </span>
                  <span
                    className={`font-bold ${
                      thirdPlaceMatch.playerB.isWinner ? "text-primary" : "text-muted"
                    }`}
                  >
                    {thirdPlaceMatch.playerB.score ?? "-"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
