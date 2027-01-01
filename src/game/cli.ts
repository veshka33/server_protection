import { ATTACK_SPECS, NODE_BLUEPRINTS } from './constants';
import { previewAttackOutcome } from './simulation';
import { AclProtocol, AclRule, AttackType, DefenseType, GameSnapshot, LogEntry, NetNode, NodeType } from './types';

export interface CliCallbacks {
  getState: () => GameSnapshot;
  getPlayerId: () => string;
  getSelectedNodeId: () => string | null;
  selectNode: (id: string | null) => void;
  focusNode: (id: string) => void;
  launchAttack: (targetNodeId: string, attackType: AttackType) => void;
  applyDefense: (nodeId: string, action: DefenseType) => void;
  buyNode: (type: NodeType) => void;
  connectNodes: (idA: string, idB: string) => void;
  disconnectNodes: (idA: string, idB: string) => void;
  toggleBlockAsn: (asn: number) => void;
  addAclRule: (nodeId: string, rule: Omit<AclRule, 'id'>) => void;
  deleteAclRule: (nodeId: string, index1Based: number) => void;
  setAclDefault: (nodeId: string, action: 'permit' | 'deny') => void;
  toggleServicePort: (nodeId: string, port: number, enabled?: boolean) => void;
  addLog: (level: LogEntry['level'], text: string) => void;
  clearLogs: () => void;
}

const NODE_ALIASES: Record<string, NodeType> = {
  router: 'router',
  r: 'router',
  switch: 'switch',
  sw: 'switch',
  firewall: 'firewall',
  fw: 'firewall',
  web: 'web-server',
  'web-server': 'web-server',
  db: 'db-server',
  'db-server': 'db-server',
  dns: 'dns-server',
  'dns-server': 'dns-server',
  rack: 'rack-server',
  dc: 'rack-server',
  'rack-server': 'rack-server',
  lb: 'load-balancer',
  waf: 'load-balancer',
  'load-balancer': 'load-balancer',
  ids: 'ids-ips',
  ips: 'ids-ips',
  'ids-ips': 'ids-ips',
  honeypot: 'honeypot',
  hpot: 'honeypot',
  vpn: 'vpn-gateway',
  'vpn-gateway': 'vpn-gateway',
  bot: 'pc-bot',
  pc: 'pc-bot',
  'pc-bot': 'pc-bot',
};

function findNode(state: GameSnapshot, query: string, preferOwnerId?: string): NetNode | null {
  if (!query) return null;
  const q = query.trim().toLowerCase();
  const all = Object.values(state.nodes);

  // Exact match on label or IP
  const exactOwned = preferOwnerId
    ? all.find((n) => n.ownerId === preferOwnerId && (n.label.toLowerCase() === q || n.ip === q))
    : undefined;
  if (exactOwned) return exactOwned;
  const exactAny = all.find((n) => n.label.toLowerCase() === q || n.ip === q);
  if (exactAny) return exactAny;

  // Player nickname match -> target their router/web/db
  const player = Object.values(state.players).find(
    (p) => p.nickname.toLowerCase() === q || p.nickname.toLowerCase().includes(q) || `as${p.asn}` === q
  );
  if (player) {
    const pNodes = all.filter((n) => n.ownerId === player.id);
    return (
      pNodes.find((n) => n.type === 'db-server') ??
      pNodes.find((n) => n.type === 'web-server') ??
      pNodes.find((n) => n.type === 'router') ??
      pNodes[0] ??
      null
    );
  }

  // Partial label or IP match
  const partialOwned = preferOwnerId
    ? all.find((n) => n.ownerId === preferOwnerId && (n.label.toLowerCase().includes(q) || n.ip.includes(q)))
    : undefined;
  if (partialOwned) return partialOwned;

  return all.find((n) => n.label.toLowerCase().includes(q) || n.ip.includes(q)) ?? null;
}

