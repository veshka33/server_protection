import { ATTACK_SPECS, BOT_NAMES, NODE_BLUEPRINTS, PLAYER_COLORS } from './constants';
import { evaluateRouteSecurity, getServiceHealthFactor } from './security';
import { sfx } from './sound';
import { createBackbone, createLink, createNode, generateStarterAS, makeId } from './topologyGen';
import {
  AttackType,
  AttackForecast,
  DefenseType,
  GameSnapshot,
  LogEntry,
  NetLink,
  NetNode,
  NodeType,
  Packet,
  PlayerAS,
} from './types';

function nowStamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

export function findRoute(
  nodes: Record<string, NetNode>,
  links: Record<string, NetLink>,
  sourceId: string,
  targetId: string,
  respectIsolation = true
): string[] | null {
  if (sourceId === targetId) return [sourceId];
  if (!nodes[sourceId] || !nodes[targetId]) return null;

  const adj = new Map<string, string[]>();
  for (const l of Object.values(links)) {
    const a = nodes[l.sourceId];
    const b = nodes[l.targetId];
    if (!a || !b) continue;
    if (respectIsolation && (a.isolated || b.isolated) && l.sourceId !== sourceId && l.targetId !== targetId) {
      continue;
    }
    if (!adj.has(a.id)) adj.set(a.id, []);
    if (!adj.has(b.id)) adj.set(b.id, []);
    adj.get(a.id)!.push(b.id);
    adj.get(b.id)!.push(a.id);
  }

  const queue: string[] = [sourceId];
  const prev = new Map<string, string | null>([[sourceId, null]]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetId) break;
    const neighbors = adj.get(cur) ?? [];
    for (const nxt of neighbors) {
      if (!prev.has(nxt)) {
        prev.set(nxt, cur);
        queue.push(nxt);
      }
    }
  }
  if (!prev.has(targetId)) return null;
  const path: string[] = [];
  let p: string | null = targetId;
  while (p) {
    path.push(p);
    p = prev.get(p) ?? null;
  }
  return path.reverse();
}

export function recomputePlayerStats(state: GameSnapshot, playerId: string): void {
  const player = state.players[playerId];
  if (!player) return;

  let income = 4; // base peering stipend
  let bw = 0;
  let atk = 6;
  let def = 0;

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  let count = 0;

  const now = Date.now();
  for (const n of Object.values(state.nodes)) {
    if (n.ownerId !== playerId) continue;
    const bp = NODE_BLUEPRINTS[n.type];
    count++;
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);

    const isOffline = Boolean(n.offlineUntil && n.offlineUntil > now);
    const serviceFactor = getServiceHealthFactor(n);
    const aliveFactor =
      n.hp > 0 && !n.isolated && !isOffline
        ? (n.ddosLoad >= 60 ? 0.05 : Math.max(0.2, 1 - n.ddosLoad / 100)) * serviceFactor
        : 0;
    income += bp.incomePerSec * aliveFactor;
    bw += bp.bandwidthBonus * (n.isolated || isOffline ? 0.15 : 1);
    atk += bp.attackBonus * (n.isolated || isOffline ? 0.15 : 1);
    def +=
      bp.defenseBonus * (isOffline ? 0.2 : n.firewallActive || n.type !== 'firewall' ? 1 : 0.35) +
      n.patchLevel * 4;
  }

  player.incomePerSec = Math.round(income);
  player.bandwidthMbps = Math.round(bw);
  player.attackPower = Math.round(atk);
  player.defenseRating = Math.round(def);

  if (count > 0 && isFinite(minX)) {
    player.zoneCenter = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    const span = Math.max(maxX - minX, maxY - minY);
    player.zoneRadius = Math.max(195, span * 0.62 + 65);
  }
}

export function createInitialState(room: string): GameSnapshot {
  const backbone = createBackbone();
  const nodes: Record<string, NetNode> = {};
  const links: Record<string, NetLink> = {};
  for (const n of backbone.nodes) nodes[n.id] = n;
  for (const l of backbone.links) links[l.id] = l;

  return {
    room,
    players: {},
    nodes,
    links,
    packets: [],
    floatingTexts: [],
    ripples: [],
    killFeed: [],
    elapsed: 0,
  };
}

export function addKillFeed(state: GameSnapshot, text: string, color: string): void {
  state.killFeed.unshift({
    id: makeId('kf'),
    text,
    color,
    timestamp: Date.now(),
  });
  if (state.killFeed.length > 6) state.killFeed.length = 6;
}

export function addFloatingText(state: GameSnapshot, x: number, y: number, text: string, color: string): void {
  state.floatingTexts.push({
    id: makeId('ft'),
    x: x + (Math.random() - 0.5) * 20,
    y: y - 28,
    text,
    color,
    life: 1,
  });
  if (state.floatingTexts.length > 40) state.floatingTexts.shift();
}

export function addRipple(state: GameSnapshot, x: number, y: number, color: string, maxRadius = 64): void {
  state.ripples.push({
    id: makeId('rp'),
    x,
    y,
    color,
    radius: 10,
    maxRadius,
    life: 1,
  });
  if (state.ripples.length > 30) state.ripples.shift();
}

