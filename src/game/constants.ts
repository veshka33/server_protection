import { AttackType, LinkKind, NodeType } from './types';

export interface NodeBlueprint {
  type: NodeType;
  name: string;
  shortName: string;
  prefix: string;
  cost: number;
  maxHp: number;
  maxShield: number;
  incomePerSec: number;
  attackBonus: number;
  defenseBonus: number;
  bandwidthBonus: number;
  ports: string[];
  openPorts: number[];
  defaultLinkKind: LinkKind;
  description: string;
  accent: string;
  category: 'core' | 'server' | 'defense' | 'offense';
  buildable: boolean;
}

export const NODE_BLUEPRINTS: Record<NodeType, NodeBlueprint> = {
  'cloud-isp': {
    type: 'cloud-isp',
    name: 'ISP / IXP Cloud',
    shortName: 'Cloud',
    prefix: 'ISP',
    cost: 0,
    maxHp: 9999,
    maxShield: 9999,
    incomePerSec: 0,
    attackBonus: 0,
    defenseBonus: 0,
    bandwidthBonus: 10000,
    ports: ['s0/0', 's0/1', 's0/2', 's0/3', 'ge0/0', 'ge0/1', 'ge0/2', 'ge0/3', 'ge1/0', 'ge1/1', 'ge1/2', 'ge1/3'],
    openPorts: [179],
    defaultLinkKind: 'backbone',
    description: 'Центральный магистральный узел Интернета (BGP Core).',
    accent: '#94a3b8',
    category: 'core',
    buildable: false,
  },
  router: {
    type: 'router',
    name: 'Router',
    shortName: 'Router',
    prefix: 'R',
    cost: 120,
    maxHp: 220,
    maxShield: 80,
    incomePerSec: 1,
    attackBonus: 2,
    defenseBonus: 6,
    bandwidthBonus: 300,
    ports: ['s0/0', 'e0/0', 'e0/1', 'e0/2', 'ge0/0'],
    openPorts: [22, 179],
    defaultLinkKind: 'serial',
    description: 'Маршрутизатор L3: связывает подсети, увеличивает пропускную способность и число портов.',
    accent: '#38bdf8',
    category: 'core',
    buildable: true,
  },
  switch: {
    type: 'switch',
    name: 'Switch L2/L3',
    shortName: 'Switch',
    prefix: 'DSW',
    cost: 75,
    maxHp: 170,
    maxShield: 50,
    incomePerSec: 0,
    attackBonus: 0,
    defenseBonus: 4,
    bandwidthBonus: 200,
    ports: ['e0/0', 'e0/1', 'e0/2', 'e0/3', 'e1/0', 'e1/1'],
    openPorts: [22, 161],
    defaultLinkKind: 'ethernet',
    description: 'Коммутатор доступа: 6 портов для подключения серверов, firewall и рабочих станций.',
    accent: '#34d399',
    category: 'core',
    buildable: true,
  },
  firewall: {
    type: 'firewall',
    name: 'Firewall / ACL',
    shortName: 'Firewall',
    prefix: 'FW',
    cost: 140,
    maxHp: 260,
    maxShield: 160,
    incomePerSec: 0,
    attackBonus: 0,
    defenseBonus: 28,
    bandwidthBonus: 120,
    ports: ['eth0', 'eth1', 'eth2', 'mgmt'],
    openPorts: [443],
    defaultLinkKind: 'fiber',
    description: 'Фильтрует DDoS и Exploit пакеты на пути к серверам. Снижает входящий урон на 35–55%.',
    accent: '#f97316',
    category: 'defense',
    buildable: true,
  },
  'web-server': {
    type: 'web-server',
    name: 'Web Server',
    shortName: 'Web',
    prefix: 'WEB',
    cost: 110,
    maxHp: 150,
    maxShield: 40,
    incomePerSec: 10,
    attackBonus: 0,
    defenseBonus: 2,
    bandwidthBonus: 80,
    ports: ['eth0', 'eth1'],
    openPorts: [80, 443, 22],
    defaultLinkKind: 'ethernet',
    description: 'Публичный веб-сервер: приносит +10 $/сек и очки, но уязвим для DDoS и exploit.',
    accent: '#60a5fa',
    category: 'server',
    buildable: true,
  },
  'db-server': {
    type: 'db-server',
    name: 'Database Server',
    shortName: 'DB',
    prefix: 'DB',
    cost: 190,
    maxHp: 190,
    maxShield: 70,
    incomePerSec: 20,
    attackBonus: 0,
    defenseBonus: 5,
    bandwidthBonus: 60,
    ports: ['eth0', 'eth1'],
    openPorts: [5432, 3306, 22],
    defaultLinkKind: 'ethernet',
    description: 'База данных: мощный доход +20 $/сек. Берегите от SQL-инъекций и ставьте за Firewall!',
    accent: '#3b82f6',
    category: 'server',
    buildable: true,
  },
  'dns-server': {
    type: 'dns-server',
    name: 'DNS / NTP Server',
    shortName: 'DNS',
    prefix: 'DNS',
    cost: 130,
    maxHp: 140,
    maxShield: 50,
    incomePerSec: 7,
    attackBonus: 5,
    defenseBonus: 6,
    bandwidthBonus: 140,
    ports: ['eth0', 'eth1'],
    openPorts: [53, 123],
    defaultLinkKind: 'ethernet',
    description: 'Ускоряет маршрутизацию ваших пакетов и даёт стабильный доход +7 $/сек.',
    accent: '#a78bfa',
    category: 'server',
    buildable: true,
  },
  'rack-server': {
    type: 'rack-server',
    name: 'DC Rack Server',
    shortName: 'Rack DC',
    prefix: 'DC',
    cost: 340,
    maxHp: 320,
    maxShield: 120,
    incomePerSec: 36,
    attackBonus: 8,
    defenseBonus: 8,
    bandwidthBonus: 250,
    ports: ['ge0/0', 'ge0/1', 'ge0/2'],
    openPorts: [443, 8080, 9100],
    defaultLinkKind: 'fiber',
    description: 'Тяжёлый серверный шкаф дата-центра: огромный доход (+36 $/сек) и высокий HP.',
    accent: '#22d3ee',
    category: 'server',
    buildable: true,
  },
  'load-balancer': {
    type: 'load-balancer',
    name: 'Load Balancer / WAF',
    shortName: 'LB/WAF',
    prefix: 'LB',
    cost: 185,
    maxHp: 210,
    maxShield: 120,
    incomePerSec: 0,
    attackBonus: 0,
    defenseBonus: 22,
    bandwidthBonus: 220,
    ports: ['ge0/0', 'ge0/1', 'ge0/2', 'ge0/3'],
    openPorts: [80, 443],
    defaultLinkKind: 'fiber',
    description: 'Распределяет DDoS-нагрузку и гасит SQLi/HTTP-флуд на подключённых серверах.',
    accent: '#2dd4bf',
    category: 'defense',
    buildable: true,
  },
  'ids-ips': {
    type: 'ids-ips',
    name: 'IDS / IPS Sensor',
    shortName: 'IDS/IPS',
    prefix: 'IDS',
    cost: 160,
    maxHp: 170,
    maxShield: 90,
    incomePerSec: 0,
    attackBonus: 4,
    defenseBonus: 18,
    bandwidthBonus: 80,
    ports: ['span0', 'eth0', 'eth1'],
    openPorts: [514],
    defaultLinkKind: 'ethernet',
    description: 'Обнаруживает сканирования и атаки, замедляет вражеские пакеты и усиливает защиту сети.',
    accent: '#facc15',
    category: 'defense',
    buildable: true,
  },
  honeypot: {
    type: 'honeypot',
    name: 'Honeypot Decoy',
    shortName: 'Honeypot',
    prefix: 'HPOT',
    cost: 150,
    maxHp: 160,
    maxShield: 40,
    incomePerSec: 2,
    attackBonus: 0,
    defenseBonus: 14,
    bandwidthBonus: 40,
    ports: ['eth0'],
    openPorts: [21, 22, 23, 80, 3306],
    defaultLinkKind: 'ethernet',
    description: 'Приманка: атакующие её теряют деньги, раскрывают свой AS и получают контр-урон.',
    accent: '#ec4899',
    category: 'defense',
    buildable: true,
  },
  'vpn-gateway': {
    type: 'vpn-gateway',
    name: 'VPN / IPsec Gateway',
    shortName: 'VPN GW',
    prefix: 'VPN',
    cost: 175,
    maxHp: 210,
    maxShield: 140,
    incomePerSec: 2,
    attackBonus: 6,
    defenseBonus: 16,
    bandwidthBonus: 150,
    ports: ['tun0', 'tun1', 'eth0', 'eth1'],
    openPorts: [500, 4500],
    defaultLinkKind: 'tunnel',
    description: 'Шифрует трафик через IPsec-туннели, удваивая сопротивление brute-force и exploit.',
    accent: '#818cf8',
    category: 'defense',
    buildable: true,
  },
  'pc-bot': {
    type: 'pc-bot',
    name: 'Attack Rig / Bot PC',
    shortName: 'Bot PC',
    prefix: 'BOT',
    cost: 125,
    maxHp: 110,
    maxShield: 25,
    incomePerSec: 3,
    attackBonus: 18,
    defenseBonus: 0,
    bandwidthBonus: 60,
    ports: ['eth0'],
    openPorts: [22],
    defaultLinkKind: 'ethernet',
    description: 'Боевая рабочая станция / ботнет-узел: усиливает все ваши атаки (+18 ATK) и скорость скана.',
    accent: '#ef4444',
    category: 'offense',
    buildable: true,
  },
};

