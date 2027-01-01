import { NODE_BLUEPRINTS, PLAYER_RING_RADIUS, PLAYER_RING_SPACING, STARTING_CREDITS } from './constants';
import { buildDefaultAcl, buildDefaultServices } from './security';
import { LinkKind, NetLink, NetNode, NodeType, PlayerAS } from './types';

let uidCounter = 1;
export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createNode(
  ownerId: string,
  type: NodeType,
  label: string,
  ip: string,
  subnet: string,
  x: number,
  y: number,
  id?: string
): NetNode {
  const bp = NODE_BLUEPRINTS[type];
  return {
    id: id ?? makeId('n'),
    ownerId,
    type,
    label,
    ip,
    subnet,
    x: Math.round(x),
    y: Math.round(y),
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    shield: bp.maxShield,
    maxShield: bp.maxShield,
    patchLevel: type === 'firewall' || type === 'vpn-gateway' ? 1 : 0,
    firewallActive: type === 'firewall' || type === 'load-balancer',
    isolated: false,
    ddosLoad: 0,
    compromised: false,
    discoveredBy: [],
    openPorts: [...bp.openPorts],
    services: buildDefaultServices(bp.openPorts),
    ...(() => {
      const def = buildDefaultAcl(type, subnet);
      return { aclRules: def.rules, aclDefaultAction: def.defaultAction };
    })(),
    interfaces: bp.ports.map((p) => ({ name: p, connectedLinkId: null, status: 'up' })),
    lastHitAt: 0,
  };
}

export function nextFreePort(node: NetNode): string {
  const free = node.interfaces.find((i) => i.connectedLinkId === null);
  if (free) return free.name;
  const idx = node.interfaces.length;
  const fallbackName = `e${Math.floor(idx / 4)}/${idx % 4}`;
  node.interfaces.push({ name: fallbackName, connectedLinkId: null, status: 'up' });
  return fallbackName;
}

export function createLink(
  source: NetNode,
  target: NetNode,
  ownerId: string,
  kind?: LinkKind,
  id?: string
): NetLink {
  const linkId = id ?? makeId('l');
  const sp = nextFreePort(source);
  const tp = nextFreePort(target);
  const srcIf = source.interfaces.find((i) => i.name === sp);
  const tgtIf = target.interfaces.find((i) => i.name === tp);
  if (srcIf) srcIf.connectedLinkId = linkId;
  if (tgtIf) tgtIf.connectedLinkId = linkId;

  const chosenKind: LinkKind =
    kind ??
    (source.type === 'cloud-isp' || target.type === 'cloud-isp'
      ? 'serial'
      : source.type === 'vpn-gateway' || target.type === 'vpn-gateway'
      ? 'tunnel'
      : source.type === 'firewall' || target.type === 'firewall'
      ? 'fiber'
      : 'ethernet');

  const bandwidthMbps =
    chosenKind === 'backbone' ? 10000 : chosenKind === 'fiber' ? 1000 : chosenKind === 'serial' ? 500 : chosenKind === 'tunnel' ? 400 : 1000;

  return {
    id: linkId,
    sourceId: source.id,
    targetId: target.id,
    sourcePort: sp,
    targetPort: tp,
    kind: chosenKind,
    bandwidthMbps,
    loadPct: 4,
    ownerId,
  };
}

export function createBackbone(): { nodes: NetNode[]; links: NetLink[] } {
  const ispCore = createNode('isp', 'cloud-isp', 'ISP-CORE', '203.0.113.1', '203.0.113.0/24', 0, 0, 'isp-core');
  ispCore.interfaces = Array.from({ length: 32 }, (_, i) => ({
    name: `ge${Math.floor(i / 8)}/${i % 8}`,
    connectedLinkId: null,
    status: 'up' as const,
  }));
  const ixpEu = createNode('isp', 'router', 'IXP-EU', '203.0.113.10', '203.0.113.0/24', -140, -90, 'isp-eu');
  const ixpUs = createNode('isp', 'router', 'IXP-US', '203.0.113.20', '203.0.113.0/24', 140, -90, 'isp-us');
  const ixpAs = createNode('isp', 'router', 'IXP-ASIA', '203.0.113.30', '203.0.113.0/24', 0, 125, 'isp-asia');
  [ixpEu, ixpUs, ixpAs].forEach((n) => {
    n.maxHp = 9999;
    n.hp = 9999;
    n.maxShield = 9999;
    n.shield = 9999;
    n.interfaces = Array.from({ length: 24 }, (_, i) => ({
      name: `s${Math.floor(i / 6)}/${i % 6}`,
      connectedLinkId: null,
      status: 'up' as const,
    }));
  });

  const links = [
    createLink(ispCore, ixpEu, 'isp', 'backbone', 'l-isp-eu'),
    createLink(ispCore, ixpUs, 'isp', 'backbone', 'l-isp-us'),
    createLink(ispCore, ixpAs, 'isp', 'backbone', 'l-isp-as'),
    createLink(ixpEu, ixpUs, 'isp', 'backbone', 'l-eu-us'),
    createLink(ixpUs, ixpAs, 'isp', 'backbone', 'l-us-as'),
    createLink(ixpAs, ixpEu, 'isp', 'backbone', 'l-as-eu'),
  ];
  return { nodes: [ispCore, ixpEu, ixpUs, ixpAs], links };
}