export function spawnBots(state: GameSnapshot, targetCount: number): void {
  const currentBots = Object.values(state.players).filter((p) => p.isBot).length;
  const needed = targetCount - currentBots;
  if (needed <= 0) return;

  const ispNodes = Object.values(state.nodes).filter((n) => n.ownerId === 'isp');
  const usedNames = new Set(Object.values(state.players).map((p) => p.nickname));

  for (let i = 0; i < needed; i++) {
    const availName = BOT_NAMES.find((b) => !usedNames.has(b)) ?? `AS_Bot_${Math.floor(Math.random() * 900 + 100)}`;
    usedNames.add(availName);
    const botId = `bot-${availName.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Math.floor(Math.random() * 999)}`;
    const color = PLAYER_COLORS[(Object.keys(state.players).length + 2) % PLAYER_COLORS.length];
    const generated = generateStarterAS(botId, availName, color, Object.values(state.players), true, ispNodes);
    state.players[botId] = generated.player;
    for (const n of generated.nodes) state.nodes[n.id] = n;
    for (const l of generated.links) linksSafeSet(state.links, l);
    recomputePlayerStats(state, botId);
  }
}

function linksSafeSet(links: Record<string, NetLink>, l: NetLink): void {
  links[l.id] = l;
}

export function pickPlayerAttackSource(state: GameSnapshot, playerId: string): NetNode | null {
  const now = Date.now();
  const owned = Object.values(state.nodes).filter(
    (n) => n.ownerId === playerId && !n.isolated && !(n.offlineUntil && n.offlineUntil > now) && n.hp > 0
  );
  return (
    owned.find((n) => n.type === 'pc-bot') ??
    owned.find((n) => n.type === 'router') ??
    owned.find((n) => n.type === 'web-server') ??
    owned[0] ??
    null
  );
}

export function getMaxConcurrentAttacks(state: GameSnapshot, playerId: string): number {
  const now = Date.now();
  const activeBots = Object.values(state.nodes).filter(
    (n) =>
      n.ownerId === playerId &&
      n.type === 'pc-bot' &&
      !n.isolated &&
      !(n.offlineUntil && n.offlineUntil > now) &&
      n.hp > 0
  ).length;
  return Math.min(5, 1 + activeBots);
}

export function getActiveAttackCount(state: GameSnapshot, playerId: string): number {
  const activeTargets = new Set<string>();
  for (const pkt of state.packets) {
    if (pkt.ownerId !== playerId) continue;
    if (pkt.type === 'traffic' || pkt.type === 'defense' || pkt.type === 'alert' || pkt.type === 'scan') continue;
    const dst = pkt.route[pkt.route.length - 1];
    if (dst) activeTargets.add(`${pkt.type}:${dst}`);
  }
  return activeTargets.size;
}

