import React from 'react';
import { Trophy } from 'lucide-react';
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
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <Trophy size={12} color="#facc15" /> TOP AS
        </span>
        <span style={{ color: '#64748b', fontSize: 10 }}>{players.length} total</span>
      </div>
      {sorted.map((p, idx) => (
        <div
          key={p.id}
          className={`lb-row ${p.id === localPlayerId ? 'me' : ''}`}
          onClick={() => onSelectPlayer(p.id)}
          title={`Перелететь к AS${p.asn} (${p.subnet})`}
        >
          <span style={{ color: idx === 0 ? '#facc15' : '#64748b', fontFamily: 'var(--font-mono)', fontSize: 10 }}>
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
  );
};
