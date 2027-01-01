export type NodeType =
  | 'router'
  | 'switch'
  | 'firewall'
  | 'web-server'
  | 'db-server'
  | 'cloud-isp'
  | 'pc-bot'
  | 'ids-ips'
  | 'load-balancer'
  | 'honeypot'
  | 'dns-server'
  | 'rack-server'
  | 'vpn-gateway';

export type AttackType = 'scan' | 'ddos' | 'sqli' | 'exploit' | 'brute' | 'hijack';
export type DefenseType = 'patch' | 'scrub' | 'repair' | 'firewall-boost' | 'isolate';

export type LinkKind = 'ethernet' | 'serial' | 'fiber' | 'tunnel' | 'backbone';

export type ToolMode =
  | 'select'
  | 'cable'
  | 'attack'
  | 'delete';

export interface NetworkInterface {
  name: string; // e.g. e0/0, s0/0, ge0/1
  connectedLinkId: string | null;
  status: 'up' | 'admin-down' | 'congested';
}

export type AclProtocol = 'any' | 'tcp' | 'udp' | 'icmp' | 'bgp';

export interface AclRule {
  id: string;
  action: 'permit' | 'deny';
  protocol: AclProtocol;
  port: number | 'any';
  source: string; // 'any' | 'AS65012' | '10.12.0.0/24' | '10.12.1.10'
}

export interface NodeService {
  port: number;
  name: string; // SSH, HTTP, HTTPS, PostgreSQL, BGP, DNS...
  protocol: AclProtocol;
  enabled: boolean;
  essential: boolean; // if disabled, hurts node income/function
}

export interface NetNode {
  id: string;
  ownerId: string; // player id or 'isp'
  type: NodeType;
  label: string; // R1, DSW-1, WEB-1, FW-EDGE
  ip: string;
  subnet: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  patchLevel: number; // 0..3
  firewallActive: boolean;
  isolated: boolean;
  ddosLoad: number; // 0..100 congestion
  compromised: boolean;
  discoveredBy: string[]; // player IDs who scanned this node
  openPorts: number[];
  services: NodeService[];
  aclRules: AclRule[];
  aclDefaultAction: 'permit' | 'deny';
  interfaces: NetworkInterface[];
  lastHitAt: number;
  offlineUntil?: number;
  statusText?: string;
}

export interface AttackForecast {
  reachable: boolean;
  route: string[];
  defenseHops: Array<{ id: string; label: string; type: NodeType }>;
  isScanned: boolean;
  isBlockedAsn: boolean;
  blindPenalty: boolean;
  estimatedDmgPct: number;
  dropChancePct: number;
  recommended: AttackType;
  hint: string;
  aclStatus: 'allowed' | 'acl-deny' | 'port-closed';
  aclReason?: string;
  targetPort?: number;
  targetProto?: AclProtocol;
}

export interface IncomingThreat {
  id: string;
  attackerId: string;
  attackerName: string;
  attackerAsn: number;
  targetNodeId: string;
  targetLabel: string;
  attackType: AttackType;
  timestamp: number;
}

export interface NetLink {
  id: string;
  sourceId: string;
  targetId: string;
  sourcePort: string;
  targetPort: string;
  kind: LinkKind;
  bandwidthMbps: number;
  loadPct: number; // 0..100
  ownerId: string;
}

export interface Packet {
  id: string;
  ownerId: string;
  targetOwnerId: string;
  type: AttackType | 'traffic' | 'defense' | 'alert';
  route: string[]; // ordered node IDs
  segmentIndex: number;
  progress: number; // 0..1 along current segment
  speed: number; // segments per second
  color: string;
  power: number;
  blocked?: boolean;
  label?: string;
}

export interface PlayerAS {
  id: string;
  nickname: string;
  asn: number; // e.g. 65012
  color: string;
  subnet: string; // e.g. 10.12.0.0/24
  sectorAngle: number; // angle around IXP core
  credits: number;
  score: number;
  incomePerSec: number;
  bandwidthMbps: number;
  attackPower: number;
  defenseRating: number;
  kills: number;
  blocks: number;
  isBot: boolean;
  joinedAt: number;
  lastSeen: number;
  blockedAsns: number[]; // iptables DROP rules
  zoneCenter: { x: number; y: number };
  zoneRadius: number;
  defeated?: boolean;
  defeatedBy?: string;
  defeatedAt?: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'ok' | 'warn' | 'alert' | 'attack' | 'system' | 'drop';
  text: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number; // 0..1
}

export interface AlertRipple {
  id: string;
  x: number;
  y: number;
  color: string;
  radius: number;
  maxRadius: number;
  life: number;
}

export interface KillFeedItem {
  id: string;
  text: string;
  color: string;
  timestamp: number;
}

export interface GameSnapshot {
  room: string;
  players: Record<string, PlayerAS>;
  nodes: Record<string, NetNode>;
  links: Record<string, NetLink>;
  packets: Packet[];
  floatingTexts: FloatingText[];
  ripples: AlertRipple[];
  killFeed: KillFeedItem[];
  elapsed: number;
}

export interface NetEvent {
  kind:
    | 'player_upsert'
    | 'player_leave'
    | 'player_stats'
    | 'node_upsert'
    | 'node_move'
    | 'node_config'
    | 'node_delete'
    | 'link_upsert'
    | 'link_delete'
    | 'attack_launch'
    | 'defense_action'
    | 'node_damage'
    | 'state_request'
    | 'state_snapshot'
    | 'killfeed'
    | 'chat';
  senderId: string;
  timestamp: number;
  payload: unknown;
}