export function previewAttackOutcome(
  state: GameSnapshot,
  attackerId: string,
  targetNodeId: string,
  attackType: AttackType
): AttackForecast {
  const attacker = state.players[attackerId];
  const target = state.nodes[targetNodeId];
  const defender = target ? state.players[target.ownerId] : undefined;
  const fallback: AttackForecast = {
    reachable: false,
    route: [],
    defenseHops: [],
    isScanned: false,
    isBlockedAsn: false,
    blindPenalty: false,
    estimatedDmgPct: 0,
    dropChancePct: 0,
    recommended: 'scan',
    hint: 'Нет маршрута к этому узлу (изолирован или нет кабеля).',
    aclStatus: 'port-closed',
  };
  if (!attacker || !target || !defender || target.ownerId === 'isp' || target.ownerId === attackerId) {
    return fallback;
  }

  const source = pickPlayerAttackSource(state, attackerId);
  if (!source) return fallback;
  const route = findRoute(state.nodes, state.links, source.id, target.id, true);
  if (!route) return fallback;

  const isScanned = target.discoveredBy.includes(attackerId);
  const isBlockedAsn = defender.blockedAsns.includes(attacker.asn);
  const blindPenalty = !isScanned && attackType !== 'scan';

  // Evaluate real ACL rules & open ports on the route
  const secVerdict = evaluateRouteSecurity(route, state.nodes, attacker, source.ip, defender.id, attackType);

  const defenseHops: Array<{ id: string; label: string; type: NodeType }> = [];
  let mitigation = 1;
  let hasLb = false;
  let hasFw = false;

  for (const hopId of route) {
    const hop = state.nodes[hopId];
    if (!hop || hop.ownerId !== defender.id) continue;
    if (hop.isolated || (hop.offlineUntil && hop.offlineUntil > Date.now())) continue;

    if (hop.type === 'firewall' && hop.firewallActive) {
      hasFw = true;
      defenseHops.push({ id: hop.id, label: hop.label, type: hop.type });
      mitigation *= attackType === 'ddos' ? 0.55 : attackType === 'exploit' ? 0.65 : 0.75;
    } else if (hop.type === 'load-balancer') {
      hasLb = true;
      defenseHops.push({ id: hop.id, label: hop.label, type: hop.type });
      if (attackType === 'ddos' || attackType === 'sqli') mitigation *= 0.42;
    } else if (hop.type === 'vpn-gateway') {
      defenseHops.push({ id: hop.id, label: hop.label, type: hop.type });
      if (attackType === 'brute' || attackType === 'exploit') mitigation *= 0.52;
    } else if (hop.type === 'ids-ips' && hop.ddosLoad < 55) {
      defenseHops.push({ id: hop.id, label: hop.label, type: hop.type });
      mitigation *= 0.84;
    }
  }

  if (isBlockedAsn) mitigation *= 0.25;
  if (blindPenalty) mitigation *= 0.55;

  if (attackType === 'exploit') {
    mitigation *= target.patchLevel === 0 ? 1.45 : Math.max(0.28, 1 - target.patchLevel * 0.26);
  } else if (attackType === 'sqli') {
    const isSqlTarget = target.type === 'db-server' || target.type === 'web-server' || target.type === 'rack-server';
    mitigation *= isSqlTarget ? Math.max(0.35, 1.15 - target.patchLevel * 0.22) : 0.45;
  } else if (attackType === 'brute' && target.shield > 15) {
    mitigation *= 1.35;
  }

  const dropChance =
    attackType === 'scan'
      ? 0
      : Math.min(
          0.78,
          (defenseHops.length > 0 ? Math.min(0.32, defenseHops.length * 0.14) : 0) +
            (isBlockedAsn ? 0.35 : 0) +
            (target.patchLevel >= 3 ? 0.1 : 0)
        );

  let recommended: AttackType = 'ddos';
  let hint = 'Сбалансированный удар по каналу и доходу.';
  if (!isScanned) {
    recommended = 'scan';
    hint = 'Сначала сделай nmap! Без разведки урон −45% и можно попасть в Honeypot.';
  } else if (target.type === 'honeypot') {
    recommended = 'scan';
    hint = 'ОПАСНО: это Honeypot-ловушка! Атака снимет у тебя деньги.';
  } else if (target.patchLevel === 0) {
    recommended = 'exploit';
    hint = 'Узел не пропатчен (v0) — 0-Day Exploit нанесёт ×1.45 урона!';
  } else if (target.shield > target.maxShield * 0.5) {
    recommended = 'brute';
    hint = 'Сильный щит (ACL) — сначала сбей его через SSH Brute.';
  } else if ((target.type === 'db-server' || target.type === 'web-server') && !hasLb) {
    recommended = 'sqli';
    hint = 'Нет WAF/LB — SQL Injection эффективно вытянет кредиты!';
  } else if (hasFw) {
    recommended = 'ddos';
    hint = 'Впереди Firewall — DDoS перегрузит канал и отключит доход.';
  } else {
    recommended = 'hijack';
    hint = 'Защита ослаблена — время для BGP Hijack!';
  }

  if (!secVerdict.allowed) {
    hint = secVerdict.reason ?? 'Заблокировано ACL/портом.';
    recommended = attackType === 'scan' ? 'ddos' : 'scan';
  }

  return {
    reachable: true,
    route,
    defenseHops,
    isScanned,
    isBlockedAsn,
    blindPenalty,
    estimatedDmgPct: !secVerdict.allowed
      ? 0
      : attackType === 'scan'
      ? 100
      : Math.round(Math.min(160, mitigation * 100)),
    dropChancePct: !secVerdict.allowed ? 100 : Math.round(dropChance * 100),
    recommended,
    hint,
    aclStatus: secVerdict.status,
    aclReason: secVerdict.reason,
    targetPort: secVerdict.targetPort,
    targetProto: secVerdict.targetProto,
  };
}

export function launchAttackPackets(
  state: GameSnapshot,
  attackerId: string,
  targetNodeId: string,
  attackType: AttackType,
  localPlayerId: string,
  addLog: (level: LogEntry['level'], text: string) => void
): { ok: boolean; error?: string; route?: string[]; sourceId?: string } {
  const attacker = state.players[attackerId];
  const target = state.nodes[targetNodeId];
  if (!attacker || !target) return { ok: false, error: 'Узел или атакующий не найден.' };
  if (target.ownerId === 'isp') return { ok: false, error: 'Нельзя атаковать магистраль ISP-CORE.' };
  if (target.ownerId === attackerId) return { ok: false, error: 'Это ваш собственный узел.' };

  const spec = ATTACK_SPECS[attackType];
  const source = pickPlayerAttackSource(state, attackerId);
  if (!source) return { ok: false, error: 'Нет активных исходящих узлов!' };

  const route = findRoute(state.nodes, state.links, source.id, target.id, true);
  if (!route) {
    return { ok: false, error: `Нет маршрута к ${target.label} (интерфейс изолирован или кабель отключён).` };
  }

  const powerBoost = 1 + attacker.attackPower / 100;
  for (let i = 0; i < spec.packetCount; i++) {
    state.packets.push({
      id: makeId('pkt'),
      ownerId: attackerId,
      targetOwnerId: target.ownerId,
      type: attackType,
      route,
      segmentIndex: 0,
      progress: -i * 0.22,
      speed: spec.speed + Math.random() * 0.35,
      color: spec.color,
      power: powerBoost,
      label: i === 0 ? spec.cmd.toUpperCase() : undefined,
    });
  }

  if (attackerId === localPlayerId) {
    sfx.attack();
    addLog('attack', `[${spec.cmd.toUpperCase()}] ${source.label} → ${target.label} (${target.ip}) via ${route.length - 1} hops`);
  } else if (target.ownerId === localPlayerId) {
    sfx.alert();
    addLog('alert', `[IDS ALERT] Входящий ${spec.label} от ${attacker.nickname} (AS${attacker.asn}) → ${target.label}!`);
  }

  addRipple(state, source.x, source.y, spec.color, 44);
  return { ok: true, route, sourceId: source.id };
}

