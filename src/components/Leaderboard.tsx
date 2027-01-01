import React from 'react';
import { PlayerAS } from '../game/types';

interface LeaderboardProps {
  players: PlayerAS[];
  localPlayerId: string;
  onSelectPlayer: (playerId: string) => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({ players, localPlayerId, onSelectPlayer }) => {
  const sorted = [...players].sort((a, b) => b.score - a.score).slice(0, 7);

  return (
    <div className="leaderboard">
      <div className="lb-title">
        <span>Top Networks (AS)</span>
        <span style={{ fontWeight: 400, fontSize: 10 }}>{players.length}</span>
      </div>
      <div className="lb-list">
        {sorted.map((p, idx) => (
          <div
            key={p.id}
            className={`lb-row ${p.id === localPlayerId ? 'me' : ''}`}
            onClick={() => onSelectPlayer(p.id)}
            title={`Перейти к AS${p.asn} (${p.subnet})`}
          >
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700 }}>
              {idx + 1}.
            </span>
            <span className="lb-dot" style={{ background: p.color }} />
            <span className="lb-nick">
              {p.nickname}
              {p.isBot ? ' [AI]' : ''}
            </span>
            <span className="lb-score">{Math.floor(p.score)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
