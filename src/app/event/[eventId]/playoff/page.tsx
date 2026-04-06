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
  matchOrder: number;
  playerA: PlayerInfo;
  playerB: PlayerInfo;
  scoreA: number | null;
  scoreB: number | null;
  status: string;
  winnerId: string | null;
  winner: { id: string; nickname: string } | null;
}

export default function PlayoffPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/events/${eventId}/matches?phase=playoff`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: MatchInfo[]) => {
        setMatches(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-card-bg rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-card-bg rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">⚔️</div>
        <p className="text-gray-400 text-lg">附加赛暂无数据</p>
        <p className="text-gray-500 text-sm mt-2">
          瑞士轮结束后，排名在晋级线边缘的选手将进入附加赛
        </p>
      </div>
    );
  }

  // Group by round
  const roundMap: Record<number, MatchInfo[]> = {};
  for (const m of matches) {
    if (!roundMap[m.round]) roundMap[m.round] = [];
    roundMap[m.round].push(m);
  }
  const roundNums = Object.keys(roundMap)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">附加赛</h2>
        <span className="text-sm text-gray-400">{matches.length} 场比赛</span>
      </div>

      <div className="bg-card-bg/50 border border-card-border rounded-xl p-4 text-sm text-gray-400">
        <p>
          附加赛由瑞士轮积分榜中排名在直接晋级线之后的选手参加，胜者将获得淘汰赛资格。
        </p>
      </div>

      {roundNums.map((round) => (
        <div key={round}>
          {roundNums.length > 1 && (
            <h3 className="text-lg font-semibold mb-4">第{round}回合</h3>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roundMap[round]
              .sort((a, b) => a.matchOrder - b.matchOrder)
              .map((match) => {
                const isCompleted = match.status === "completed";
                const aWon = match.winnerId === match.playerA.id;
                const bWon = match.winnerId === match.playerB.id;

                return (
                  <div
                    key={match.id}
                    className="bg-card-bg border border-card-border rounded-xl overflow-hidden"
                  >
                    {/* Player A */}
                    <div
                      className={`flex items-center justify-between p-4 border-b border-card-border/50 ${
                        aWon ? "bg-success/5" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {aWon && (
                          <span className="text-success text-xs font-bold">W</span>
                        )}
                        <span
                          className={`font-medium ${
                            aWon
                              ? "text-success"
                              : bWon
                              ? "text-gray-500"
                              : "text-white"
                          }`}
                        >
                          {match.playerA.nickname}
                        </span>
                      </div>
                      <span
                        className={`text-xl font-bold ${
                          aWon ? "text-success" : "text-gray-400"
                        }`}
                      >
                        {isCompleted ? match.scoreA : "-"}
                      </span>
                    </div>

                    {/* Player B */}
                    <div
                      className={`flex items-center justify-between p-4 ${
                        bWon ? "bg-success/5" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {bWon && (
                          <span className="text-success text-xs font-bold">W</span>
                        )}
                        <span
                          className={`font-medium ${
                            bWon
                              ? "text-success"
                              : aWon
                              ? "text-gray-500"
                              : "text-white"
                          }`}
                        >
                          {match.playerB.nickname}
                        </span>
                      </div>
                      <span
                        className={`text-xl font-bold ${
                          bWon ? "text-success" : "text-gray-400"
                        }`}
                      >
                        {isCompleted ? match.scoreB : "-"}
                      </span>
                    </div>

                    {/* Footer */}
                    {isCompleted && match.winnerId && (
                      <div className="bg-success/10 px-4 py-2 text-xs text-success text-center">
                        {match.winner?.nickname || "胜者"} 晋级淘汰赛
                      </div>
                    )}
                    {!isCompleted && (
                      <div className="bg-gray-800/50 px-4 py-2 text-xs text-gray-500 text-center">
                        待进行
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