export function applyDefenseAction(
  state: GameSnapshot,
  playerId: string,
  nodeId: string,
  action: DefenseType,
  localPlayerId: string,
  addLog: (level: LogEntry['level'], text: string) => void
): { ok: boolean; cost: number; message: string } {
  const player = state.players[playerId];
  const node = state.nodes[nodeId];
  if (!player || !node || node.ownerId !== playerId) {
    return { ok: false, cost: 0, message: 'Выберите свой узел.' };
  }

  if (action === 'isolate') {
    node.isolated = !node.isolated;
    node.interfaces.forEach((iface) => {
      iface.status = node.isolated ? 'admin-down' : 'up';
    });
    if (playerId === localPlayerId) {
      sfx.defend();
      addLog('system', node.isolated ? `shutdown ${node.label} — интерфейс изолирован` : `no shutdown ${node.label} — порт поднят`);
    }
    addFloatingText(state, node.x, node.y, node.isolated ? 'SHUTDOWN' : 'LINK UP', node.isolated ? '#f59e0b' : '#34d399');
    recomputePlayerStats(state, playerId);
    return { ok: true, cost: 0, message: node.isolated ? 'Интерфейс отключён' : 'Интерфейс включён' };
  }

  const costs: Record<Exclude<DefenseType, 'isolate'>, number> = {
    patch: 65 + node.patchLevel * 45,
    scrub: 45,
    repair: 40,
    'firewall-boost': 55,
  };
  const cost = costs[action];
  if (player.credits < cost) {
    return { ok: false, cost, message: `Нужно $${cost} (у вас $${Math.floor(player.credits)}).` };
  }

  if (action === 'patch') {
    if (node.patchLevel >= 3) return { ok: false, cost: 0, message: 'Максимальный уровень патча (v3).' };
    player.credits -= cost;
    node.patchLevel += 1;
    node.maxShield += 25;
    node.shield = Math.min(node.maxShield, node.shield + 40);
    addFloatingText(state, node.x, node.y, `PATCH v${node.patchLevel}`, '#34d399');
    if (playerId === localPlayerId) addLog('ok', `Patched ${node.label} → CVE level v${node.patchLevel}`);
  } else if (action === 'scrub') {
    player.credits -= cost;
    node.ddosLoad = 0;
    // Drop active DDoS packets heading to this node
    state.packets = state.packets.filter(
      (p) => !(p.type === 'ddos' && p.route[p.route.length - 1] === node.id)
    );
    addFloatingText(state, node.x, node.y, 'SCRUBBED', '#22d3ee');
    if (playerId === localPlayerId) addLog('ok', `DDoS Sinkhole активирован на ${node.label}`);
  } else if (action === 'repair') {
    player.credits -= cost;
    node.hp = Math.min(node.maxHp, node.hp + Math.round(node.maxHp * 0.5));
    node.shield = Math.min(node.maxShield, node.shield + Math.round(node.maxShield * 0.6));
    node.compromised = false;
    node.offlineUntil = undefined;
    addFloatingText(state, node.x, node.y, '+REPAIR', '#34d399');
    if (playerId === localPlayerId) addLog('ok', `Восстановление ${node.label}: HP ${Math.round(node.hp)}/${node.maxHp}`);
  } else if (action === 'firewall-boost') {
    player.credits -= cost;
    node.firewallActive = true;
    node.shield = node.maxShield;
    addFloatingText(state, node.x, node.y, 'ACL ARMED', '#f97316');
    if (playerId === localPlayerId) addLog('ok', `ACL/Firewall правило усилено на ${node.label}`);
  }

  addRipple(state, node.x, node.y, '#34d399', 58);
  if (playerId === localPlayerId) sfx.defend();
  recomputePlayerStats(state, playerId);
  return { ok: true, cost, message: 'OK' };
}

export function buildNodeForPlayer(
  state: GameSnapshot,
  playerId: string,
  type: NodeType,
  x?: number,
  y?: number,
  autoConnectToId?: string
): { ok: boolean; node?: NetNode; link?: NetLink; error?: string } {
  const player = state.players[playerId];
  const bp = NODE_BLUEPRINTS[type];
  if (!player || !bp || !bp.buildable) return { ok: false, error: 'Нельзя построить этот тип узла.' };
  if (player.credits < bp.cost) return { ok: false, error: `Нужно $${bp.cost}, у вас $${Math.floor(player.credits)}.` };

  const owned = Object.values(state.nodes).filter((n) => n.ownerId === playerId);
  const existingOfType = owned.filter((n) => n.type === type).length;
  const label = `${bp.prefix}-${existingOfType + 1}`;
  const octet2 = player.subnet.split('.')[1] ?? '10';
  const octet4 = 20 + owned.length * 3 + Math.floor(Math.random() * 2);
  const ip = `10.${octet2}.${bp.category === 'server' ? 1 : bp.category === 'defense' ? 0 : 2}.${Math.min(254, octet4)}`;

  const anchor =
    (autoConnectToId && state.nodes[autoConnectToId]) ||
    owned.find((n) => n.type === 'switch') ||
    owned.find((n) => n.type === 'router') ||
    owned[0];

  const angle = Math.random() * Math.PI * 2;
  const nx = x ?? (anchor ? anchor.x + Math.cos(angle) * 115 : player.zoneCenter.x + (Math.random() - 0.5) * 160);
  const ny = y ?? (anchor ? anchor.y + Math.sin(angle) * 115 : player.zoneCenter.y + (Math.random() - 0.5) * 160);

  const node = createNode(playerId, type, label, ip, player.subnet, nx, ny);
  state.nodes[node.id] = node;
  player.credits -= bp.cost;

  let link: NetLink | undefined;
  if (anchor) {
    link = createLink(anchor, node, playerId);
    state.links[link.id] = link;
  }

  addRipple(state, node.x, node.y, bp.accent, 52);
  addFloatingText(state, node.x, node.y, `+${label}`, bp.accent);
  recomputePlayerStats(state, playerId);
  return { ok: true, node, link };
}