export interface AttackSpec {
  type: AttackType;
  label: string;
  cmd: string;
  cost: number;
  cooldownSec: number;
  packetCount: number;
  speed: number;
  baseDamage: number;
  shieldDamage: number;
  ddosSpike: number;
  stealCredits: number;
  color: string;
  description: string;
}

export const ATTACK_SPECS: Record<AttackType, AttackSpec> = {
  scan: {
    type: 'scan',
    label: 'Port Scan',
    cmd: 'nmap',
    cost: 15,
    cooldownSec: 1.5,
    packetCount: 3,
    speed: 2.8,
    baseDamage: 0,
    shieldDamage: 4,
    ddosSpike: 4,
    stealCredits: 0,
    color: '#006688',
    description: 'Раскрывает открытые порты, HP, патч-уровень и топологию врага.',
  },
  ddos: {
    type: 'ddos',
    label: 'DDoS Flood',
    cmd: 'ddos',
    cost: 55,
    cooldownSec: 3.5,
    packetCount: 10,
    speed: 2.0,
    baseDamage: 24,
    shieldDamage: 18,
    ddosSpike: 42,
    stealCredits: 0,
    color: '#cc4400',
    description: 'Заваливает узел трафиком, сбивая доход и перегружая каналы.',
  },
  sqli: {
    type: 'sqli',
    label: 'SQL Injection',
    cmd: 'sqli',
    cost: 80,
    cooldownSec: 4.5,
    packetCount: 4,
    speed: 1.8,
    baseDamage: 36,
    shieldDamage: 12,
    ddosSpike: 10,
    stealCredits: 65,
    color: '#996600',
    description: 'Бьёт по Web/DB серверам и ворует кредиты напрямую у владельца.',
  },
  exploit: {
    type: 'exploit',
    label: '0-Day Exploit',
    cmd: 'exploit',
    cost: 110,
    cooldownSec: 5.5,
    packetCount: 3,
    speed: 2.3,
    baseDamage: 68,
    shieldDamage: 32,
    ddosSpike: 12,
    stealCredits: 30,
    color: '#b91c1c',
    description: 'Критический удар по непропатченным узлам. Patch снижает урон!',
  },
  brute: {
    type: 'brute',
    label: 'SSH Brute',
    cmd: 'brute',
    cost: 45,
    cooldownSec: 3.0,
    packetCount: 6,
    speed: 2.6,
    baseDamage: 16,
    shieldDamage: 48,
    ddosSpike: 14,
    stealCredits: 20,
    color: '#6b21a8',
    description: 'Быстро выбивает щит (Shield) и авторизацию перед основным взломом.',
  },
  hijack: {
    type: 'hijack',
    label: 'BGP Hijack',
    cmd: 'hijack',
    cost: 130,
    cooldownSec: 7.0,
    packetCount: 5,
    speed: 1.5,
    baseDamage: 52,
    shieldDamage: 45,
    ddosSpike: 25,
    stealCredits: 120,
    color: '#006633',
    description: 'Перехват маршрута: при добивании узла приносит огромную награду и захват.',
  },
};

