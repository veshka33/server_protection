import React from 'react';
import { RealtimeMode } from '../game/network';
import { PlayerAS } from '../game/types';
import { RetroIcon } from './RetroIcon';

interface TopBarProps {
  me: PlayerAS | null;
  onlineCount: number;
  totalPlayers: number;
  mode: RealtimeMode;
  room: string;
  muted: boolean;
  onToggleMute: () => void;
  onOpenIcons: () => void;
  onFocusMine: () => void;
  onCopyRoomLink: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  me,
  onlineCount,
  totalPlayers,
  mode,
  room,
  muted,
  onToggleMute,
  onOpenIcons,
  onFocusMine,
  onCopyRoomLink,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <img src="/icons/packet-file.png" alt="NetWar" style={{ width: 20, height: 20, imageRendering: 'pixelated' }} />
          <span>NetWar.io</span>
          <span className="brand-badge">WIN98</span>
        </div>
        {me && (
          <button className="icon-btn" onClick={onFocusMine} title="Перейти к моей подсети">
            <span
              style={{
                width: 9,
                height: 9,
                border: '1px solid #000',
                background: me.color,
                display: 'inline-block',
              }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
              AS{me.asn} • {me.nickname}
            </span>
          </button>
        )}
      </div>

      {me && (
        <div className="topbar-center">
          <div className="stat-pill money" title="Кредиты">
            <RetroIcon name="dollar" size={14} />
            {Math.floor(me.credits)}
          </div>
          <div className="stat-pill income" title="Доход в секунду">
            <RetroIcon name="activity" size={14} />+{me.incomePerSec}/s
          </div>
          <div className="stat-pill" title="Сила атаки">
            <RetroIcon name="sword" size={14} />
            {me.attackPower}
          </div>
          <div className="stat-pill" title="Рейтинг защиты">
            <RetroIcon name="shield" size={14} />
            {me.defenseRating}
          </div>
        </div>
      )}

      <div className="topbar-right">
        <button
          className="icon-btn"
          onClick={onCopyRoomLink}
          title={`Комната: ${room} — нажмите, чтобы скопировать ссылку-приглашение`}
        >
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>#{room}</span>
        </button>
        <div
          className={`stat-pill ${mode === 'online' ? 'online' : 'local'}`}
          title={
            mode === 'online'
              ? `Подключено через Supabase Realtime (netwar:${room})`
              : 'Локальная AI-арена'
          }
        >
          <RetroIcon name="radio" size={14} />
          {mode === 'online' ? `LIVE • ${onlineCount}` : 'AI ARENA'}
        </div>
        <div className="stat-pill" title="Всего сетей (игроки + боты)">
          <RetroIcon name="users" size={14} />
          {totalPlayers}
        </div>
        <button className="icon-btn" onClick={onOpenIcons} title="Реестр иконок">
          <RetroIcon name="images" size={14} />
          <span>Icons</span>
        </button>
        <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Включить звук' : 'Выключить звук'}>
          <RetroIcon name={muted ? 'mute' : 'volume'} size={14} />
        </button>
      </div>
    </header>
  );
};