export function deleteNodeSafe(
  state: GameSnapshot,
  playerId: string,
  nodeId: string
): { ok: boolean; error?: string; deletedLinkIds: string[] } {
  const node = state.nodes[nodeId];
  if (!node || node.ownerId !== playerId) return { ok: false, error: 'Нельзя удалить чужой узел.', deletedLinkIds: [] };
  const ownedCount = Object.values(state.nodes).filter((n) => n.ownerId === playerId).length;
  if (ownedCount <= 1) return { ok: false, error: 'Нельзя удалить последний узел AS.', deletedLinkIds: [] };

  const deletedLinkIds: string[] = [];
  for (const l of Object.values(state.links)) {
    if (l.sourceId === nodeId || l.targetId === nodeId) {
      deletedLinkIds.push(l.id);
      const otherId = l.sourceId === nodeId ? l.targetId : l.sourceId;
      const other = state.nodes[otherId];
      if (other) {
        other.interfaces.forEach((iface) => {
          if (iface.connectedLinkId === l.id) iface.connectedLinkId = null;
        });
      }
      delete state.links[l.id];
    }
  }
  delete state.nodes[nodeId];
  const player = state.players[playerId];
  if (player) {
    const refund = Math.round(NODE_BLUEPRINTS[node.type].cost * 0.5);
    player.credits += refund;
    addFloatingText(state, node.x, node.y, `+$${refund}`, '#facc15');
    recomputePlayerStats(state, playerId);
  }
  return { ok: true, deletedLinkIds };
}

export function deleteLinkSafe(
  state: GameSnapshot,
  playerId: string,
  linkId: string
): { ok: boolean; error?: string; link?: NetLink; sourceLabel?: string; targetLabel?: string } {
  const link = state.links[linkId];
  if (!link) return { ok: false, error: 'Кабель не найден.' };
  const a = state.nodes[link.sourceId];
  const b = state.nodes[link.targetId];
  if (link.kind === 'backbone' || (a?.ownerId === 'isp' && b?.ownerId === 'isp')) {
    return { ok: false, error: 'Нельзя отсоединить магистральный кабель ISP-CORE.' };
  }
  const canDelete = link.ownerId === playerId || a?.ownerId === playerId || b?.ownerId === playerId;
  if (!canDelete) {
    return { ok: false, error: 'Можно отсоединять только свои кабели.' };
  }

  if (a) {
    a.interfaces.forEach((iface) => {
      if (iface.connectedLinkId === linkId) iface.connectedLinkId = null;
    });
  }
  if (b) {
    b.interfaces.forEach((iface) => {
      if (iface.connectedLinkId === linkId) iface.connectedLinkId = null;
    });
  }
  delete state.links[linkId];

  // Drop packets currently traversing the severed link
  state.packets = state.packets.filter((pkt) => {
    for (let i = 0; i < pkt.route.length - 1; i++) {
      const u = pkt.route[i];
      const v = pkt.route[i + 1];
      if ((u === link.sourceId && v === link.targetId) || (u === link.targetId && v === link.sourceId)) {
        return false;
      }
    }
    return true;
  });

  if (a && b) {
    addRipple(state, (a.x + b.x) / 2, (a.y + b.y) / 2, '#cc0000', 34);
    addFloatingText(state, (a.x + b.x) / 2, (a.y + b.y) / 2, 'UNLINKED', '#cc0000');
  }
  recomputePlayerStats(state, playerId);
  return { ok: true, link, sourceLabel: a?.label, targetLabel: b?.label };
}

