import React, { useState } from 'react';
import { PLAYER_COLORS, ROOM_OPTIONS } from '../game/constants';
import { isSupabaseConfigured } from '../game/network';

interface JoinModalProps {
  onJoin: (nickname: string, color: string, room: string) => void;
}

export const JoinModal: React.FC<JoinModalProps> = ({ onJoin }) => {
  const savedNick = typeof window !== 'undefined' ? window.localStorage.getItem('netwar_nick') ?? '' : '';
  const urlRoom =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('room') ?? '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '')
          .slice(0, 24)
      : '';
  const [nickname, setNickname] = useState(savedNick);
  const [color, setColor] = useState('#0055cc');
  const [room, setRoom] = useState(ROOM_OPTIONS.some((r) => r.id === urlRoom) ? urlRoom : ROOM_OPTIONS[0].id);
  const [customRoom, setCustomRoom] = useState(
    urlRoom && !ROOM_OPTIONS.some((r) => r.id === urlRoom) ? urlRoom : ''
  );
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
        <div className="win-titlebar">
          <span>Enter Network Credentials — NetWar 2000</span>
          <span className="win-titlebar-btn" aria-hidden="true">×</span>
        </div>

        <div className="join-body">
          <div className="join-header-row">
            <img src="/icons/pc-bot.png" alt="Network" />
            <div>
              <div className="join-logo">NetWar.io</div>
              <div className="join-sub">
                Многопользовательский симулятор защиты и атаки серверов в стиле Cisco Packet Tracer / Windows 98.
                Введите никнейм и нажмите <b>OK</b>.
              </div>
            </div>
          </div>

          <div className="field">
            <label>User name (Никнейм):</label>
            <input
              type="text"
              placeholder="Например: SysAdmin98"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={18}
              autoFocus
            />
          </div>

          <div className="field">
            <label>Workgroup / VLAN Color:</label>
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
            <label>Server / Domain:</label>
            <select value={room} onChange={(e) => setRoom(e.target.value)}>
              {ROOM_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Private Room Code (необязательно):</label>
            <input
              type="text"
              placeholder="Оставьте пустым для общего сервера"
              value={customRoom}
              onChange={(e) => setCustomRoom(e.target.value)}
              maxLength={24}
            />
          </div>

          <button className="join-btn" type="submit">
            OK — Connect to Network
          </button>

          <div className="join-footer">
            <span style={{ color: onlineReady ? '#006600' : '#803300', fontWeight: 700 }}>
              {onlineReady ? '● Supabase LIVE' : '● Local AI Arena'}
            </span>
            <span>Build 2000.98</span>
          </div>
        </div>
      </form>
    </div>
  );
};
