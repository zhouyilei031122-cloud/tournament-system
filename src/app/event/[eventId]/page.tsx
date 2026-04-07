"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface EventDetail {
  id: string;
  name: string;
  type: string;
  category: string;
  coverImage: string | null;
  description: string | null;
  playerCount: number;
  swissRounds: number;
  status: string;
  currentPhase: string | null;
  config: {
    directQualifyCount: number;
    playoffCount: number;
    winPoints: number;
    drawPoints: number;
    lossPoints: number;
  } | null;
  _count: { players: number; matches: number };
}

interface PlayerInfo {
  id: string;
  nickname: string;
  tier: number;
  gameId: string;
  avatar: string | null;
}

interface MatchInfo {
  id: string;
  round: number;
  matchOrder: number;
  phase: string;
  playerA: PlayerInfo;
  playerB: PlayerInfo;
  scoreA: number | null;
  scoreB: number | null;
  status: string;
  winnerId: string | null;
  winner: { id: string; nickname: string } | null;
}

const statusMap: Record<string, { label: string; className: string }> = {
  not_started: {
    label: "未开始",
    className: "bg-gray-100 text-gray-600",
  },
  registration: {
    label: "报名中",
    className: "bg-blue-50 text-primary",
  },
  draw_complete: {
    label: "已抽签",
    className: "bg-purple-50 text-tier2",
  },
  in_progress: {
    label: "进行中",
    className: "bg-green-50 text-success",
  },
  playoff: {
    label: "附加赛",
    className: "bg-amber-50 text-warning",
  },
  knockout: {
    label: "淘汰赛",
    className: "bg-orange-50 text-orange-600",
  },
  finished: {
    label: "已结束",
    className: "bg-gray-100 text-gray-500",
  },
};

const typeMap: Record<string, string> = {
  pc: "端游",
  mobile: "手游",
  other: "其他",
};

const phaseMap: Record<string, string> = {
  swiss_round_1: "瑞士轮 第1轮",
  swiss_round_2: "瑞士轮 第2轮",
  swiss_round_3: "瑞士轮 第3轮",
  swiss_round_4: "瑞士轮 第4轮",
  swiss_round_5: "瑞士轮 第5轮",
  swiss_round_6: "瑞士轮 第6轮",
  swiss_round_7: "瑞士轮 第7轮",
  swiss_round_8: "瑞士轮 第8轮",
  playoff: "附加赛阶段",
  knockout: "淘汰赛阶段",
  finished: "赛事已结束",
};

const categoryMap: Record<string, { label: string; className: string }> = {
  playoff: { label: "附加赛", className: "bg-amber-50 text-amber-700 border border-amber-200" },
  knockout: { label: "淘汰赛", className: "bg-orange-50 text-orange-700 border border-orange-200" },
};

const tierLabel: Record<number, string> = {
  1: "1档",
  2: "2档",
  3: "3档",
  4: "4档",
};

const tierClass: Record<number, string> = {
  1: "bg-amber-50 text-tier1 border border-amber-200",
  2: "bg-purple-50 text-tier2 border border-purple-200",
  3: "bg-emerald-50 text-tier3 border border-emerald-200",
  4: "bg-gray-100 text-tier4 border border-gray-200",
};