export function resolvePacketArrival(
  state: GameSnapshot,
  pkt: Packet,
  localPlayerId: string,
  addLog: (level: LogEntry['level'], text: string) => void
): void {
  const targetId = pkt.route[pkt.route.length - 1];
  const target = state.nodes[targetId];
  const attacker = state.players[pkt.ownerId];
  const defender = target ? state.players[target.ownerId] : undefined;
  if (!target || !attacker || !defender) return;

  if (pkt.type === 'traffic' || pkt.type === 'defense' || pkt.type === 'alert') return;

  const spec = ATTACK_SPECS[pkt.type];
  const involvesLocal = attacker.id === localPlayerId || defender.id === localPlayerId;

  // Check real ACL rules & open ports along the route!
  const sourceNode = state.nodes[pkt.route[0]];
  const attackerIp = sourceNode?.ip ?? '10.0.0.1';
  const secVerdict = evaluateRouteSecurity(pkt.route, state.nodes, attacker, attackerIp, defender.id, pkt.type);
  if (!secVerdict.allowed) {
    defender.blocks += 1;
    defender.score += 6;
    const blkNode = secVerdict.blockedByNode ?? target;
    addRipple(state, blkNode.x, blkNode.y, '#000080', 36);
    if (involvesLocal && Math.random() < 0.45) {
      sfx.block();
      addLog(
        'drop',
        `[${secVerdict.status === 'acl-deny' ? 'ACL DENY' : 'PORT CLOSED'}] ${secVerdict.reason} (${attacker.nickname})`
      );
      addFloatingText(state, blkNode.x, blkNode.y, secVerdict.status === 'acl-deny' ? 'ACL DENY' : 'REFUSED', '#000080');
    }
    return;
  }

  // Check if attacker ASN is blocked via iptables DROP
  const isBlockedAsn = defender.blockedAsns.includes(attacker.asn);

  // Check intermediate defenses along route (firewalls, load balancers, IDS, VPN)
  const now = Date.now();
  let mitigation = 1;
  let interceptedBy: NetNode | null = null;
  for (const nodeId of pkt.route) {
    const hop = state.nodes[nodeId];
    if (!hop || hop.ownerId !== defender.id) continue;
    if (hop.isolated || (hop.offlineUntil && hop.offlineUntil > now)) continue;
    if (hop.type === 'firewall' && hop.firewallActive) {
      mitigation *= pkt.type === 'ddos' ? 0.55 : pkt.type === 'exploit' ? 0.65 : 0.75;
      interceptedBy = hop;
    } else if (hop.type === 'load-balancer' && (pkt.type === 'ddos' || pkt.type === 'sqli')) {
      mitigation *= 0.42;
      interceptedBy = hop;
    } else if (hop.type === 'vpn-gateway' && (pkt.type === 'brute' || pkt.type === 'exploit')) {
      mitigation *= 0.52;
      interceptedBy = hop;
    } else if (hop.type === 'ids-ips' && hop.ddosLoad < 55) {
      mitigation *= 0.84;
      interceptedBy = hop;
    }
  }

  if (isBlockedAsn) {
    mitigation *= 0.25;
  }

  // Blind attack penalty (reward nmap reconnaissance!)
  const wasScanned = target.discoveredBy.includes(attacker.id);
  if (!wasScanned && pkt.type !== 'scan') {
    mitigation *= 0.55;
  }

  // Honeypot trap!
  if (target.type === 'honeypot' && pkt.type !== 'scan') {
    const penalty = Math.min(attacker.credits, 35);
    attacker.credits -= penalty;
    defender.credits += penalty + 20;
    defender.blocks += 1;
    defender.score += 35;
    addRipple(state, target.x, target.y, '#ec4899', 62);
    addFloatingText(state, target.x, target.y, `TRAP! +$${penalty + 20}`, '#ec4899');
    if (involvesLocal) {
      sfx.block();
      addLog('drop', `[HONEYPOT] ${attacker.nickname} попался в ловушку ${target.label}! Потеря $${penalty}.`);
    }
    return;
  }

  if (pkt.type === 'scan') {
    if (!target.discoveredBy.includes(attacker.id)) {
      target.discoveredBy.push(attacker.id);
      attacker.score += 10;
    }
    addRipple(state, target.x, target.y, '#22d3ee', 40);
    if (attacker.id === localPlayerId) {
      addLog(
        'info',
        `[NMAP] ${target.label} (${target.ip}) HP:${Math.round(target.hp)}/${target.maxHp} SHD:${Math.round(target.shield)} PATCH:v${target.patchLevel} PORTS:[${target.openPorts.join(',')}]${target.type === 'honeypot' ? ' ⚠ HONEYPOT!' : ''}`
      );
    }
    return;
  }

  // Rock-paper-scissors modifiers
  if (pkt.type === 'exploit') {
    mitigation *= target.patchLevel === 0 ? 1.45 : Math.max(0.28, 1 - target.patchLevel * 0.26);
  } else if (pkt.type === 'sqli') {
    const isSqlTarget = target.type === 'db-server' || target.type === 'web-server' || target.type === 'rack-server';
    mitigation *= isSqlTarget ? Math.max(0.35, 1.15 - target.patchLevel * 0.22) : 0.45;
  }

  // Chance to fully DROP packet if firewall/ACL strong
  const dropChance =
    (interceptedBy ? 0.16 : 0) + (isBlockedAsn ? 0.35 : 0) + (target.patchLevel >= 3 ? 0.1 : 0);
  if (Math.random() < dropChance) {
    defender.blocks += 1;
    defender.score += 4;
    if (interceptedBy) {
      addRipple(state, interceptedBy.x, interceptedBy.y, '#f97316', 32);
    }
    if (involvesLocal && Math.random() < 0.35) {
      sfx.block();
      addLog('drop', `[DROP] ${interceptedBy?.label ?? target.label} отфильтровал ${spec.cmd.toUpperCase()} от ${attacker.nickname}`);
    }
    return;
  }

  const shieldBonus = pkt.type === 'brute' ? 1.6 : 1;
  const scaledDamage = (spec.baseDamage * pkt.power * mitigation) / spec.packetCount;
  const scaledShield = (spec.shieldDamage * pkt.power * mitigation * shieldBonus) / spec.packetCount;

  // Apply shield first, then HP
  const shieldAbsorb = Math.min(target.shield, scaledShield + scaledDamage * 0.45);
  target.shield = Math.max(0, target.shield - shieldAbsorb);
  const leftoverHpDmg = Math.max(0.5, scaledDamage - shieldAbsorb * 0.55);
  target.hp = Math.max(0, target.hp - leftoverHpDmg);
  target.ddosLoad = Math.min(100, target.ddosLoad + (spec.ddosSpike * mitigation) / spec.packetCount);
  target.lastHitAt = Date.now();

  if (spec.stealCredits > 0 && (target.type === 'db-server' || target.type === 'web-server' || target.type === 'rack-server' || pkt.type === 'hijack')) {
    const steal = Math.min(defender.credits, (spec.stealCredits * mitigation) / spec.packetCount);
    defender.credits -= steal;
    attacker.credits += steal;
  }

  if (involvesLocal && Math.random() < 0.3) sfx.hit();
  addRipple(state, target.x, target.y, spec.color, 34);

  if (target.hp <= 0) {
    const bounty = Math.round(NODE_BLUEPRINTS[target.type].cost * 0.9 + 80);
    attacker.credits += bounty;
    attacker.score += 120;
    attacker.kills += 1;
    target.hp = Math.round(target.maxHp * 0.45);
    target.shield = 0;
    target.ddosLoad = 65;
    target.compromised = true;
    const downMs = pkt.type === 'hijack' ? 30000 : 25000;
    target.offlineUntil = Date.now() + downMs;

    const msg = `${attacker.nickname} [${spec.cmd.toUpperCase()}] положил ${defender.nickname}:${target.label} на ${Math.round(downMs / 1000)}с (+$${bounty})`;
    addKillFeed(state, msg, spec.color);
    addFloatingText(state, target.x, target.y, `BREACH! +$${bounty}`, '#ef4444');
    addRipple(state, target.x, target.y, '#ef4444', 90);
    if (involvesLocal) {
      sfx.breach();
      addLog('attack', `[BREACH] ${msg}`);
    }

    // Check full AS defeat (all critical routers & revenue servers are offline/isolated)
    const nowCheck = Date.now();
    const criticalTypes: NodeType[] = ['router', 'web-server', 'db-server', 'rack-server', 'dns-server'];
    const criticalNodes = Object.values(state.nodes).filter(
      (n) => n.ownerId === defender.id && criticalTypes.includes(n.type)
    );
    const anyOnline = criticalNodes.some(
      (n) => !n.isolated && !(n.offlineUntil && n.offlineUntil > nowCheck)
    );
    if (criticalNodes.length > 0 && !anyOnline && !defender.defeated) {
      defender.defeated = true;
      defender.defeatedBy = `${attacker.nickname} (AS${attacker.asn})`;
      defender.defeatedAt = nowCheck;
      attacker.credits += 300;
      attacker.score += 350;
      const pwnMsg = `💀 ${attacker.nickname} PWNED AS${defender.asn} (${defender.nickname})! (+$300)`;
      addKillFeed(state, pwnMsg, '#cc0000');
      if (involvesLocal) {
        addLog('alert', pwnMsg);
      }
    }

    recomputePlayerStats(state, defender.id);
    recomputePlayerStats(state, attacker.id);
  }
}

