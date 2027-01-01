import React from 'react';
import { ATTACK_SPECS } from '../game/constants';
import { DefenseType, IncomingThreat } from '../game/types';
import { RetroIcon } from './RetroIcon';

interface ThreatToastProps {
  threat: IncomingThreat;
  isAsnBlocked: boolean;
  onCounterDefend: (nodeId: string, action: DefenseType) => void;
  onBlockAsn: (asn: number) => void;
  onFocusTarget: (nodeId: string) => void;
  onDismiss: () => void;
}

export const ThreatToast: React.FC<ThreatToastProps> = ({
  threat,
  isAsnBlocked,
  onCounterDefend,
  onBlockAsn,
  onFocusTarget,
  onDismiss,
}) => {
  const spec = ATTACK_SPECS[threat.attackType];
  const primaryAction: DefenseType =
    threat.attackType === 'ddos'
      ? 'scrub'
      : threat.attackType === 'exploit' || threat.attackType === 'sqli'
      ? 'patch'
      : 'firewall-boost';
  const primaryLabel =
    primaryAction === 'scrub' ? 'Scrub ($45)' : primaryAction === 'patch' ? 'Patch' : 'Arm ACL ($55)';

  return (
    <div className="threat-toast">
      <div className="threat-titlebar">
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <RetroIcon name="crosshair" size={13} />
          IDS Alert — {spec.label}
        </span>
        <button className="win-titlebar-btn" onClick={onDismiss}>×</button>
      </div>
      <div className="threat-body">
        <div className="threat-text">
          <b>{threat.attackerName}</b> (AS{threat.attackerAsn}) атакует{' '}
          <button className="threat-link" onClick={() => onFocusTarget(threat.targetNodeId)}>
            {threat.targetLabel}
          </button>
        </div>
        <div className="threat-actions">
          <button
            className="action-btn def"
            onClick={() => {
              onCounterDefend(threat.targetNodeId, primaryAction);
              onDismiss();
            }}
          >
            <span>{primaryLabel}</span>
          </button>
          <button
            className="action-btn"
            onClick={() => {
              onBlockAsn(threat.attackerAsn);
              onDismiss();
            }}
          >
            <span>{isAsnBlocked ? 'Unblock AS' : `DROP AS${threat.attackerAsn}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