const quickLinks = [
  {
    label: "选手一览",
    desc: "查看全部参赛选手",
    path: "players",
    iconBg: "bg-blue-50 text-primary",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-1.053M18 10.5a3 3 0 11-6 0 3 3 0 016 0zm-9-3a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: "积分榜",
    desc: "瑞士轮积分排名",
    path: "standings",
    iconBg: "bg-green-50 text-success",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 4.5h14.25M3 9h9.75M3 13.5h9.75m4.5-4.5v12m0 0l-3.75-3.75M17.25 21L21 17.25" />
      </svg>
    ),
  },
  {
    label: "瑞士轮赛程",
    desc: "各轮比赛安排与结果",
    path: "league",
    iconBg: "bg-purple-50 text-tier2",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
      </svg>
    ),
  },
  {
    label: "抽签结果",
    desc: "赛前对阵抽签",
    path: "draw",
    iconBg: "bg-amber-50 text-warning",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 00-3.7-3.7 48.678 48.678 0 00-7.324 0 4.006 4.006 0 00-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3l-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 003.7 3.7 48.656 48.656 0 007.324 0 4.006 4.006 0 003.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3l-3 3" />
      </svg>
    ),
  },
  {
    label: "淘汰赛",
    desc: "淘汰赛对阵图",
    path: "bracket",
    iconBg: "bg-red-50 text-danger",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-4.5A3.375 3.375 0 0013.125 10.875h-.75a.375.375 0 01-.375-.375V7.5a3 3 0 00-6 0v3a.375.375 0 01-.375.375h-.75A3.375 3.375 0 001.5 14.25v4.5" />
      </svg>
    ),
  },
  {
    label: "最终排名",
    desc: "赛事最终成绩",
    path: "results",
    iconBg: "bg-yellow-50 text-tier1",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
      </svg>
    ),
  },
];

function getRoundName(round: number, maxRound: number): string {
  const fromEnd = maxRound - round;
  if (fromEnd === 0) return "决赛";
  if (fromEnd === 1) return "半决赛";
  if (fromEnd === 2) return "八强";
  if (fromEnd === 3) return "十六强";
  return `第${round}轮`;
}

export default function EventIntroPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/events/${eventId}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        setEvent(data);
        // For playoff/knockout events, fetch matches immediately
        const cat = data.category || "swiss";
        if (cat === "playoff" || cat === "knockout") {
          setMatchesLoading(true);
          fetch(`/api/events/${eventId}/matches?phase=${cat}`)
            .then((res) => {
              if (!res.ok) throw new Error();
              return res.json();
            })
            .then((matchData: MatchInfo[]) => setMatches(matchData))
            .catch(() => {})
            .finally(() => setMatchesLoading(false));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-48 bg-card-border/40 rounded-xl" />
        <div className="h-6 bg-card-border/40 rounded w-1/3" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-card-border/40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="text-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
        </div>
        <p className="text-foreground font-medium text-lg">赛事不存在或加载失败</p>
        <p className="text-muted text-sm mt-1">请检查链接是否正确</p>
      </div>
    );
  }

  const category = event.category || "swiss";

  // Playoff / Knockout: simplified bracket view
  if (category === "playoff" || category === "knockout") {
    return (
      <PlayoffKnockoutView
        event={event}
        category={category}
        matches={matches}
        matchesLoading={matchesLoading}
      />
    );
  }

  // Swiss: existing full design
  return <SwissView event={event} eventId={eventId} />;
}

/* ─── Playoff / Knockout View ──────────────────────────────────────────────── */

