"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface StandingEntry {
  rank: number;
  id: string;
  nickname: string;
  gameId: string;
  tier: number;
  avatar: string | null;
  totalPoints: number;
  totalGF: number;
  totalGA: number;
  totalGD: number;
  wins: number;
  draws: number;
  losses: number;
  played: number;
}

interface StandingsResponse {
  standings: StandingEntry[];
  totalPlayers: number;
  completedMatches: number;
}

interface EventConfig {
  directQualifyCount: number;
  playoffCount: number;
}

interface EventDetail {
  id: string;
  config: EventConfig | null;
}

interface MatchInfo {
  playerAId: string;
  playerBId: string;
  scoreA: number | null;
  scoreB: number | null;
  status: string;
  round: number;
}

const tierConfig: Record<number, { label: string; dotColor: string }> = {
  1: { label: "1档", dotColor: "bg-tier1" },
  2: { label: "2档", dotColor: "bg-tier2" },
  3: { label: "3档", dotColor: "bg-tier3" },
  4: { label: "4档", dotColor: "bg-tier4" },
};

export default function StandingsPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [standings, setStandings] = useState<StandingEntry[]>([]);
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/events/${eventId}/standings`).then((r) =>
        r.ok ? r.json() : { standings: [] }
      ),
      fetch(`/api/events/${eventId}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/events/${eventId}/matches?phase=swiss`).then((r) =>
        r.ok ? r.json() : []
      ),
    ])
      .then(([standingsData, eventData, matchesData]: [StandingsResponse, EventDetail | null, MatchInfo[]]) => {
        setStandings(standingsData.standings || []);
        setEvent(eventData);
        setMatches(matchesData || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  const directQualify = event?.config?.directQualifyCount ?? 8;
  const playoffCount = event?.config?.playoffCount ?? 16;
  const playoffEnd = directQualify + playoffCount;

  // Compute recent form (last 5 results) for each player
  function getForm(playerId: string): Array<"W" | "D" | "L"> {
    const playerMatches = matches
      .filter(
        (m) =>
          (m.playerAId === playerId || m.playerBId === playerId) &&
          m.status === "completed" &&
          m.scoreA !== null &&
          m.scoreB !== null
      )
      .sort((a, b) => b.round - a.round)
      .slice(0, 5);

    return playerMatches.map((m) => {
      const isA = m.playerAId === playerId;
      const myScore = isA ? m.scoreA! : m.scoreB!;
      const oppScore = isA ? m.scoreB! : m.scoreA!;
      if (myScore > oppScore) return "W";
      if (myScore === oppScore) return "D";
      return "L";
    });
  }

  function getRowZone(rank: number): string {
    if (rank <= directQualify) return "border-l-4 border-l-success bg-success/5";
    if (rank <= playoffEnd) return "border-l-4 border-l-warning bg-warning/5";
    return "border-l-4 border-l-danger/50 bg-danger/5";
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-card-bg rounded w-1/4" />
        <div className="bg-card-bg rounded-xl p-4 space-y-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-10 bg-gray-700/30 rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (standings.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">📊</div>
        <p className="text-gray-400 text-lg">积分榜暂无数据</p>
        <p className="text-gray-500 text-sm mt-2">比赛开始后将自动更新</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">积分榜</h2>
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-success/30 border-l-2 border-success" />
            直接晋级
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-warning/30 border-l-2 border-warning" />
            附加赛
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-danger/30 border-l-2 border-danger/50" />
            淘汰
          </span>
        </div>
      </div>

      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800/50 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left w-12">#</th>
                <th className="px-4 py-3 text-left">选手</th>
                <th className="px-4 py-3 text-center hidden sm:table-cell">档位</th>
                <th className="px-4 py-3 text-center">赛</th>
                <th className="px-4 py-3 text-center">胜</th>
                <th className="px-4 py-3 text-center">平</th>
                <th className="px-4 py-3 text-center">负</th>
                <th className="px-4 py-3 text-center hidden md:table-cell">进球</th>
                <th className="px-4 py-3 text-center hidden md:table-cell">失球</th>
                <th className="px-4 py-3 text-center">净胜球</th>
                <th className="px-4 py-3 text-center font-bold">积分</th>
                <th className="px-4 py-3 text-center hidden sm:table-cell">近况</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border/50">
              {standings.map((player) => {
                const rank = player.rank;
                const form = getForm(player.id);
                const tier = tierConfig[player.tier] || tierConfig[4];
                return (
                  <tr
                    key={player.id}
                    className={`${getRowZone(rank)} hover:bg-white/5 transition-colors`}
                  >
                    <td className="px-4 py-3 font-bold text-gray-300">
                      {rank}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">
                          {player.nickname}
                        </span>
                        <span
                          className={`sm:hidden inline-block w-2 h-2 rounded-full ${tier.dotColor}`}
                          title={tier.label}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <span
                        className={`inline-block w-2.5 h-2.5 rounded-full ${tier.dotColor}`}
                        title={tier.label}
                      />
                      <span className="ml-1 text-xs text-gray-400">
                        {tier.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-gray-300">
                      {player.played}
                    </td>
                    <td className="px-4 py-3 text-center text-success font-medium">
                      {player.wins}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-400">
                      {player.draws}
                    </td>
                    <td className="px-4 py-3 text-center text-danger font-medium">
                      {player.losses}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-300 hidden md:table-cell">
                      {player.totalGF}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-300 hidden md:table-cell">
                      {player.totalGA}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      <span
                        className={
                          player.totalGD > 0
                            ? "text-success"
                            : player.totalGD < 0
                            ? "text-danger"
                            : "text-gray-400"
                        }
                      >
                        {player.totalGD > 0 ? "+" : ""}
                        {player.totalGD}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-lg font-bold text-white">
                        {player.totalPoints}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        {form.length === 0 ? (
                          <span className="text-xs text-gray-600">-</span>
                        ) : (
                          form.map((r, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                r === "W"
                                  ? "bg-success/20 text-success"
                                  : r === "D"
                                  ? "bg-gray-500/20 text-gray-400"
                                  : "bg-danger/20 text-danger"
                              }`}
                            >
                              {r === "W" ? "胜" : r === "D" ? "平" : "负"}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
