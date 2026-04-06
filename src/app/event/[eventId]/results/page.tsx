"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Player {
  id: string;
  nickname: string;
  gameId: string;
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

const medalConfig: Record<number, { icon: string; color: string; bg: string; label: string }> = {
  1: { icon: "🥇", color: "text-tier1", bg: "from-tier1/20 to-tier1/5 border-tier1/30", label: "冠军" },
  2: { icon: "🥈", color: "text-gray-300", bg: "from-gray-300/20 to-gray-300/5 border-gray-400/30", label: "亚军" },
  3: { icon: "🥉", color: "text-orange-400", bg: "from-orange-400/20 to-orange-400/5 border-orange-400/30", label: "季军" },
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
        // Sort by finalRank if available, otherwise by totalPoints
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
        <div className="h-40 bg-card-bg rounded-xl" />
        <div className="flex gap-4 justify-center">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 w-40 bg-card-bg rounded-xl" />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 bg-card-bg rounded" />
          ))}
        </div>
      </div>
    );
  }

  const hasResults = players.some((p) => p.finalRank !== null);

  if (players.length === 0 || !hasResults) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">🏅</div>
        <p className="text-gray-400 text-lg">最终排名暂未公布</p>
        <p className="text-gray-500 text-sm mt-2">
          赛事结束后将在此显示最终排名
        </p>
      </div>
    );
  }

  const top3 = players.filter((p) => p.finalRank !== null && p.finalRank <= 3);
  const champion = top3.find((p) => p.finalRank === 1);
  const allRanked = players.filter((p) => p.finalRank !== null);

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-center">最终排名</h2>

      {/* Champion Showcase */}
      {champion && (
        <div className="relative bg-gradient-to-br from-tier1/10 via-card-bg to-tier1/5 border border-tier1/20 rounded-2xl p-8 text-center overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(251,191,36,0.08),transparent_70%)]" />
          <div className="relative">
            <div className="text-5xl mb-3">🏆</div>
            <p className="text-3xl font-extrabold text-tier1 mb-1">
              {champion.nickname}
            </p>
            <p className="text-sm text-gray-400 mb-4">冠军</p>
            <div className="flex items-center justify-center gap-6 text-sm">
              <div>
                <span className="text-gray-500">积分</span>
                <p className="text-white font-bold text-lg">
                  {champion.totalPoints}
                </p>
              </div>
              <div className="h-8 w-px bg-card-border" />
              <div>
                <span className="text-gray-500">战绩</span>
                <p className="text-white font-bold text-lg">
                  {champion.wins}胜 {champion.draws}平 {champion.losses}负
                </p>
              </div>
              <div className="h-8 w-px bg-card-border" />
              <div>
                <span className="text-gray-500">净胜球</span>
                <p className="text-white font-bold text-lg">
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
              height="h-32"
            />
          )}
          {/* 1st place */}
          {champion && (
            <PodiumCard
              player={champion}
              medal={medalConfig[1]}
              height="h-40"
            />
          )}
          {/* 3rd place */}
          {top3.find((p) => p.finalRank === 3) && (
            <PodiumCard
              player={top3.find((p) => p.finalRank === 3)!}
              medal={medalConfig[3]}
              height="h-28"
            />
          )}
        </div>
      )}

      {/* Full Ranking Table */}
      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800/50 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left w-16">排名</th>
                <th className="px-4 py-3 text-left">选手</th>
                <th className="px-4 py-3 text-center hidden sm:table-cell">档位</th>
                <th className="px-4 py-3 text-center">赛</th>
                <th className="px-4 py-3 text-center">胜</th>
                <th className="px-4 py-3 text-center">平</th>
                <th className="px-4 py-3 text-center">负</th>
                <th className="px-4 py-3 text-center hidden md:table-cell">净胜球</th>
                <th className="px-4 py-3 text-center">积分</th>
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
                    className={`hover:bg-white/5 transition-colors ${
                      player.finalRank && player.finalRank <= 3
                        ? "bg-tier1/5"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      {medal ? (
                        <span className="text-lg">{medal.icon}</span>
                      ) : (
                        <span className="text-gray-400 font-bold">
                          {player.finalRank}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          medal ? medal.color : "text-white"
                        }`}
                      >
                        {player.nickname}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <span
                        className={`inline-block w-2.5 h-2.5 rounded-full ${tier.dotColor}`}
                      />
                      <span className="ml-1 text-xs text-gray-400">
                        {tier.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-gray-300">
                      {player.played}
                    </td>
                    <td className="px-4 py-3 text-center text-success">
                      {player.wins}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-400">
                      {player.draws}
                    </td>
                    <td className="px-4 py-3 text-center text-danger">
                      {player.losses}
                    </td>
                    <td className="px-4 py-3 text-center hidden md:table-cell">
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
                    <td className="px-4 py-3 text-center font-bold text-white">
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
  height,
}: {
  player: Player;
  medal: { icon: string; color: string; bg: string; label: string };
  height: string;
}) {
  return (
    <div
      className={`w-28 sm:w-36 ${height} bg-gradient-to-b ${medal.bg} border rounded-t-xl flex flex-col items-center justify-end p-3 transition-all`}
    >
      <span className="text-2xl mb-1">{medal.icon}</span>
      <p className={`font-bold text-sm text-center truncate w-full ${medal.color}`}>
        {player.nickname}
      </p>
      <p className="text-xs text-gray-500 mt-0.5">{medal.label}</p>
      <p className="text-xs text-gray-400 mt-1">{player.totalPoints} 分</p>
    </div>
  );
}