export const PLAYER_COLORS = [
  '#0055cc', // classic win blue
  '#008040', // forest green
  '#cc4400', // burnt orange
  '#6600aa', // royal purple
  '#b80066', // magenta
  '#996600', // ochre amber
  '#007788', // win98 teal
  '#b22222', // firebrick red
  '#4d7c0f', // olive green
  '#1d4ed8', // cobalt
];

export const BOT_NAMES = [
  'ShadowBGP',
  'NullRoute_99',
  'PacketStorm',
  'CiscoKid',
  'RootKitten',
  'RedTeam_EU',
  'AS65500_Core',
  'ZeroDayFox',
  'NetNinja',
  'SYN_Flooder',
  'FirewallBro',
  'Tracer_X',
];

export const ROOM_OPTIONS = [
  { id: 'global-eu', label: 'Global-EU (Main)' },
  { id: 'global-us', label: 'Global-US' },
  { id: 'cyber-arena', label: 'Cyber-Arena-1' },
];

export const WORLD_BACKBONE_RADIUS = 190;
export const PLAYER_RING_RADIUS = 720;
export const PLAYER_RING_SPACING = 560;
export const STARTING_CREDITS = 320;
export const MAX_BOTS_LOCAL = 6;
export const MAX_BOTS_ONLINE = 3;
