import React from 'react';
import { Activity, DollarSign, Image as ImageIcon, Radio, Shield, Sword, Users, Volume2, VolumeX } from 'lucide-react';
import { RealtimeMode } from '../game/network';
import { PlayerAS } from '../game/types';

interface TopBarProps {
  me: PlayerAS | null;
  onlineCount: number;
  totalPlayers: number;
  mode: RealtimeMode;
  muted: boolean;
  onToggleMute: () => void;
  onOpenIcons: () => void;
  onFocusMine: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  me,
  onlineCount,
  totalPlayers,
  mode,
  muted,
  onToggleMute,
  onOpenIcons,
  onFocusMine,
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
            <DollarSign size={12} />
            {Math.floor(me.credits)}
          </div>
          <div className="stat-pill income" title="Доход в секунду">
            <Activity size={12} />+{me.incomePerSec}/s
          </div>
          <div className="stat-pill" title="Сила атаки">
            <Sword size={12} color="#a40000" />
            {me.attackPower}
          </div>
          <div className="stat-pill" title="Рейтинг защиты">
            <Shield size={12} color="#006600" />
            {me.defenseRating}
          </div>
        </div>
      )}

      <div className="topbar-right">
        <div
          className={`stat-pill ${mode === 'online' ? 'online' : 'local'}`}
          title={
            mode === 'online'
              ? 'Подключено через Supabase Realtime'
              : 'Локальная AI-арена'
          }
        >
          <Radio size={12} />
          {mode === 'online' ? `LIVE • ${onlineCount}` : 'AI ARENA'}
        </div>
        <div className="stat-pill" title="Всего сетей (игроки + боты)">
          <Users size={12} color="#333" />
          {totalPlayers}
        </div>
        <button className="icon-btn" onClick={onOpenIcons} title="Реестр иконок">
          <ImageIcon size={13} />
          <span>Icons</span>
        </button>
        <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Включить звук' : 'Выключить звук'}>
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        </button>
      </div>
    </header>
  );
};