function PlayoffKnockoutView({
  event,
  category,
  matches,
  matchesLoading,
}: {
  event: EventDetail;
  category: string;
  matches: MatchInfo[];
  matchesLoading: boolean;
}) {
  const st = statusMap[event.status] || { label: event.status, className: "bg-gray-100 text-gray-600" };
  const cat = categoryMap[category] || categoryMap.playoff;

  // Separate regular matches from 3rd/4th place match
  const regularMatches = matches.filter((m) => m.matchOrder >= 0);
  const thirdPlaceMatch = matches.find((m) => m.matchOrder === -1);

  const roundMap: Record<number, MatchInfo[]> = {};
  for (const m of regularMatches) {
    if (!roundMap[m.round]) roundMap[m.round] = [];
    roundMap[m.round].push(m);
  }
  const roundNums = Object.keys(roundMap).map(Number).sort((a, b) => a - b);
  const maxRound = roundNums.length > 0 ? roundNums[roundNums.length - 1] : 1;
  const completedCount = matches.filter((m) => m.status === "completed").length;
  const pendingCount = matches.length - completedCount;

  // Find champion from regular matches only
  const finalRoundMatches = roundMap[maxRound] || [];
  const finalMatch = finalRoundMatches[0];
  const champion = finalMatch?.status === "completed" && finalMatch.winnerId
    ? (finalMatch.winnerId === finalMatch.playerA.id ? finalMatch.playerA.nickname : finalMatch.playerB.nickname)
    : null;

  return (
    <div className="space-y-6">
      {/* Champion banner */}
      {champion && (
        <div className="bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border-2 border-amber-300 rounded-2xl p-6 text-center shadow-sm">
          <div className="text-4xl mb-2">🏆</div>
          <p className="text-xl font-black text-amber-700">恭喜 {champion} 夺冠！</p>
        </div>
      )}

      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-3">
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${cat.className}`}>{cat.label}</span>
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${st.className}`}>{st.label}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{event.name}</h1>
        {matches.length > 0 && (
          <p className="text-sm text-muted mt-2">
            共 {matches.length} 场比赛
            {completedCount > 0 && <span className="ml-2 text-success">{completedCount} 场已完成</span>}
            {pendingCount > 0 && <span className="ml-2 text-warning">{pendingCount} 场待比赛</span>}
          </p>
        )}
      </div>

      {matchesLoading && (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 bg-card-border/40 rounded-xl" />
            ))}
          </div>
        </div>
      )}

      {!matchesLoading && matches.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" /></svg>
          </div>
          <p className="text-foreground font-medium text-lg">{category === "playoff" ? "附加赛暂无比赛" : "淘汰赛暂无比赛"}</p>
          <p className="text-muted text-sm mt-1">比赛安排就绪后将显示在此处</p>
        </div>
      )}

      {/* Playoff: card grid (unchanged) */}
      {!matchesLoading && matches.length > 0 && category === "playoff" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.sort((a, b) => a.round - b.round || a.matchOrder - b.matchOrder).map((match, idx) => (
            <MatchCard key={match.id} match={match} index={idx + 1} isPlayoff={true} />
          ))}
        </div>
      )}

      {/* Knockout: bracket tree */}
      {!matchesLoading && matches.length > 0 && category === "knockout" && (
        <KnockoutBracket roundMap={roundMap} roundNums={roundNums} maxRound={maxRound} thirdPlaceMatch={thirdPlaceMatch} />
      )}
    </div>
  );
}

/* ─── Knockout Bracket Tree ────────────────────────────────────────────────── */