export function pickSectorPosition(existingPlayers: PlayerAS[]): { angle: number; x: number; y: number } {
  // Deterministic non-overlapping ring slots with minimum Euclidean spacing
  const minSpacing = 520;
  const ringCapacity = [6, 12, 18, 24, 30];

  for (let ring = 0; ring < ringCapacity.length; ring++) {
    const cap = ringCapacity[ring];
    const radius = PLAYER_RING_RADIUS + ring * PLAYER_RING_SPACING;
    const phase = ring * (Math.PI / cap);

    for (let i = 0; i < cap; i++) {
      const angle = (i / cap) * Math.PI * 2 + phase;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const overlaps = existingPlayers.some((p) => Math.hypot(p.zoneCenter.x - x, p.zoneCenter.y - y) < minSpacing);
      if (!overlaps) {
        return { angle, x, y };
      }
    }
  }

  const fallbackAngle = Math.random() * Math.PI * 2;
  const fallbackRadius = PLAYER_RING_RADIUS + ringCapacity.length * PLAYER_RING_SPACING;
  return {
    angle: fallbackAngle,
    x: Math.cos(fallbackAngle) * fallbackRadius,
    y: Math.sin(fallbackAngle) * fallbackRadius,
  };
}

export function generateStarterAS(
  playerId: string,
  nickname: string,
  color: string,
  existingPlayers: PlayerAS[],
  isBot = false,
  ispNodes: NetNode[] = []
): { player: PlayerAS; nodes: NetNode[]; links: NetLink[] } {
  const asnBase = 65001 + ((existingPlayers.length * 7 + Math.floor(Math.random() * 40)) % 490);
  const octet2 = (asnBase - 64990) % 240;
  const subnet = `10.${octet2}.0.0/24`;
  const sector = pickSectorPosition(existingPlayers);

  // Unit vector pointing from ISP Core outward to the player's AS
  const ux = Math.cos(sector.angle);
  const uy = Math.sin(sector.angle);
  // Perpendicular tangent vector
  const px = -uy;
  const py = ux;

  const at = (radial: number, lateral: number) => ({
    x: sector.x + ux * radial + px * lateral,
    y: sector.y + uy * radial + py * lateral,
  });

  const pR = at(-150, 0);
  const pFW = at(-60, 0);
  const pSW = at(30, 0);
  const pWeb = at(125, -95);
  const pDb = at(135, 0);
  const pBot = at(125, 95);

  const shortTag = nickname.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'AS';

  const r1 = createNode(playerId, 'router', `R1-${shortTag}`, `10.${octet2}.0.1`, subnet, pR.x, pR.y, `${playerId}-r1`);
  const fw = createNode(playerId, 'firewall', `FW-${shortTag}`, `10.${octet2}.0.2`, subnet, pFW.x, pFW.y, `${playerId}-fw`);
  const sw = createNode(playerId, 'switch', `DSW-1`, `10.${octet2}.0.10`, subnet, pSW.x, pSW.y, `${playerId}-sw1`);
  const web = createNode(playerId, 'web-server', `WEB-1`, `10.${octet2}.1.10`, `10.${octet2}.1.0/24`, pWeb.x, pWeb.y, `${playerId}-web1`);
  const db = createNode(playerId, 'db-server', `DB-1`, `10.${octet2}.2.20`, `10.${octet2}.2.0/24`, pDb.x, pDb.y, `${playerId}-db1`);
  const bot = createNode(playerId, 'pc-bot', `BOT-1`, `10.${octet2}.1.50`, `10.${octet2}.1.0/24`, pBot.x, pBot.y, `${playerId}-bot1`);

  const nodes = [r1, fw, sw, web, db, bot];

  // Connect edge router to nearest IXP router
  let nearestIsp = ispNodes.find((n) => n.id !== 'isp-core') ?? ispNodes[0];
  let bestDist = Infinity;
  for (const cand of ispNodes) {
    if (cand.id === 'isp-core') continue;
    const d = Math.hypot(cand.x - r1.x, cand.y - r1.y);
    if (d < bestDist) {
      bestDist = d;
      nearestIsp = cand;
    }
  }

  const links: NetLink[] = [
    createLink(r1, fw, playerId, 'fiber', `${playerId}-l1`),
    createLink(fw, sw, playerId, 'fiber', `${playerId}-l2`),
    createLink(sw, web, playerId, 'ethernet', `${playerId}-l3`),
    createLink(sw, db, playerId, 'ethernet', `${playerId}-l4`),
    createLink(sw, bot, playerId, 'ethernet', `${playerId}-l5`),
  ];

  if (nearestIsp) {
    links.push(createLink(nearestIsp, r1, playerId, 'serial', `${playerId}-uplink`));
  }

  const now = Date.now();
  const player: PlayerAS = {
    id: playerId,
    nickname,
    asn: asnBase,
    color,
    subnet,
    sectorAngle: sector.angle,
    credits: isBot ? STARTING_CREDITS + 100 : STARTING_CREDITS,
    score: 100,
    incomePerSec: 34,
    bandwidthMbps: 1000,
    attackPower: 20,
    defenseRating: 38,
    kills: 0,
    blocks: 0,
    isBot,
    joinedAt: now,
    lastSeen: now,
    blockedAsns: [],
    zoneCenter: { x: sector.x, y: sector.y },
    zoneRadius: 215,
  };

  return { player, nodes, links };
}
