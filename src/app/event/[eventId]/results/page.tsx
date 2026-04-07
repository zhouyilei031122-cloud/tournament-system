"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Player {
  id: string;
  nickname: string;
  tier: number;
  totalPoints: number;
  totalGF: number;
  totalGA: number;
  totalGD: number;
  wins: number;
  draws: number;
  losses: number;
  played: number;
  finalRank: number | null;
  swissRank: number | null;
}

const medalConfig: Record<
  number,
  { label: string; color: string; bg: string; ringColor: string }
> = {
  1: {
    label: "冠军",
    color: "text-tier1",
    bg: "from-amber-50 to-amber-50/50 border-amber-200",
    ringColor: "bg-amber-100 border-amber-300",
  },
  2: {
    label: "亚军",
    color: "text-gray-500",
    bg: "from-gray-50 to-gray-50/50 border-gray-200",
    ringColor: "bg-gray-100 border-gray-300",
  },
  3: {
    label: "季军",
    color: "text-orange-500",
    bg: "from-orange-50 to-orange-50/50 border-orange-200",
    ringColor: "bg-orange-100 border-orange-300",
  },
  4: {
    label: "殿军",
    color: "text-sky-500",
    bg: "from-sky-50 to-sky-50/50 border-sky-200",
    ringColor: "bg-sky-100 border-sky-300",
  },
};

const medalIcon: Record<number, string> = {
  1: "1",
  2: "2",
  3: "3",
  4: "4",
};

const tierConfig: Record<number, { label: string; dotColor: string }> = {
  1: { label: "1档", dotColor: "bg-tier1" },
  2: { label: "2档", dotColor: "bg-tier2" },
  3: { label: "3档", dotColor: "bg-tier3" },
  4: { label: "4档", dotColor: "bg-tier4" },
};

