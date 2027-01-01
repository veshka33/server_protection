import React, { useState } from 'react';
import { ATTACK_SPECS, NODE_BLUEPRINTS } from '../game/constants';
import { FALLBACK_SVG_URLS, getLoadedIcon } from '../game/icons';
import {
  AclProtocol,
  AclRule,
  AttackForecast,
  AttackType,
  DefenseType,
  NetLink,
  NetNode,
  PlayerAS,
} from '../game/types';
import { RetroIcon } from './RetroIcon';

interface InspectorPanelProps {
  node: NetNode;
  owner: PlayerAS | null;
  me: PlayerAS | null;
  links: NetLink[];
  allNodes: Record<string, NetNode>;
  forecast: AttackForecast | null;
  cooldowns: Partial<Record<AttackType, number>>;
  activeAttacks: number;
  maxAttacks: number;
  onClose: () => void;
  onAttack: (nodeId: string, type: AttackType) => void;
  onHoverAttack: (type: AttackType | null) => void;
  onDefend: (nodeId: string, action: DefenseType) => void;
  onDelete: (nodeId: string) => void;
  onDisconnectLink: (linkId: string) => void;
  onToggleBlockAsn: (asn: number) => void;
  onAddAclRule: (nodeId: string, rule: Omit<AclRule, 'id'>) => void;
  onDeleteAclRule: (nodeId: string, index1Based: number) => void;
  onSetAclDefault: (nodeId: string, action: 'permit' | 'deny') => void;
  onToggleServicePort: (nodeId: string, port: number) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  node,
  owner,
  me,
  links,
  allNodes,
  forecast,
  cooldowns,
  activeAttacks,
  maxAttacks,
  onClose,
  onAttack,
  onHoverAttack,
  onDefend,
  onDelete,
  onDisconnectLink,
  onToggleBlockAsn,
  onAddAclRule,
  onDeleteAclRule,
  onSetAclDefault,
  onToggleServicePort,
}) => {
  const [tab, setTab] = useState<'general' | 'acl'>('general');
  const [rAction, setRAction] = useState<'permit' | 'deny'>('deny');
  const [rProto, setRProto] = useState<AclProtocol>('tcp');
  const [rPort, setRPort] = useState('22');
  const [rSource, setRSource] = useState('any');

  const bp = NODE_BLUEPRINTS[node.type];
  const isMine = Boolean(me && node.ownerId === me.id);
  const isIsp = node.ownerId === 'isp';
  const revealed = isMine || isIsp || (me ? node.discoveredBy.includes(me.id) : false);
  const loaded = getLoadedIcon(node.type);
  const imgSrc = loaded?.source === 'png' ? `/icons/${node.type}.png` : FALLBACK_SVG_URLS[node.type];

  const hpPct = Math.max(0, Math.min(100, (node.hp / node.maxHp) * 100));
  const shPct = node.maxShield > 0 ? Math.max(0, Math.min(100, (node.shield / node.maxShield) * 100)) : 0;
  const patchCost = 65 + node.patchLevel * 45;
  const ownerBlocked = me && owner && !isMine ? me.blockedAsns.includes(owner.asn) : false;

  const submitRule = (e: React.FormEvent) => {
    e.preventDefault();
    const pTrim = rPort.trim().toLowerCase();
    const portVal: number | 'any' = pTrim === '' || pTrim === 'any' || pTrim === '*' ? 'any' : parseInt(pTrim, 10);
    if (portVal !== 'any' && (isNaN(portVal) || portVal < 1 || portVal > 65535)) return;
    onAddAclRule(node.id, {
      action: rAction,
      protocol: rProto,
      port: portVal,
      source: rSource.trim() || 'any',
    });
  };

  return (
    <div className="inspector">
      <div className="win-titlebar">
        <span>Properties — {node.label}</span>
        <button className="win-titlebar-btn" onClick={onClose}>×</button>
      </div>

      {isMine && (
        <div className="win-tabs">
          <button
            type="button"
            className={`win-tab ${tab === 'general' ? 'active' : ''}`}
            onClick={() => setTab('general')}
          >
            General
          </button>
          <button
            type="button"
            className={`win-tab ${tab === 'acl' ? 'active' : ''}`}
            onClick={() => setTab('acl')}
          >
            ACL / Ports ({node.aclRules.length})
          </button>
        </div>
      )}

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

        {/* ===== TAB 2: REAL ACL / FIREWALL & SERVICE PORTS CONFIG ===== */}
        {isMine && tab === 'acl' ? (
          <div>
            <div className="acl-section">
              <div className="acl-sec-title">Сервисы / Порты (клик для ВКЛ/ВЫКЛ)</div>
              <div className="svc-list">
                {node.services.map((s) => (
                  <button
                    type="button"
                    key={s.port}
                    className={`svc-row ${s.enabled ? 'open' : 'closed'}`}
                    onClick={() => onToggleServicePort(node.id, s.port)}
                    title={
                      s.essential
                        ? 'Основной сервис: закрытие снизит доход узла!'
                        : 'Служебный порт: можно смело закрыть, если не нужен'
                    }
                  >
                    <span>
                      <b>{s.protocol}/{s.port}</b> {s.name}
                    </span>
                    <span className="svc-badge">
                      {s.enabled ? 'OPEN' : 'CLOSED'}
                      {s.essential ? ' $' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="acl-section">
              <div className="acl-sec-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>ACL правила (сверху вниз)</span>
                <button
                  type="button"
                  className={`acl-default-btn ${node.aclDefaultAction}`}
                  onClick={() =>
                    onSetAclDefault(node.id, node.aclDefaultAction === 'permit' ? 'deny' : 'permit')
                  }
                >
                  DEF: {node.aclDefaultAction.toUpperCase()}
                </button>
              </div>

              <div className="acl-table">
                {node.aclRules.length === 0 ? (
                  <div className="acl-empty">Нет правил (действует DEF: {node.aclDefaultAction.toUpperCase()})</div>
                ) : (
                  node.aclRules.map((r, i) => (
                    <div className="acl-rule-row" key={r.id}>
                      <span className={`acl-act ${r.action}`}>
                        #{i + 1} {r.action.toUpperCase()}
                      </span>
                      <span className="acl-spec">
                        {r.protocol}/{r.port} ← {r.source}
                      </span>
                      <button
                        type="button"
                        className="win-titlebar-btn"
                        title="Удалить правило"
                        onClick={() => onDeleteAclRule(node.id, i + 1)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form className="acl-form" onSubmit={submitRule}>
                <select value={rAction} onChange={(e) => setRAction(e.target.value as 'permit' | 'deny')}>
                  <option value="deny">deny</option>
                  <option value="permit">permit</option>
                </select>
                <select value={rProto} onChange={(e) => setRProto(e.target.value as AclProtocol)}>
                  <option value="tcp">tcp</option>
                  <option value="udp">udp</option>
                  <option value="bgp">bgp</option>
                  <option value="icmp">icmp</option>
                  <option value="any">any</option>
                </select>
                <input
                  value={rPort}
                  onChange={(e) => setRPort(e.target.value)}
                  placeholder="port"
                  title="Порт (22, 80, 443, 5432, 179 или any)"
                />
                <input
                  value={rSource}
                  onChange={(e) => setRSource(e.target.value)}
                  placeholder="any / AS"
                  title="Источник (any, AS65012, 10.X.0.0/24)"
                />
                <button type="submit" className="acl-add-btn">+</button>
              </form>

              <div className="acl-presets">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => {
                    onAddAclRule(node.id, { action: 'permit', protocol: 'tcp', port: 22, source: node.subnet });
                    onAddAclRule(node.id, { action: 'deny', protocol: 'tcp', port: 22, source: 'any' });
                  }}
                >
                  <span>Block SSH WAN</span>
                  <small>deny tcp/22 any</small>
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => {
                    onAddAclRule(node.id, { action: 'permit', protocol: 'tcp', port: 80, source: 'any' });
                    onAddAclRule(node.id, { action: 'permit', protocol: 'tcp', port: 443, source: 'any' });
                    onSetAclDefault(node.id, 'deny');
                  }}
                >
                  <span>HTTP/S only</span>
                  <small>+ default DENY</small>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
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
                {revealed
                  ? node.services.filter((s) => s.enabled).map((s) => s.port).join(',') || 'none'
                  : 'scan'}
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
                    <RetroIcon name="shield" size={14} /> Patch v{Math.min(3, node.patchLevel + 1)}
                  </span>
                  <small>{node.patchLevel >= 3 ? 'MAX' : `$${patchCost} • -exploit dmg`}</small>
                </button>

                <button
                  className="action-btn def"
                  disabled={!me || me.credits < 45}
                  onClick={() => onDefend(node.id, 'scrub')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RetroIcon name="scrub" size={14} /> DDoS Scrub
                  </span>
                  <small>$45 • очистить флуд</small>
                </button>

                <button
                  className="action-btn def"
                  disabled={!me || me.credits < 40}
                  onClick={() => onDefend(node.id, 'repair')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RetroIcon name="wrench" size={14} /> Repair
                  </span>
                  <small>$40 • +50% HP/SHD</small>
                </button>

                <button
                  className="action-btn def"
                  disabled={!me || me.credits < 55}
                  onClick={() => onDefend(node.id, 'firewall-boost')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RetroIcon name="lightning" size={14} /> Arm ACL
                  </span>
                  <small>$55 • max shield</small>
                </button>

                <button className="action-btn" onClick={() => onDefend(node.id, 'isolate')}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RetroIcon name="power" size={14} />
                    {node.isolated ? 'Link UP' : 'Shutdown'}
                  </span>
                  <small>{node.isolated ? 'включить порт' : 'изолировать узел'}</small>
                </button>

                <button className="action-btn atk" onClick={() => onDelete(node.id)}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RetroIcon name="trash" size={14} /> Удалить
                  </span>
                  <small>возврат +${Math.round(bp.cost * 0.5)}</small>
                </button>
              </div>
            )}

            {!isMine && !isIsp && owner && (
              <>
                {forecast && (
                  <div
                    className={`forecast-box ${
                      forecast.aclStatus !== 'allowed' ? 'blocked' : forecast.blindPenalty ? 'warn' : ''
                    }`}
                  >
                    <div className="forecast-row">
                      <span>
                        <b>Слоты:</b> {activeAttacks}/{maxAttacks}
                      </span>
                      <span>
                        <b>Урон:</b> ~{forecast.estimatedDmgPct}% • <b>DROP:</b> {forecast.dropChancePct}%
                      </span>
                    </div>
                    <div className="forecast-row" style={{ marginTop: 2 }}>
                      <span>
                        <b>Порт:</b>{' '}
                        {forecast.targetPort
                          ? `${forecast.targetProto}/${forecast.targetPort}`
                          : forecast.targetProto ?? 'any'}{' '}
                        •{' '}
                        <b>На пути:</b>{' '}
                        {forecast.reachable
                          ? forecast.defenseHops.length > 0
                            ? forecast.defenseHops.map((h) => h.label).join(' → ')
                            : 'нет защиты!'
                          : 'нет маршрута'}
                      </span>
                    </div>
                    <div className="forecast-hint">{forecast.hint}</div>
                  </div>
                )}

                <div className="insp-actions" onMouseLeave={() => onHoverAttack(null)}>
                  {(['scan', 'ddos', 'brute', 'sqli', 'exploit', 'hijack'] as AttackType[]).map((t) => {
                    const sp = ATTACK_SPECS[t];
                    const cdLeftMs = (cooldowns[t] ?? 0) - Date.now();
                    const onCd = cdLeftMs > 0;
                    const slotsFull = t !== 'scan' && activeAttacks >= maxAttacks;
                    const isRec = forecast?.recommended === t;
                    const disabled = !me || me.credits < sp.cost || onCd || slotsFull || !forecast?.reachable;
                    return (
                      <button
                        key={t}
                        className={`action-btn atk ${isRec ? 'rec' : ''}`}
                        disabled={disabled}
                        onMouseEnter={() => onHoverAttack(t)}
                        onClick={() => onAttack(node.id, t)}
                        title={sp.description}
                      >
                        <span style={{ color: sp.color, display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                          <span>
                            {isRec ? '★ ' : ''}
                            {sp.label}
                          </span>
                          {onCd && <span style={{ color: '#800000' }}>{(cdLeftMs / 1000).toFixed(1)}s</span>}
                        </span>
                        <small>
                          {slotsFull
                            ? 'заняты слоты (BOT)'
                            : `${sp.cmd} • $${sp.cost} • cd ${sp.cooldownSec}s`}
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
                    <RetroIcon name="ban" size={14} />
                    {ownerBlocked ? `Снять DROP с AS${owner.asn}` : `iptables DROP AS${owner.asn}`}
                  </span>
                  <small>режет входящий урон от {owner.nickname} на 75%</small>
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
