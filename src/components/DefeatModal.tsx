import React from 'react';
import { PlayerAS } from '../game/types';

interface DefeatModalProps {
  me: PlayerAS;
  onRedeploy: () => void;
}

export const DefeatModal: React.FC<DefeatModalProps> = ({ me, onRedeploy }) => {
  return (
    <div className="modal-backdrop">
      <div className="join-card" style={{ maxWidth: 380 }}>
        <div className="win-titlebar" style={{ background: 'linear-gradient(90deg, #800000, #cc0000)' }}>
          <span>CRITICAL STOP — AS{me.asn} PWNED</span>
          <span className="win-titlebar-btn" aria-hidden="true">×</span>
        </div>
        <div className="join-body">
          <div style={{ fontSize: 13, fontWeight: 700, color: '#800000', marginBottom: 6 }}>
            Ваша автономная система AS{me.asn} полностью выведена из строя!
          </div>
          <div style={{ fontSize: 11.5, color: '#000', lineHeight: 1.4, marginBottom: 10 }}>
            Все критические маршрутизаторы и доходные серверы оказались недоступны.
            <br />
            Атакующий: <b>{me.defeatedBy ?? 'Неизвестно'}</b>
          </div>
          <div className="insp-meta" style={{ marginBottom: 12 }}>
            <div><b>Score:</b> {Math.floor(me.score)}</div>
            <div><b>Kills:</b> {me.kills}</div>
            <div><b>Blocks/ACL:</b> {me.blocks}</div>
            <div><b>Subnet:</b> {me.subnet}</div>
          </div>
          <button className="join-btn" onClick={onRedeploy}>
            Restart — Deploy New AS
          </button>
        </div>
      </div>
    </div>
  );
};