export function stepSimulation(
  state: GameSnapshot,
  dt: number,
  localPlayerId: string,
  addLog: (level: LogEntry['level'], text: string) => void
): void {
  state.elapsed += dt;

  // Economy tick & gradual node recovery / DDoS decay
  for (const player of Object.values(state.players)) {
    player.credits += player.incomePerSec * dt;
    player.score += (player.incomePerSec * 0.08) * dt;
  }

  const nowMs = Date.now();
  for (const node of Object.values(state.nodes)) {
    if (node.ownerId === 'isp') continue;
    if (node.offlineUntil && node.offlineUntil <= nowMs) {
      node.offlineUntil = undefined;
      node.compromised = false;
      addFloatingText(state, node.x, node.y, 'REBOOTED', '#008800');
    }
    node.ddosLoad = Math.max(0, node.ddosLoad - (node.isolated ? 14 : 6) * dt);
    if (nowMs - node.lastHitAt > 4000) {
      node.shield = Math.min(node.maxShield, node.shield + 2.2 * dt);
      if (node.hp < node.maxHp && !node.compromised) {
        node.hp = Math.min(node.maxHp, node.hp + 1.2 * dt);
      }
    }
  }

  // Update link load visualization
  for (const l of Object.values(state.links)) {
    const a = state.nodes[l.sourceId];
    const b = state.nodes[l.targetId];
    if (!a || !b) continue;
    const baseLoad = a.isolated || b.isolated ? 0 : 4 + (a.ddosLoad + b.ddosLoad) * 0.45;
    l.loadPct = l.loadPct + (Math.min(100, baseLoad) - l.loadPct) * Math.min(1, dt * 4);
  }

  // Ambient live background traffic packets (looks like real Packet Tracer / EVE-NG)
  if (state.packets.length < 75 && Math.random() < dt * 7) {
    const playerIds = Object.keys(state.players);
    if (playerIds.length > 0) {
      const pid = playerIds[Math.floor(Math.random() * playerIds.length)];
      const pNodes = Object.values(state.nodes).filter((n) => n.ownerId === pid && !n.isolated);
      const src = pNodes[Math.floor(Math.random() * pNodes.length)];
      const dst = state.nodes['isp-core'];
      if (src && dst) {
        const route = findRoute(state.nodes, state.links, src.id, dst.id, true);
        if (route && route.length >= 2) {
          state.packets.push({
            id: makeId('tr'),
            ownerId: pid,
            targetOwnerId: 'isp',
            type: 'traffic',
            route: Math.random() < 0.5 ? route : [...route].reverse(),
            segmentIndex: 0,
            progress: 0,
            speed: 1.15 + Math.random() * 0.65,
            color: state.players[pid]?.color ?? '#38bdf8',
            power: 0,
          });
        }
      }
    }
  }

  // Step active packets
  const surviving: Packet[] = [];
  for (const pkt of state.packets) {
    pkt.progress += pkt.speed * dt;
    while (pkt.progress >= 1) {
      pkt.progress -= 1;
      pkt.segmentIndex += 1;
      if (pkt.segmentIndex >= pkt.route.length - 1) {
        resolvePacketArrival(state, pkt, localPlayerId, addLog);
        pkt.segmentIndex = -1;
        break;
      }
    }
    if (pkt.segmentIndex >= 0) surviving.push(pkt);
  }
  state.packets = surviving;

  // Step floating texts & ripples
  state.floatingTexts = state.floatingTexts.filter((ft) => {
    ft.life -= dt * 0.65;
    ft.y -= dt * 26;
    return ft.life > 0;
  });

  state.ripples = state.ripples.filter((rp) => {
    rp.life -= dt * 1.4;
    rp.radius = rp.maxRadius * (1 - rp.life * 0.85);
    return rp.life > 0;
  });

  // Periodic stat recompute every ~1.2s
  if (Math.floor(state.elapsed * 0.8) !== Math.floor((state.elapsed - dt) * 0.8)) {
    for (const pid of Object.keys(state.players)) {
      recomputePlayerStats(state, pid);
    }
  }
}