function KnockoutBracket({
  roundMap,
  roundNums,
  maxRound,
  thirdPlaceMatch,
}: {
  roundMap: Record<number, MatchInfo[]>;
  roundNums: number[];
  maxRound: number;
  thirdPlaceMatch?: MatchInfo | null;
}) {
  // Sort all rounds by matchOrder
  const sorted: Record<number, MatchInfo[]> = {};
  for (const r of roundNums) {
    sorted[r] = [...(roundMap[r] || [])].sort((a, b) => a.matchOrder - b.matchOrder);
  }

  const totalRounds = roundNums.length;
  const r1Count = sorted[roundNums[0]]?.length || 0;

  // Split into left and right halves
  function splitHalf(round: number, half: "left" | "right"): MatchInfo[] {
    const all = sorted[round] || [];
    const halfSize = Math.ceil(all.length / 2);
    return half === "left" ? all.slice(0, halfSize) : all.slice(halfSize);
  }

  // Determine if we can do the full bracket layout (need at least 2 rounds and ≥4 R1 matches)
  const canBracket = totalRounds >= 2 && r1Count >= 4;

  // For mobile or small brackets, use stacked view
  if (!canBracket) {
    return (
      <div className="space-y-6">
        {roundNums.map((round) => (
          <div key={round}>
            <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-3">
              {getRoundName(round, maxRound)}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sorted[round].map((m, i) => (
                <BracketMatchCard key={m.id} match={m} label={`第${i + 1}场`} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Build round columns for each half
  // Left half rounds go left→right: R1, R2, ...
  // Right half rounds go right→left: R1, R2, ...
  const leftRounds = roundNums.slice(0, -1); // All except final
  const finalRound = roundNums[roundNums.length - 1];

  return (
    <div className="space-y-4">
      {/* Round labels */}
      <div className="hidden md:flex items-center justify-center">
        <div className="flex items-center gap-0 w-full max-w-6xl">
          {leftRounds.map((r) => (
            <div key={`lbl-l-${r}`} className="flex-1 text-center text-xs font-semibold text-muted uppercase tracking-wider">
              {getRoundName(r, maxRound)}
            </div>
          ))}
          <div className="flex-1 text-center text-xs font-bold text-amber-600 uppercase tracking-wider">
            决赛
          </div>
          {[...leftRounds].reverse().map((r) => (
            <div key={`lbl-r-${r}`} className="flex-1 text-center text-xs font-semibold text-muted uppercase tracking-wider">
              {getRoundName(r, maxRound)}
            </div>
          ))}
        </div>
      </div>

      {/* Desktop bracket */}
      <div className="hidden md:flex items-stretch justify-center overflow-x-auto pb-4">
        <div className="flex items-stretch gap-0 min-w-[900px] w-full max-w-6xl">
          {/* Left half columns (R1 → Semi) */}
          {leftRounds.map((round) => {
            const ms = splitHalf(round, "left");
            return (
              <BracketColumn key={`left-${round}`} matches={ms} round={round} maxRound={maxRound} side="left" />
            );
          })}

          {/* Center: Trophy + Final */}
          <div className="flex flex-col items-center justify-center px-4 min-w-[180px]">
            {/* Trophy */}
            <svg viewBox="0 0 64 64" className="w-20 h-20 mb-3 drop-shadow-md">
              <path d="M16 8h32v22c0 9-7 17-16 17s-16-8-16-17V8z" fill="#F59E0B" />
              <path d="M16 8h32v4H16z" fill="#D97706" />
              <path d="M16 12H8c0 8 4 12 8 12v-12z" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M48 12h8c0 8-4 12-8 12v-12z" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="26" y="47" width="12" height="4" rx="2" fill="#D97706" />
              <rect x="22" y="51" width="20" height="5" rx="2.5" fill="#B45309" />
              <text x="32" y="30" textAnchor="middle" className="text-[8px] font-bold" fill="white">CHAMPION</text>
            </svg>

            {/* Final match */}
            {sorted[finalRound]?.map((m) => (
              <BracketMatchCard key={m.id} match={m} label="决赛" highlight />
            ))}

            {/* 3rd/4th place match - right below the final */}
            {thirdPlaceMatch && (
              <div className="mt-3">
                <BracketMatchCard match={thirdPlaceMatch} label="三四名决赛" />
              </div>
            )}
          </div>

          {/* Right half columns (Semi → R1), reversed */}
          {[...leftRounds].reverse().map((round) => {
            const ms = splitHalf(round, "right");
            return (
              <BracketColumn key={`right-${round}`} matches={ms} round={round} maxRound={maxRound} side="right" />
            );
          })}
        </div>
      </div>

      {/* Mobile stacked view */}
      <div className="md:hidden space-y-6">
        {/* Trophy on mobile */}
        <div className="flex justify-center">
          <svg viewBox="0 0 64 64" className="w-16 h-16 drop-shadow-md">
            <path d="M16 8h32v22c0 9-7 17-16 17s-16-8-16-17V8z" fill="#F59E0B" />
            <path d="M16 8h32v4H16z" fill="#D97706" />
            <path d="M16 12H8c0 8 4 12 8 12v-12z" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M48 12h8c0 8-4 12-8 12v-12z" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="26" y="47" width="12" height="4" rx="2" fill="#D97706" />
            <rect x="22" y="51" width="20" height="5" rx="2.5" fill="#B45309" />
          </svg>
        </div>
        {[...roundNums].reverse().map((round) => (
          <div key={round}>
            <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-3">
              {getRoundName(round, maxRound)}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sorted[round].map((m, i) => (
                <BracketMatchCard key={m.id} match={m} label={round === finalRound ? "决赛" : `第${i + 1}场`} highlight={round === finalRound} />
              ))}
            </div>
          </div>
        ))}
        {/* 3rd/4th place match - mobile */}
        {thirdPlaceMatch && (
          <div>
            <h3 className="text-sm font-bold text-muted uppercase tracking-wider mb-3">
              三四名决赛
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <BracketMatchCard match={thirdPlaceMatch} label="三四名决赛" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Match Card (for playoff grid view) ───────────────────────────────────── */

function MatchCard({ match, index, isPlayoff }: { match: MatchInfo; index: number; isPlayoff: boolean }) {
  const isCompleted = match.status === "completed";
  const aWon = isCompleted && match.winnerId === match.playerA.id;
  const bWon = isCompleted && match.winnerId === match.playerB.id;
  const isThirdPlace = match.matchOrder === -1;
  return (
    <div className={`bg-card-bg border ${isThirdPlace ? "border-orange-200" : "border-card-border"} rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow`}>
      <div className={`flex items-center justify-between px-4 py-2.5 border-b border-card-border/60 ${isThirdPlace ? "bg-orange-50/60" : "bg-gray-50/60"}`}>
        <span className="text-xs font-semibold text-muted">{isThirdPlace ? "三四名决赛" : `第${index}场`}</span>
        <div className="flex items-center gap-2">
          {isPlayoff && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 border border-amber-200 font-medium">BO3</span>}
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${isCompleted ? "bg-green-50 text-green-700 border border-green-200" : "bg-gray-100 text-muted border border-gray-200"}`}>
            {isCompleted ? "已完成" : "待比赛"}
          </span>
        </div>
      </div>
      <div className={`flex items-center justify-between px-4 py-3 border-b border-card-border/40 ${aWon ? "border-l-[3px] border-l-blue-500 bg-blue-50/50" : "border-l-[3px] border-l-transparent"}`}>
        <span className={`font-medium text-sm truncate ${aWon ? "text-blue-700 font-bold" : bWon ? "text-gray-400" : "text-gray-800"}`}>{match.playerA.nickname}</span>
        <span className={`text-lg font-bold tabular-nums ml-3 ${aWon ? "text-blue-700" : "text-gray-300"}`}>{isCompleted ? match.scoreA : "-"}</span>
      </div>
      <div className={`flex items-center justify-between px-4 py-3 ${bWon ? "border-l-[3px] border-l-blue-500 bg-blue-50/50" : "border-l-[3px] border-l-transparent"}`}>
        <span className={`font-medium text-sm truncate ${bWon ? "text-blue-700 font-bold" : aWon ? "text-gray-400" : "text-gray-800"}`}>{match.playerB.nickname}</span>
        <span className={`text-lg font-bold tabular-nums ml-3 ${bWon ? "text-blue-700" : "text-gray-300"}`}>{isCompleted ? match.scoreB : "-"}</span>
      </div>
    </div>
  );
}

/* ─── Bracket Column ───────────────────────────────────────────────────────── */

function BracketColumn({
  matches,
  round,
  maxRound,
  side,
}: {
  matches: MatchInfo[];
  round: number;
  maxRound: number;
  side: "left" | "right";
}) {
  return (
    <div className="flex-1 flex flex-col justify-around gap-2 px-1 min-w-[160px] relative">
      {matches.map((m, i) => (
        <div key={m.id} className="flex items-center">
          {/* Connector line from previous round (right side for left bracket) */}
          {side === "left" && round > 1 && (
            <div className="w-3 border-t-2 border-gray-300 shrink-0" />
          )}

          <div className="flex-1">
            <BracketMatchCard match={m} label={`${getRoundName(round, maxRound)} ${i + 1}`} compact />
          </div>

          {/* Connector line to next round */}
          {side === "left" && (
            <div className="w-3 border-t-2 border-gray-300 shrink-0" />
          )}
          {side === "right" && (
            <div className="w-3 border-t-2 border-gray-300 shrink-0" />
          )}
          {side === "right" && round > 1 && (
            <div className="w-3 border-t-2 border-gray-300 shrink-0" />
          )}
        </div>
      ))}

      {/* Vertical connecting lines between pairs */}
      {matches.length > 1 && (
        <div className="absolute inset-0 pointer-events-none">
          {Array.from({ length: Math.floor(matches.length / 2) }).map((_, idx) => {
            const topPct = ((idx * 2 + 0.5) / matches.length) * 100;
            const bottomPct = ((idx * 2 + 1.5) / matches.length) * 100;
            const xPos = side === "left" ? "calc(100% - 4px)" : "4px";
            return (
              <div
                key={idx}
                className="absolute border-gray-300"
                style={{
                  top: `${topPct}%`,
                  height: `${bottomPct - topPct}%`,
                  [side === "left" ? "right" : "left"]: "0px",
                  width: "2px",
                  backgroundColor: "#D1D5DB",
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── Bracket Match Card (compact) ─────────────────────────────────────────── */

function BracketMatchCard({
  match,
  label,
  compact,
  highlight,
}: {
  match: MatchInfo;
  label: string;
  compact?: boolean;
  highlight?: boolean;
}) {
  const isCompleted = match.status === "completed";
  const aWon = isCompleted && match.winnerId === match.playerA.id;
  const bWon = isCompleted && match.winnerId === match.playerB.id;

  return (
    <div className={`rounded-lg border overflow-hidden text-xs shadow-sm ${
      highlight ? "border-amber-300 shadow-amber-100" : "border-gray-200"
    } ${compact ? "" : "w-full"}`}>
      {/* Header */}
      {!compact && (
        <div className={`px-2.5 py-1 flex items-center justify-between ${
          highlight ? "bg-amber-50 border-b border-amber-200" : "bg-gray-50 border-b border-gray-200"
        }`}>
          <span className={`font-semibold ${highlight ? "text-amber-700" : "text-muted"}`}>{label}</span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
            isCompleted ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
          }`}>
            {isCompleted ? "已结束" : "待比赛"}
          </span>
        </div>
      )}

      {/* Player A */}
      <div className={`flex items-center justify-between px-2.5 py-1.5 border-b border-gray-100 ${
        aWon ? "bg-blue-50" : bWon ? "bg-gray-50/60" : "bg-white"
      }`}>
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {aWon && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />}
          <span className={`truncate ${aWon ? "font-bold text-blue-700" : bWon ? "text-gray-400" : "text-gray-800 font-medium"}`}>
            {match.playerA.nickname}
          </span>
        </div>
        <span className={`font-bold tabular-nums ml-2 ${aWon ? "text-blue-700" : "text-gray-300"}`}>
          {isCompleted ? match.scoreA : "-"}
        </span>
      </div>

      {/* Player B */}
      <div className={`flex items-center justify-between px-2.5 py-1.5 ${
        bWon ? "bg-blue-50" : aWon ? "bg-gray-50/60" : "bg-white"
      }`}>
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {bWon && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />}
          <span className={`truncate ${bWon ? "font-bold text-blue-700" : aWon ? "text-gray-400" : "text-gray-800 font-medium"}`}>
            {match.playerB.nickname}
          </span>
        </div>
        <span className={`font-bold tabular-nums ml-2 ${bWon ? "text-blue-700" : "text-gray-300"}`}>
          {isCompleted ? match.scoreB : "-"}
        </span>
      </div>
    </div>
  );
}

/* ─── Swiss View (original design) ─────────────────────────────────────────── */

function SwissView({ event, eventId }: { event: EventDetail; eventId: string }) {
  const st = statusMap[event.status] || {
    label: event.status,
    className: "bg-gray-100 text-gray-600",
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-card-border">
        {event.coverImage ? (
          <img
            src={event.coverImage}
            alt={event.name}
            className="w-full h-48 sm:h-64 object-cover"
          />
        ) : (
          <div className="w-full h-48 sm:h-64 bg-gradient-to-br from-primary/10 via-primary-light to-card-bg flex items-center justify-center">
            <svg className="w-20 h-20 text-primary/20" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1" fill="none" />
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1" fill="none" />
              <line x1="12" y1="2" x2="12" y2="8" stroke="currentColor" strokeWidth="1" />
              <line x1="12" y1="16" x2="12" y2="22" stroke="currentColor" strokeWidth="1" />
              <line x1="2" y1="12" x2="8" y2="12" stroke="currentColor" strokeWidth="1" />
              <line x1="16" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="1" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-2">
            <span
              className={`text-xs px-2.5 py-1 rounded-full font-medium ${st.className}`}
            >
              {st.label}
            </span>
            <span className="text-xs text-muted px-2 py-0.5 rounded-md bg-gray-100 border border-card-border">
              {typeMap[event.type] || event.type}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {event.name}
          </h1>
        </div>
      </div>

      {/* Description */}
      {event.description && (
        <div className="bg-card-bg border border-card-border rounded-xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
            赛事简介
          </h2>
          <p className="text-foreground leading-relaxed whitespace-pre-wrap">
            {event.description}
          </p>
        </div>
      )}

      {/* Key Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          label="参赛人数"
          value={`${event._count.players}/${event.playerCount}`}
          accent="text-primary"
        />
        <StatCard
          label="瑞士轮轮次"
          value={`${event.swissRounds} 轮`}
          accent="text-tier2"
        />
        <StatCard
          label="当前阶段"
          value={
            event.currentPhase
              ? phaseMap[event.currentPhase] || event.currentPhase
              : "未开始"
          }
          accent="text-tier3"
        />
        <StatCard
          label="赛事状态"
          value={st.label}
          accent="text-tier1"
        />
      </div>

      {/* Config Info */}
      {event.config && (
        <div className="bg-card-bg border border-card-border rounded-xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            赛事规则
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 text-sm">
            <RuleItem label="胜场积分" value={`${event.config.winPoints} 分`} />
            <RuleItem label="平场积分" value={`${event.config.drawPoints} 分`} />
            <RuleItem label="负场积分" value={`${event.config.lossPoints} 分`} />
            <RuleItem
              label="直接晋级"
              value={`前 ${event.config.directQualifyCount} 名`}
            />
            <RuleItem
              label="附加赛名额"
              value={`第 ${event.config.directQualifyCount + 1}-${event.config.directQualifyCount + event.config.playoffCount} 名`}
            />
          </div>
        </div>
      )}

      {/* Quick Navigation */}
      <div>
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
          快速导航
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {quickLinks.map((link) => (
            <Link
              key={link.path}
              href={`/event/${eventId}/${link.path}`}
              className="group flex items-center gap-3 bg-card-bg border border-card-border rounded-xl p-4 hover:border-primary/40 hover:shadow-md transition-all shadow-sm"
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${link.iconBg}`}
              >
                {link.icon}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm text-foreground group-hover:text-primary transition-colors">
                  {link.label}
                </p>
                <p className="text-xs text-muted truncate">{link.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Shared Components ────────────────────────────────────────────────────── */

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="bg-card-bg border border-card-border rounded-xl p-4 shadow-sm">
      <p className="text-xs text-muted font-medium mb-1">{label}</p>
      <p className={`text-lg font-bold ${accent}`}>{value}</p>
    </div>
  );
}

function RuleItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-muted">{label}：</span>
      <span className="text-foreground font-medium">{value}</span>
    </div>
  );
}