export default function ResultsPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/events/${eventId}/players`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: Player[]) => {
        const sorted = [...data].sort((a, b) => {
          if (a.finalRank !== null && b.finalRank !== null)
            return a.finalRank - b.finalRank;
          if (a.finalRank !== null) return -1;
          if (b.finalRank !== null) return 1;
          if (b.totalPoints !== a.totalPoints)
            return b.totalPoints - a.totalPoints;
          if (b.totalGD !== a.totalGD) return b.totalGD - a.totalGD;
          return b.totalGF - a.totalGF;
        });
        setPlayers(sorted);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-40 bg-card-border/40 rounded-xl" />
        <div className="flex gap-4 justify-center">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 w-40 bg-card-border/40 rounded-xl" />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 bg-card-border/40 rounded" />
          ))}
        </div>
      </div>
    );
  }

  const hasResults = players.some((p) => p.finalRank !== null);

  if (players.length === 0 || !hasResults) {
    return (
      <div className="text-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">最终排名暂未公布</p>
        <p className="text-muted text-sm mt-1">
          赛事结束后将在此显示最终排名
        </p>
      </div>
    );
  }

  const top3 = players.filter((p) => p.finalRank !== null && p.finalRank <= 3);
  const top4 = players.filter((p) => p.finalRank !== null && p.finalRank <= 4);
  const champion = top4.find((p) => p.finalRank === 1);
  const allRanked = players.filter((p) => p.finalRank !== null);

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-foreground text-center">
        最终排名
      </h2>

      {/* Champion Showcase */}
      {champion && (
        <div className="relative bg-gradient-to-br from-amber-50 via-card-bg to-amber-50/30 border border-amber-200 rounded-2xl p-8 text-center overflow-hidden shadow-sm">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.06),transparent_70%)]" />
          <div className="relative">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 border-2 border-amber-300 mb-3">
              <svg className="w-8 h-8 text-tier1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
              </svg>
            </div>
            <p className="text-3xl font-extrabold text-tier1 mb-1">
              {champion.nickname}
            </p>
            <p className="text-sm text-muted mb-4">冠军</p>
            <div className="flex items-center justify-center gap-6 text-sm">
              <div>
                <span className="text-muted">积分</span>
                <p className="text-foreground font-bold text-lg">
                  {champion.totalPoints}
                </p>
              </div>
              <div className="h-8 w-px bg-card-border" />
              <div>
                <span className="text-muted">战绩</span>
                <p className="text-foreground font-bold text-lg">
                  {champion.wins}胜 {champion.draws}平 {champion.losses}负
                </p>
              </div>
              <div className="h-8 w-px bg-card-border" />
              <div>
                <span className="text-muted">净胜球</span>
                <p className="text-foreground font-bold text-lg">
                  {champion.totalGD > 0 ? "+" : ""}
                  {champion.totalGD}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {top3.length >= 2 && (
        <div className="flex items-end justify-center gap-4 sm:gap-6">
          {/* 2nd place */}
          {top3.find((p) => p.finalRank === 2) && (
            <PodiumCard
              player={top3.find((p) => p.finalRank === 2)!}
              medal={medalConfig[2]}
              rank={2}
              height="h-32"
            />
          )}
          {/* 1st place */}
          {champion && (
            <PodiumCard
              player={champion}
              medal={medalConfig[1]}
              rank={1}
              height="h-40"
            />
          )}
          {/* 3rd place */}
          {top3.find((p) => p.finalRank === 3) && (
            <PodiumCard
              player={top3.find((p) => p.finalRank === 3)!}
              medal={medalConfig[3]}
              rank={3}
              height="h-28"
            />
          )}
        </div>
      )}

      {/* Full Ranking Table */}
      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F1F5F9] text-muted text-xs uppercase tracking-wider">
                <th className="px-4 py-3.5 text-left w-16">排名</th>
                <th className="px-4 py-3.5 text-left">选手</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">
                  档位
                </th>
                <th className="px-4 py-3.5 text-center">赛</th>
                <th className="px-4 py-3.5 text-center">胜</th>
                <th className="px-4 py-3.5 text-center">平</th>
                <th className="px-4 py-3.5 text-center">负</th>
                <th className="px-4 py-3.5 text-center hidden md:table-cell">
                  净胜球
                </th>
                <th className="px-4 py-3.5 text-center">积分</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border/50">
              {allRanked.map((player) => {
                const medal = player.finalRank
                  ? medalConfig[player.finalRank]
                  : null;
                const tier = tierConfig[player.tier] || tierConfig[4];
                return (
                  <tr
                    key={player.id}
                    className={`hover:bg-primary-light/30 transition-colors ${
                      player.finalRank && player.finalRank <= 4
                        ? "bg-amber-50/40"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      {medal ? (
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${medal.ringColor} border`}
                        >
                          {medalIcon[player.finalRank!]}
                        </span>
                      ) : (
                        <span className="text-muted font-bold">
                          {player.finalRank}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          medal ? medal.color : "text-foreground"
                        }`}
                      >
                        {player.nickname}
                      </span>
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
                    <td className="px-4 py-3 text-center hidden md:table-cell">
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
                    <td className="px-4 py-3 text-center font-bold text-primary">
                      {player.totalPoints}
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

function PodiumCard({
  player,
  medal,
  rank,
  height,
}: {
  player: Player;
  medal: { label: string; color: string; bg: string; ringColor: string };
  rank: number;
  height: string;
}) {
  return (
    <div
      className={`w-28 sm:w-36 ${height} bg-gradient-to-b ${medal.bg} border rounded-t-xl flex flex-col items-center justify-end p-3 shadow-sm transition-all`}
    >
      <span
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${medal.ringColor} border mb-1`}
      >
        {medalIcon[rank]}
      </span>
      <p
        className={`font-bold text-sm text-center truncate w-full ${medal.color}`}
      >
        {player.nickname}
      </p>
      <p className="text-xs text-muted mt-0.5">{medal.label}</p>
      <p className="text-xs text-muted mt-1">{player.totalPoints} 分</p>
    </div>
  );
}
