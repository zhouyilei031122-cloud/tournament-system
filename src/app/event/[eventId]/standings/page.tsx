"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface StandingEntry {
  rank: number;
  id: string;
  nickname: string;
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
      .then(
        ([standingsData, eventData, matchesData]: [
          StandingsResponse,
          EventDetail | null,
          MatchInfo[],
        ]) => {
          setStandings(standingsData.standings || []);
          setEvent(eventData);
          setMatches(matchesData || []);
        }
      )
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

  // Determine which zone a row belongs to
  type Zone = "qualify" | "playoff" | "eliminated";
  function getZone(rank: number): Zone {
    if (rank <= directQualify) return "qualify";
    if (rank <= playoffEnd) return "playoff";
    return "eliminated";
  }

  function getRowStyles(zone: Zone): string {
    switch (zone) {
      case "qualify":
        return "border-l-4 border-l-success bg-green-50/60";
      case "playoff":
        return "border-l-4 border-l-warning bg-amber-50/60";
      case "eliminated":
        return "border-l-4 border-l-danger bg-red-50/40";
    }
  }

  // Determine if we should show a zone label before this row
  function getZoneLabel(
    rank: number,
    prevRank: number | null
  ): string | null {
    const zone = getZone(rank);
    const prevZone = prevRank !== null ? getZone(prevRank) : null;
    if (zone !== prevZone) {
      switch (zone) {
        case "qualify":
          return "直接晋级";
        case "playoff":
          return "附加赛区";
        case "eliminated":
          return "淘汰区";
      }
    }
    return null;
  }

  function getZoneLabelStyles(zone: Zone): string {
    switch (zone) {
      case "qualify":
        return "text-success bg-green-50 border-green-200";
      case "playoff":
        return "text-warning bg-amber-50 border-amber-200";
      case "eliminated":
        return "text-danger bg-red-50 border-red-200";
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 bg-card-border/40 rounded w-1/4" />
        <div className="bg-card-bg border border-card-border rounded-xl p-4 space-y-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-10 bg-card-border/30 rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (standings.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-muted"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M3 4.5h14.25M3 9h9.75M3 13.5h9.75m4.5-4.5v12m0 0l-3.75-3.75M17.25 21L21 17.25"
            />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">积分榜暂无数据</p>
        <p className="text-muted text-sm mt-1">比赛开始后将自动更新</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h2 className="text-xl font-bold text-foreground">积分榜</h2>
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-green-50 border-l-[3px] border-success" />
            直接晋级
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-50 border-l-[3px] border-warning" />
            附加赛
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-red-50 border-l-[3px] border-danger" />
            淘汰
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F1F5F9] text-muted text-xs uppercase tracking-wider">
                <th className="px-4 py-3.5 text-left w-14">排名</th>
                <th className="px-4 py-3.5 text-left">选手</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">
                  档位
                </th>
                <th className="px-4 py-3.5 text-center">赛</th>
                <th className="px-4 py-3.5 text-center">胜</th>
                <th className="px-4 py-3.5 text-center">平</th>
                <th className="px-4 py-3.5 text-center">负</th>
                <th className="px-4 py-3.5 text-center hidden md:table-cell">
                  进球
                </th>
                <th className="px-4 py-3.5 text-center hidden md:table-cell">
                  失球
                </th>
                <th className="px-4 py-3.5 text-center">净胜球</th>
                <th className="px-4 py-3.5 text-center font-bold">积分</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">
                  近况
                </th>
              </tr>
            </thead>
            <tbody>
              {standings.map((player, idx) => {
                const rank = player.rank;
                const form = getForm(player.id);
                const tier = tierConfig[player.tier] || tierConfig[4];
                const zone = getZone(rank);
                const prevRank = idx > 0 ? standings[idx - 1].rank : null;
                const zoneLabel = getZoneLabel(rank, prevRank);

                return (
                  <Fragment key={player.id}>
                    {/* Zone separator label */}
                    {zoneLabel && (
                      <tr>
                        <td colSpan={12}>
                          <div
                            className={`px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider border-y ${getZoneLabelStyles(zone)}`}
                          >
                            {zoneLabel}
                          </div>
                        </td>
                      </tr>
                    )}
                    <tr
                      className={`${getRowStyles(zone)} hover:bg-primary-light/40 transition-colors border-b border-card-border/50`}
                    >
                      <td className="px-4 py-3 font-bold text-foreground">
                        {rank}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {player.nickname}
                          </span>
                          <span
                            className={`sm:hidden inline-block w-2 h-2 rounded-full ${tier.dotColor}`}
                            title={tier.label}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className={`inline-block w-2.5 h-2.5 rounded-full ${tier.dotColor}`}
                          />
                          <span className="text-xs text-muted">
                            {tier.label}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-foreground/70">
                        {player.played}
                      </td>
                      <td className="px-4 py-3 text-center text-success font-medium">
                        {player.wins}
                      </td>
                      <td className="px-4 py-3 text-center text-muted">
                        {player.draws}
                      </td>
                      <td className="px-4 py-3 text-center text-danger font-medium">
                        {player.losses}
                      </td>
                      <td className="px-4 py-3 text-center text-foreground/70 hidden md:table-cell">
                        {player.totalGF}
                      </td>
                      <td className="px-4 py-3 text-center text-foreground/70 hidden md:table-cell">
                        {player.totalGA}
                      </td>
                      <td className="px-4 py-3 text-center font-medium">
                        <span
                          className={
                            player.totalGD > 0
                              ? "text-success"
                              : player.totalGD < 0
                                ? "text-danger"
                                : "text-muted"
                          }
                        >
                          {player.totalGD > 0 ? "+" : ""}
                          {player.totalGD}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-lg font-bold text-primary">
                          {player.totalPoints}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <div className="flex items-center justify-center gap-1">
                          {form.length === 0 ? (
                            <span className="text-xs text-muted">-</span>
                          ) : (
                            form.map((r, i) => (
                              <span
                                key={i}
                                className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white ${
                                  r === "W"
                                    ? "bg-success"
                                    : r === "D"
                                      ? "bg-gray-400"
                                      : "bg-danger"
                                }`}
                              >
                                {r === "W" ? "胜" : r === "D" ? "平" : "负"}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Fragment import helper
import { Fragment } from "react";
