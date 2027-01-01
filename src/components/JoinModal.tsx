import React, { useState } from 'react';
import { PLAYER_COLORS, ROOM_OPTIONS } from '../game/constants';
import { isSupabaseConfigured } from '../game/network';

interface JoinModalProps {
  onJoin: (nickname: string, color: string, room: string) => void;
}

export const JoinModal: React.FC<JoinModalProps> = ({ onJoin }) => {
  const savedNick = typeof window !== 'undefined' ? window.localStorage.getItem('netwar_nick') ?? '' : '';
  const [nickname, setNickname] = useState(savedNick);
  const [color, setColor] = useState(PLAYER_COLORS[0]);
  const [room, setRoom] = useState(ROOM_OPTIONS[0].id);
  const [customRoom, setCustomRoom] = useState('');
  const onlineReady = isSupabaseConfigured();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim().slice(0, 18) || `NetAdmin_${Math.floor(Math.random() * 900 + 100)}`;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('netwar_nick', clean);
    }
    const targetRoom = customRoom.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') || room;
    onJoin(clean, color, targetRoom);
  };

  return (
    <div className="modal-backdrop">
      <form className="join-card" onSubmit={submit}>
        <div className="join-logo">NETWAR.IO</div>
        <div className="join-sub">
          Массовая онлайн-игра про защиту и взлом серверов в стиле EVE-NG / Cisco Packet Tracer.
          Вход за 1 секунду — только никнейм!
        </div>

        <div className="field">
          <label>Nickname (Имя администратора)</label>
          <input
            type="text"
            placeholder="Например: CyberAdmin или GhostAS"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={18}
            autoFocus
          />
        </div>

        <div className="field">
          <label>Цвет вашей автономной системы (VLAN / AS)</label>
          <div className="color-swatches">
            {PLAYER_COLORS.map((c) => (
              <button
                type="button"
                key={c}
                className={`swatch ${color === c ? 'active' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <label>Сервер / Регион</label>
          <select value={room} onChange={(e) => setRoom(e.target.value)}>
            {ROOM_OPTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Приватный код комнаты (опционально)</label>
          <input
            type="text"
            placeholder="Оставьте пустым для общего сервера"
            value={customRoom}
            onChange={(e) => setCustomRoom(e.target.value)}
            maxLength={24}
          />
        </div>

        <button className="join-btn" type="submit">
          JOIN NETWORK →
        </button>

        <div className="join-footer">
          <span style={{ color: onlineReady ? '#34d399' : '#fdba74' }}>
            {onlineReady ? '● Supabase Realtime LIVE' : '● Demo AI Arena (нет ключей Supabase)'}
          </span>
          <span>v1.0 • Vercel</span>
        </div>
      </form>
    </div>
  );
};
