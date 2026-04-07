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
        <div className="h-6 bg-card-border/40 rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-card-border/40 rounded-xl" />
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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">附加赛暂无数据</p>
        <p className="text-muted text-sm mt-1">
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
        <h2 className="text-xl font-bold text-foreground">附加赛</h2>
        <span className="text-sm text-muted">{matches.length} 场比赛</span>
      </div>

      {/* Info card */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-warning flex items-start gap-3">
        <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
        </svg>
        <p>
          附加赛由瑞士轮积分榜中排名在直接晋级线之后的选手参加，胜者将获得淘汰赛资格。
        </p>
      </div>

      {roundNums.map((round) => (
        <div key={round}>
          {roundNums.length > 1 && (
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-warning/10 text-warning text-xs font-bold flex items-center justify-center">
                {round}
              </span>
              第{round}回合
            </h3>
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
                    className="bg-card-bg border border-card-border rounded-xl overflow-hidden shadow-sm"
                  >
                    {/* Player A */}
                    <div
                      className={`flex items-center justify-between p-4 border-b border-card-border/50 ${
                        aWon ? "bg-green-50" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {aWon && (
                          <span className="w-5 h-5 rounded-full bg-success text-white text-[10px] font-bold flex items-center justify-center">
                            W
                          </span>
                        )}
                        <span
                          className={`font-medium ${
                            aWon
                              ? "text-success font-bold"
                              : bWon
                                ? "text-muted"
                                : "text-foreground"
                          }`}
                        >
                          {match.playerA.nickname}
                        </span>
                      </div>
                      <span
                        className={`text-xl font-bold ${
                          aWon ? "text-success" : "text-muted"
                        }`}
                      >
                        {isCompleted ? match.scoreA : "-"}
                      </span>
                    </div>

                    {/* Player B */}
                    <div
                      className={`flex items-center justify-between p-4 ${
                        bWon ? "bg-green-50" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {bWon && (
                          <span className="w-5 h-5 rounded-full bg-success text-white text-[10px] font-bold flex items-center justify-center">
                            W
                          </span>
                        )}
                        <span
                          className={`font-medium ${
                            bWon
                              ? "text-success font-bold"
                              : aWon
                                ? "text-muted"
                                : "text-foreground"
                          }`}
                        >
                          {match.playerB.nickname}
                        </span>
                      </div>
                      <span
                        className={`text-xl font-bold ${
                          bWon ? "text-success" : "text-muted"
                        }`}
                      >
                        {isCompleted ? match.scoreB : "-"}
                      </span>
                    </div>

                    {/* Footer */}
                    {isCompleted && match.winnerId && (
                      <div className="bg-green-50 border-t border-green-200 px-4 py-2 text-xs text-success text-center font-medium">
                        {match.winner?.nickname || "胜者"} 晋级淘汰赛
                      </div>
                    )}
                    {!isCompleted && (
                      <div className="bg-gray-50 border-t border-card-border px-4 py-2 text-xs text-muted text-center">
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
