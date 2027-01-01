import React from 'react';
import { Ban, Power, RefreshCw, ShieldCheck, Trash2, Wrench, X, Zap } from 'lucide-react';
import { ATTACK_SPECS, NODE_BLUEPRINTS } from '../game/constants';
import { FALLBACK_SVG_URLS, getLoadedIcon } from '../game/icons';
import { AttackType, DefenseType, NetLink, NetNode, PlayerAS } from '../game/types';

interface InspectorPanelProps {
  node: NetNode;
  owner: PlayerAS | null;
  me: PlayerAS | null;
  links: NetLink[];
  allNodes: Record<string, NetNode>;
  onClose: () => void;
  onAttack: (nodeId: string, type: AttackType) => void;
  onDefend: (nodeId: string, action: DefenseType) => void;
  onDelete: (nodeId: string) => void;
  onDisconnectLink: (linkId: string) => void;
  onToggleBlockAsn: (asn: number) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  node,
  owner,
  me,
  links,
  allNodes,
  onClose,
  onAttack,
  onDefend,
  onDelete,
  onDisconnectLink,
  onToggleBlockAsn,
}) => {
  const bp = NODE_BLUEPRINTS[node.type];
  const isMine = me && node.ownerId === me.id;
  const isIsp = node.ownerId === 'isp';
  const revealed = isMine || isIsp || (me ? node.discoveredBy.includes(me.id) : false);
  const loaded = getLoadedIcon(node.type);
  const imgSrc = loaded?.source === 'png' ? `/icons/${node.type}.png` : FALLBACK_SVG_URLS[node.type];

  const hpPct = Math.max(0, Math.min(100, (node.hp / node.maxHp) * 100));
  const shPct = node.maxShield > 0 ? Math.max(0, Math.min(100, (node.shield / node.maxShield) * 100)) : 0;
  const patchCost = 65 + node.patchLevel * 45;
  const ownerBlocked = me && owner && !isMine ? me.blockedAsns.includes(owner.asn) : false;

  return (
    <div className="inspector">
      <div className="win-titlebar">
        <span>Properties — {node.label}</span>
        <button className="win-titlebar-btn" onClick={onClose}>×</button>
      </div>
      <div className="insp-body">
        <div className="insp-head">
          <img className="insp-icon" src={imgSrc} alt={node.label} />
          <div style={{ minWidth: 0 }}>
            <div className="insp-title">{node.label}</div>
            <div className="insp-sub">
              {bp.name} • {node.ip}
            </div>
          </div>
        </div>

      {!isIsp && (
        <>
          <div className="meter">
            <div className="meter-label">
              <span>HP</span>
              <span>
                {revealed ? `${Math.round(node.hp)} / ${node.maxHp}` : '?? / ?? (nmap)'}
              </span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${revealed ? hpPct : 100}%`,
                  background: !revealed ? '#9ca3af' : hpPct > 50 ? '#008800' : hpPct > 25 ? '#cc8800' : '#cc0000',
                }}
              />
            </div>
          </div>

          <div className="meter">
            <div className="meter-label">
              <span>SHIELD / ACL</span>
              <span>
                {revealed ? `${Math.round(node.shield)} / ${node.maxShield}` : '?? / ??'}
              </span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{ width: `${revealed ? shPct : 60}%`, background: !revealed ? '#9ca3af' : '#000080' }}
              />
            </div>
          </div>

          {node.ddosLoad > 2 && (
            <div className="meter">
              <div className="meter-label">
                <span style={{ color: '#993300' }}>DDoS LOAD</span>
                <span style={{ color: '#993300' }}>{Math.round(node.ddosLoad)}%</span>
              </div>
              <div className="meter-track">
                <div className="meter-fill" style={{ width: `${node.ddosLoad}%`, background: '#cc4400' }} />
              </div>
            </div>
          )}
        </>
      )}

      <div className="insp-meta">
        <div>
          <span style={{ color: 'var(--text-muted)' }}>OWNER: </span>
          <span style={{ color: isIsp ? '#333' : owner?.color ?? '#333', fontWeight: 700 }}>
            {isIsp ? 'ISP-CORE' : owner?.nickname ?? '?'}
          </span>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>ASN: </span>
          {isIsp ? 'CORE' : owner ? `AS${owner.asn}` : '—'}
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>PATCH: </span>
          {revealed ? `v${node.patchLevel}/3` : '???'}
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>PORTS: </span>
          {revealed ? node.openPorts.join(',') : 'scan'}
        </div>
      </div>

      <div style={{ fontSize: 10.5, color: 'var(--text-dim)', lineHeight: 1.35, marginBottom: 4 }}>
        {bp.description}
      </div>

      <div className="iface-list">
        {node.interfaces.slice(0, 8).map((iface) => (
          <span
            key={iface.name}
            className={`iface-chip ${
              iface.status === 'admin-down' ? 'down' : iface.connectedLinkId ? 'used' : ''
            }`}
          >
            {iface.name}
          </span>
        ))}
      </div>

      {isMine && links.length > 0 && (
        <div className="link-list">
          <div className="link-list-title">Подключённые кабели ({links.length})</div>
          {links.map((l) => {
            const isSrc = l.sourceId === node.id;
            const myPort = isSrc ? l.sourcePort : l.targetPort;
            const remotePort = isSrc ? l.targetPort : l.sourcePort;
            const remoteNode = allNodes[isSrc ? l.targetId : l.sourceId];
            return (
              <div className="link-row" key={l.id}>
                <span className="link-row-text" title={`${l.kind} (${l.bandwidthMbps} Mbps)`}>
                  <b>{myPort}</b> ↔ {remoteNode?.label ?? '?'} [{remotePort}]
                </span>
                <button
                  type="button"
                  className="win-titlebar-btn"
                  title="Отсоединить кабель"
                  onClick={() => onDisconnectLink(l.id)}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {isMine && (
        <div className="insp-actions">
          <button
            className="action-btn def"
            disabled={!me || me.credits < patchCost || node.patchLevel >= 3}
            onClick={() => onDefend(node.id, 'patch')}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={12} color="#34d399" /> Patch v{Math.min(3, node.patchLevel + 1)}
            </span>
            <small>{node.patchLevel >= 3 ? 'MAX' : `$${patchCost} • -exploit dmg`}</small>
          </button>

          <button
            className="action-btn def"
            disabled={!me || me.credits < 45}
            onClick={() => onDefend(node.id, 'scrub')}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <RefreshCw size={12} color="#22d3ee" /> DDoS Scrub
            </span>
            <small>$45 • очистить флуд</small>
          </button>

          <button
            className="action-btn def"
            disabled={!me || me.credits < 40}
            onClick={() => onDefend(node.id, 'repair')}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Wrench size={12} color="#34d399" /> Repair
            </span>
            <small>$40 • +50% HP/SHD</small>
          </button>

          <button
            className="action-btn def"
            disabled={!me || me.credits < 55}
            onClick={() => onDefend(node.id, 'firewall-boost')}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Zap size={12} color="#f97316" /> Arm ACL
            </span>
            <small>$55 • max shield</small>
          </button>

          <button className="action-btn" onClick={() => onDefend(node.id, 'isolate')}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Power size={12} color={node.isolated ? '#34d399' : '#fbbf24'} />
              {node.isolated ? 'Link UP' : 'Shutdown'}
            </span>
            <small>{node.isolated ? 'включить порт' : 'изолировать узел'}</small>
          </button>

          <button className="action-btn atk" onClick={() => onDelete(node.id)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Trash2 size={12} color="#f87171" /> Удалить
            </span>
            <small>возврат +${Math.round(bp.cost * 0.5)}</small>
          </button>
        </div>
      )}

      {!isMine && !isIsp && owner && (
        <>
          <div className="insp-actions">
            {(['scan', 'ddos', 'brute', 'sqli', 'exploit', 'hijack'] as AttackType[]).map((t) => {
              const sp = ATTACK_SPECS[t];
              return (
                <button
                  key={t}
                  className="action-btn atk"
                  disabled={!me || me.credits < sp.cost}
                  onClick={() => onAttack(node.id, t)}
                  title={sp.description}
                >
                  <span style={{ color: sp.color }}>{sp.label}</span>
                  <small>
                    {sp.cmd} • ${sp.cost}
                  </small>
                </button>
              );
            })}
          </div>
          <button
            className="action-btn"
            style={{ width: '100%', marginTop: 6 }}
            onClick={() => onToggleBlockAsn(owner.asn)}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: ownerBlocked ? '#006600' : '#800080' }}>
              <Ban size={12} />
              {ownerBlocked ? `Снять DROP с AS${owner.asn}` : `iptables DROP AS${owner.asn}`}
            </span>
            <small>режет входящий урон от {owner.nickname} на 75%</small>
          </button>
        </>
      )}
      </div>
    </div>
  );
};