export function stepBots(
  state: GameSnapshot,
  localPlayerId: string,
  addLog: (level: LogEntry['level'], text: string) => void
): void {
  const bots = Object.values(state.players).filter((p) => p.isBot);
  const allPlayerIds = Object.keys(state.players);
  if (allPlayerIds.length < 2) return;

  for (const bot of bots) {
    // 1. Occasionally buy new nodes
    const owned = Object.values(state.nodes).filter((n) => n.ownerId === bot.id);
    if (owned.length < 11 && bot.credits > 180 && Math.random() < 0.35) {
      const pool: NodeType[] = ['web-server', 'firewall', 'pc-bot', 'ids-ips', 'load-balancer', 'honeypot', 'db-server', 'dns-server', 'vpn-gateway'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (bot.credits >= NODE_BLUEPRINTS[pick].cost) {
        buildNodeForPlayer(state, bot.id, pick);
      }
    }

    // 2. Defend damaged or overloaded own nodes
    const needy = owned.find((n) => n.ddosLoad > 35 || n.hp < n.maxHp * 0.6);
    if (needy && bot.credits >= 50) {
      if (needy.ddosLoad > 35) applyDefenseAction(state, bot.id, needy.id, 'scrub', localPlayerId, addLog);
      else applyDefenseAction(state, bot.id, needy.id, 'repair', localPlayerId, addLog);
      continue;
    }

    // 3. Patch unpatched servers
    const unpatched = owned.find((n) => (n.type === 'db-server' || n.type === 'web-server') && n.patchLevel < 2);
    if (unpatched && bot.credits > 220 && Math.random() < 0.25) {
      applyDefenseAction(state, bot.id, unpatched.id, 'patch', localPlayerId, addLog);
    }

    // 4. Launch realistic attack wave against another AS
    if (Math.random() < 0.55) {
      const enemies = allPlayerIds.filter((id) => id !== bot.id);
      const targetPid = enemies[Math.floor(Math.random() * enemies.length)];
      const targetNodes = Object.values(state.nodes).filter((n) => n.ownerId === targetPid && !n.isolated);
      if (targetNodes.length === 0) continue;
      const targetNode = targetNodes[Math.floor(Math.random() * targetNodes.length)];

      const atkTypes: AttackType[] = ['scan', 'ddos', 'brute', 'sqli', 'exploit'];
      const chosen = atkTypes[Math.floor(Math.random() * atkTypes.length)];
      const spec = ATTACK_SPECS[chosen];
      if (bot.credits >= spec.cost) {
        bot.credits -= spec.cost;
        launchAttackPackets(state, bot.id, targetNode.id, chosen, localPlayerId, addLog);
      }
    }
  }
}

export function getTimeStamp(): string {
  return nowStamp();
}
