import React from 'react';
import { Activity, DollarSign, Image as ImageIcon, Radio, Shield, Sword, Users, Volume2, VolumeX, Wifi } from 'lucide-react';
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
          <Wifi size={16} color="#38bdf8" />
          <span>NetWar.io</span>
          <span className="brand-badge">EVE-NG</span>
        </div>
        {me && (
          <button className="icon-btn" onClick={onFocusMine} title="Центрировать на моём AS">
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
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
            <DollarSign size={13} />
            {Math.floor(me.credits)}
          </div>
          <div className="stat-pill income" title="Доход в секунду">
            <Activity size={13} />+{me.incomePerSec}/s
          </div>
          <div className="stat-pill" title="Сила атаки">
            <Sword size={13} color="#f87171" />
            {me.attackPower}
          </div>
          <div className="stat-pill" title="Рейтинг защиты">
            <Shield size={13} color="#34d399" />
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
              : 'Локальный режим с AI-ботами (добавьте env переменные Supabase для глобального онлайна)'
          }
        >
          <Radio size={12} />
          {mode === 'online' ? `LIVE • ${onlineCount}` : 'AI ARENA'}
        </div>
        <div className="stat-pill" title="Всего AS на карте (игроки + боты)">
          <Users size={12} color="#94a3b8" />
          {totalPlayers}
        </div>
        <button className="icon-btn" onClick={onOpenIcons} title="Статус PNG-иконок">
          <ImageIcon size={14} />
          <span>Иконки</span>
        </button>
        <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Включить звук' : 'Выключить звук'}>
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
      </div>
    </header>
  );
};