export function executeCliCommand(raw: string, cb: CliCallbacks): void {
  const input = raw.trim();
  if (!input) return;
  cb.addLog('system', `root@netwar:~# ${input}`);

  const parts = input.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);
  const state = cb.getState();
  const pid = cb.getPlayerId();
  const me = state.players[pid];
  const selectedId = cb.getSelectedNodeId();

  if (cmd === 'clear' || cmd === 'cls') {
    cb.clearLogs();
    return;
  }

  if (cmd === 'help' || cmd === '?') {
    cb.addLog('info', '═══ NetWar.io CLI Commands (Hybrid Cisco IOS / Linux) ═══');
    cb.addLog('info', '  status / whoami               — сводка вашего AS, кредитов и защиты');
    cb.addLog('info', '  players / whois [nick|AS]     — список онлайн-игроков и ASN');
    cb.addLog('info', '  ls                            — список ваших узлов и IP');
    cb.addLog('info', '  nmap|scan <target|ip|nick>    — сканировать вражеский узел ($15)');
    cb.addLog('info', '  ddos|sqli|exploit|brute|hijack <target> — запустить атаку по кабелям');
    cb.addLog('info', '  buy <router|sw|fw|web|db|dns|rack|lb|ids|hpot|vpn|bot> — купить узел');
    cb.addLog('info', '  connect <nodeA> <nodeB>       — соединить два узла кабелем');
    cb.addLog('info', '  disconnect <nodeA> <nodeB>    — отсоединить кабель между узлами');
    cb.addLog('info', '  patch|scrub|repair|shutdown [node] — защита/ремонт/изоляция узла');
    cb.addLog('info', '  acl <node> [permit|deny proto port src] — правила Firewall/ACL');
    cb.addLog('info', '  acl <node> del <#> | default <permit|deny>');
    cb.addLog('info', '  ports <node> | port <node> <num> <open|close> — управление портами');
    cb.addLog('info', '  route <target> [ddos|sqli|brute|exploit|hijack] — проверка ACL маршрута');
    cb.addLog('info', '  iptables drop <ASN>           — блокировать/разблокировать трафик от ASN');
    cb.addLog('info', '  goto <node|nick>              — сфокусировать камеру на узле');
    cb.addLog('info', '  clear                         — очистить терминал');
    return;
  }

  if (cmd === 'whoami' || cmd === 'status') {
    if (!me) return;
    const myNodes = Object.values(state.nodes).filter((n) => n.ownerId === pid).length;
    cb.addLog(
      'ok',
      `${me.nickname} | AS${me.asn} | ${me.subnet} | $${Math.floor(me.credits)} (+$${me.incomePerSec}/s) | Nodes:${myNodes} | ATK:${me.attackPower} | DEF:${me.defenseRating} | Blocked:[${me.blockedAsns.map((a) => `AS${a}`).join(',') || 'none'}]`
    );
    return;
  }

  if (cmd === 'players' || cmd === 'whois') {
    if (args[0]) {
      const target = Object.values(state.players).find(
        (p) =>
          p.nickname.toLowerCase().includes(args[0].toLowerCase()) ||
          `as${p.asn}` === args[0].toLowerCase() ||
          String(p.asn) === args[0]
      );
      if (!target) {
        cb.addLog('warn', `Игрок/AS "${args[0]}" не найден.`);
        return;
      }
      const nodes = Object.values(state.nodes).filter((n) => n.ownerId === target.id);
      cb.addLog(
        'info',
        `WHOIS ${target.nickname} (AS${target.asn}) ${target.isBot ? '[BOT]' : '[ONLINE]'} | Subnet: ${target.subnet} | Score: ${Math.floor(target.score)} | Nodes: ${nodes.length}`
      );
      nodes.forEach((n) => {
        const revealed = target.id === pid || n.discoveredBy.includes(pid);
        cb.addLog(
          'info',
          `  - ${n.label.padEnd(10)} ${n.ip.padEnd(15)} ${n.type.padEnd(13)} ${revealed ? `HP:${Math.round(n.hp)}/${n.maxHp} v${n.patchLevel}` : '[hidden — run nmap]'}`
        );
      });
      return;
    }

    const sorted = Object.values(state.players).sort((a, b) => b.score - a.score);
    sorted.forEach((p, idx) => {
      cb.addLog('info', `  #${idx + 1} AS${p.asn} ${p.nickname.padEnd(14)} ${p.subnet.padEnd(15)} Score:${Math.floor(p.score)} ${p.isBot ? '[AI]' : '[LIVE]'}`);
    });
    return;
  }

  if (cmd === 'ls' || cmd === 'show') {
    const owned = Object.values(state.nodes).filter((n) => n.ownerId === pid);
    owned.forEach((n) => {
      cb.addLog(
        'info',
        `  ${n.label.padEnd(10)} ${n.ip.padEnd(14)} HP:${Math.round(n.hp)}/${n.maxHp} SHD:${Math.round(n.shield)} DDoS:${Math.round(n.ddosLoad)}% v${n.patchLevel} ${n.isolated ? '[ADMIN-DOWN]' : '[UP]'}`
      );
    });
    return;
  }

  if (cmd === 'goto' || cmd === 'cd') {
    const target = findNode(state, args.join(' '), pid);
    if (!target) {
      cb.addLog('warn', `Узел "${args.join(' ')}" не найден.`);
      return;
    }
    cb.selectNode(target.id);
    cb.focusNode(target.id);
    cb.addLog('ok', `Фокус камеры: ${target.label} (${target.ip})`);
    return;
  }

  if (cmd === 'ping' || cmd === 'traceroute') {
    const target = findNode(state, args[0] ?? '', undefined);
    if (!target) {
      cb.addLog('warn', `Укажите цель: ${cmd} <node|ip|nick>`);
      return;
    }
    cb.addLog('ok', `${cmd.toUpperCase()} ${target.label} (${target.ip}): ttl=61 time=${(8 + Math.random() * 24).toFixed(1)}ms [REACHABLE]`);
    cb.focusNode(target.id);
    return;
  }

  if (cmd === 'buy' || cmd === 'deploy' || cmd === 'add') {
    const key = (args[0] ?? '').toLowerCase();
    const nodeType = NODE_ALIASES[key];
    if (!nodeType) {
      cb.addLog('warn', `Неизвестный тип "${key}". Доступно: router, sw, fw, web, db, dns, rack, lb, ids, hpot, vpn, bot`);
      return;
    }
    cb.buyNode(nodeType);
    return;
  }

  if (cmd === 'connect' || cmd === 'link') {
    const a = findNode(state, args[0] ?? '', pid);
    const b = findNode(state, args[1] ?? '', pid);
    if (!a || !b) {
      cb.addLog('warn', 'Использование: connect <nodeA> <nodeB>');
      return;
    }
    cb.connectNodes(a.id, b.id);
    return;
  }

  if (cmd === 'disconnect' || cmd === 'unlink') {
    const a = findNode(state, args[0] ?? '', pid);
    const b = findNode(state, args[1] ?? '', pid);
    if (!a || !b) {
      cb.addLog('warn', 'Использование: disconnect <nodeA> <nodeB>');
      return;
    }
    cb.disconnectNodes(a.id, b.id);
    return;
  }

  if (cmd === 'nmap' || cmd === 'scan' || cmd === 'ddos' || cmd === 'sqli' || cmd === 'exploit' || cmd === 'brute' || cmd === 'hijack') {
    const type: AttackType = cmd === 'nmap' ? 'scan' : (cmd as AttackType);
    const target = args[0] ? findNode(state, args.join(' '), undefined) : selectedId ? state.nodes[selectedId] : null;
    if (!target) {
      cb.addLog('warn', `Укажите цель: ${cmd} <node|ip|nickname>`);
      return;
    }
    if (target.ownerId === pid) {
      cb.addLog('warn', 'Нельзя атаковать свой собственный узел!');
      return;
    }
    cb.launchAttack(target.id, type);
    return;
  }

  if (cmd === 'patch' || cmd === 'scrub' || cmd === 'repair' || cmd === 'shutdown' || cmd === 'isolate' || cmd === 'firewall') {
    const actionMap: Record<string, DefenseType> = {
      patch: 'patch',
      scrub: 'scrub',
      repair: 'repair',
      shutdown: 'isolate',
      isolate: 'isolate',
      firewall: 'firewall-boost',
    };
    const node = args[0] ? findNode(state, args[0], pid) : selectedId ? state.nodes[selectedId] : null;
    if (!node || node.ownerId !== pid) {
      cb.addLog('warn', `Выберите свой узел или укажите имя: ${cmd} <label>`);
      return;
    }
    cb.applyDefense(node.id, actionMap[cmd]);
    return;
  }

  if (cmd === 'acl') {
    const node = args[0] ? findNode(state, args[0], pid) : selectedId ? state.nodes[selectedId] : null;
    if (!node || node.ownerId !== pid) {
      cb.addLog('warn', 'Укажите свой узел: acl <node> [permit|deny proto port src]');
      return;
    }
    const sub = (args[1] ?? '').toLowerCase();
    if (!sub || sub === 'show') {
      cb.addLog('info', `ACL ${node.label} (default: ${node.aclDefaultAction.toUpperCase()}):`);
      if (node.aclRules.length === 0) {
        cb.addLog('info', '  (правил нет — действует политика по умолчанию)');
      } else {
        node.aclRules.forEach((r, i) => {
          cb.addLog('info', `  #${i + 1} ${r.action.toUpperCase().padEnd(6)} ${r.protocol.padEnd(4)} port:${String(r.port).padEnd(5)} src:${r.source}`);
        });
      }
      return;
    }
    if (sub === 'del' || sub === 'rm' || sub === 'remove') {
      const idx = parseInt(args[2] ?? '', 10);
      if (isNaN(idx) || idx < 1) {
        cb.addLog('warn', 'Использование: acl <node> del <номер_правила>');
        return;
      }
      cb.deleteAclRule(node.id, idx);
      return;
    }
    if (sub === 'default') {
      const policy = (args[2] ?? '').toLowerCase();
      if (policy !== 'permit' && policy !== 'deny') {
        cb.addLog('warn', 'Использование: acl <node> default <permit|deny>');
        return;
      }
      cb.setAclDefault(node.id, policy);
      return;
    }
    if (sub === 'permit' || sub === 'deny') {
      const proto = ((args[2] ?? 'any').toLowerCase() as AclProtocol);
      const validProtos: AclProtocol[] = ['any', 'tcp', 'udp', 'icmp', 'bgp'];
      const usedProto: AclProtocol = validProtos.includes(proto) ? proto : 'any';
      const portRaw = (args[3] ?? 'any').toLowerCase();
      const port: number | 'any' = portRaw === 'any' ? 'any' : parseInt(portRaw, 10);
      if (port !== 'any' && (isNaN(port) || port < 1 || port > 65535)) {
        cb.addLog('warn', 'Неверный порт. Пример: acl FW-1 deny tcp 22 any');
        return;
      }
      const source = args[4] ?? 'any';
      cb.addAclRule(node.id, { action: sub, protocol: usedProto, port, source });
      return;
    }
    cb.addLog('warn', 'Пример: acl FW-1 deny tcp 22 any | acl FW-1 del 1 | acl FW-1 default deny');
    return;
  }

  if (cmd === 'ports' || cmd === 'port') {
    const node = args[0] ? findNode(state, args[0], pid) : selectedId ? state.nodes[selectedId] : null;
    if (!node || node.ownerId !== pid) {
      cb.addLog('warn', 'Укажите свой узел: ports <node> или port <node> <port> <open|close>');
      return;
    }
    if (cmd === 'ports' || !args[1]) {
      cb.addLog('info', `Порты ${node.label}:`);
      node.services.forEach((s) => {
        cb.addLog(
          s.enabled ? 'ok' : 'warn',
          `  ${s.protocol}/${String(s.port).padEnd(5)} ${s.name.padEnd(11)} ${s.enabled ? '[OPEN]' : '[CLOSED]'} ${s.essential ? '(доходный сервис)' : '(mgmt)'}`
        );
      });
      return;
    }
    const portNum = parseInt(args[1], 10);
    const mode = (args[2] ?? '').toLowerCase();
    if (isNaN(portNum) || (mode !== 'open' && mode !== 'close' && mode !== 'on' && mode !== 'off')) {
      cb.addLog('warn', 'Использование: port <node> <num> <open|close>');
      return;
    }
    cb.toggleServicePort(node.id, portNum, mode === 'open' || mode === 'on');
    return;
  }

  if (cmd === 'route') {
    const target = findNode(state, args[0] ?? '', undefined);
    const atkType = ((args[1] ?? 'ddos').toLowerCase() as AttackType);
    if (!target || !ATTACK_SPECS[atkType]) {
      cb.addLog('warn', 'Использование: route <target> [scan|ddos|brute|sqli|exploit|hijack]');
      return;
    }
    const fc = previewAttackOutcome(state, pid, target.id, atkType);
    if (!fc.reachable) {
      cb.addLog('warn', fc.hint);
      return;
    }
    const hops = fc.route.map((id) => state.nodes[id]?.label ?? id).join(' → ');
    cb.addLog('info', `Маршрут (${atkType}): ${hops}`);
    cb.addLog(
      fc.aclStatus === 'allowed' ? 'ok' : 'drop',
      `Вердикт: ${fc.aclStatus.toUpperCase()} | Урон ~${fc.estimatedDmgPct}% | DROP ${fc.dropChancePct}% | ${fc.hint}`
    );
    return;
  }

  if (cmd === 'iptables') {
    const asnStr = args.find((a) => /^as?\d+$/i.test(a) || /^\d{4,6}$/.test(a));
    if (!asnStr) {
      cb.addLog('warn', 'Использование: iptables drop AS65012');
      return;
    }
    const asn = parseInt(asnStr.replace(/\D/g, ''), 10);
    if (isNaN(asn)) return;
    cb.toggleBlockAsn(asn);
    return;
  }

  if (cmd === 'cost' || cmd === 'shop') {
    Object.values(NODE_BLUEPRINTS)
      .filter((b) => b.buildable)
      .forEach((b) => {
        cb.addLog('info', `  ${b.type.padEnd(14)} $${String(b.cost).padEnd(4)} HP:${b.maxHp} +$${b.incomePerSec}/s — ${b.shortName}`);
      });
    cb.addLog('info', 'Атаки: ' + Object.values(ATTACK_SPECS).map((a) => `${a.cmd}($${a.cost})`).join(', '));
    return;
  }

  cb.addLog('warn', `Команда не найдена: "${cmd}". Введите "help" для списка команд.`);
}

export const CLI_AUTOCOMPLETE_COMMANDS = [
  'help',
  'status',
  'whoami',
  'players',
  'whois',
  'ls',
  'nmap',
  'scan',
  'ddos',
  'sqli',
  'exploit',
  'brute',
  'hijack',
  'buy',
  'connect',
  'disconnect',
  'unlink',
  'patch',
  'scrub',
  'repair',
  'shutdown',
  'firewall',
  'iptables',
  'acl',
  'ports',
  'port',
  'route',
  'ping',
  'traceroute',
  'goto',
  'shop',
  'clear',
];
