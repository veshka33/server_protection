import { AclProtocol, AclRule, AttackType, NetNode, NodeService, NodeType, PlayerAS } from './types';

interface ServiceDef {
  name: string;
  protocol: AclProtocol;
  essential: boolean;
}

export const SERVICE_CATALOG: Record<number, ServiceDef> = {
  22: { name: 'SSH', protocol: 'tcp', essential: false },
  53: { name: 'DNS', protocol: 'udp', essential: true },
  80: { name: 'HTTP', protocol: 'tcp', essential: true },
  123: { name: 'NTP', protocol: 'udp', essential: false },
  161: { name: 'SNMP', protocol: 'udp', essential: false },
  179: { name: 'BGP', protocol: 'bgp', essential: true },
  443: { name: 'HTTPS', protocol: 'tcp', essential: true },
  500: { name: 'ISAKMP', protocol: 'udp', essential: true },
  3306: { name: 'MySQL', protocol: 'tcp', essential: true },
  4500: { name: 'IPsec-NAT', protocol: 'udp', essential: true },
  5432: { name: 'PostgreSQL', protocol: 'tcp', essential: true },
  8080: { name: 'App-API', protocol: 'tcp', essential: true },
  9100: { name: 'Metrics', protocol: 'tcp', essential: false },
  21: { name: 'FTP', protocol: 'tcp', essential: false },
  23: { name: 'Telnet', protocol: 'tcp', essential: false },
};

export const ATTACK_PORT_MAP: Record<AttackType, { protocol: AclProtocol; ports: number[]; anyOpen?: boolean }> = {
  scan: { protocol: 'icmp', ports: [] },
  brute: { protocol: 'tcp', ports: [22, 23, 21] },
  sqli: { protocol: 'tcp', ports: [5432, 3306, 80, 8080] },
  ddos: { protocol: 'tcp', ports: [80, 443, 8080, 53] },
  exploit: { protocol: 'tcp', ports: [], anyOpen: true },
  hijack: { protocol: 'bgp', ports: [179, 22] },
};

export function buildDefaultServices(openPorts: number[]): NodeService[] {
  return openPorts.map((port) => {
    const def = SERVICE_CATALOG[port] ?? { name: `Port-${port}`, protocol: 'tcp' as AclProtocol, essential: false };
    return {
      port,
      name: def.name,
      protocol: def.protocol,
      enabled: true,
      essential: def.essential,
    };
  });
}

export function buildDefaultAcl(type: NodeType, subnet: string): { rules: AclRule[]; defaultAction: 'permit' | 'deny' } {
  if (type === 'firewall') {
    return {
      rules: [
        { id: 'acl-base-1', action: 'permit', protocol: 'any', port: 'any', source: subnet },
        { id: 'acl-base-2', action: 'permit', protocol: 'tcp', port: 443, source: 'any' },
        { id: 'acl-base-3', action: 'permit', protocol: 'tcp', port: 80, source: 'any' },
      ],
      defaultAction: 'permit',
    };
  }
  return { rules: [], defaultAction: 'permit' };
}

export function getServiceHealthFactor(node: NetNode): number {
  const essential = (node.services ?? []).filter((s) => s.essential);
  if (essential.length === 0) return 1;
  const up = essential.filter((s) => s.enabled).length;
  return up === 0 ? 0.1 : 0.35 + (up / essential.length) * 0.65;
}

function sourceMatches(ruleSource: string, attacker: PlayerAS | undefined, attackerIp: string): boolean {
  const src = ruleSource.trim().toLowerCase();
  if (!src || src === 'any' || src === '*') return true;
  if (!attacker) return false;
  if (src === `as${attacker.asn}` || src === String(attacker.asn)) return true;
  if (src === attacker.subnet.toLowerCase()) return true;
  if (src === attackerIp.toLowerCase()) return true;
  // Simple /24 prefix match (e.g. 10.42.0.0/24 or 10.42.*)
  if (src.endsWith('/24')) {
    const prefix = src.split('.').slice(0, 3).join('.');
    return attackerIp.startsWith(prefix + '.');
  }
  if (src.endsWith('/16')) {
    const prefix = src.split('.').slice(0, 2).join('.');
    return attackerIp.startsWith(prefix + '.');
  }
  return false;
}

export function evaluateAclOnNode(
  node: NetNode,
  protocol: AclProtocol,
  port: number | 'any',
  attacker: PlayerAS | undefined,
  attackerIp: string
): { action: 'permit' | 'deny'; ruleIndex?: number; rule?: AclRule; isDefault?: boolean } {
  const rules = node.aclRules ?? [];
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    const protoMatch = r.protocol === 'any' || protocol === 'any' || r.protocol === protocol;
    const portMatch = r.port === 'any' || port === 'any' || Number(r.port) === Number(port);
    const srcMatch = sourceMatches(r.source, attacker, attackerIp);
    if (protoMatch && portMatch && srcMatch) {
      return { action: r.action, ruleIndex: i + 1, rule: r };
    }
  }
  return { action: node.aclDefaultAction ?? 'permit', isDefault: true };
}

export interface RouteSecurityVerdict {
  allowed: boolean;
  status: 'allowed' | 'acl-deny' | 'port-closed';
  blockedByNode?: NetNode;
  reason?: string;
  targetPort?: number;
  targetProto: AclProtocol;
}

export function evaluateRouteSecurity(
  route: string[],
  nodes: Record<string, NetNode>,
  attacker: PlayerAS | undefined,
  attackerIp: string,
  defenderId: string,
  attackType: AttackType
): RouteSecurityVerdict {
  const target = nodes[route[route.length - 1]];
  const spec = ATTACK_PORT_MAP[attackType];
  if (!target) {
    return { allowed: false, status: 'port-closed', reason: 'Целевой узел недоступен', targetProto: spec.protocol };
  }

  // Port scan always probes (ICMP/SYN) unless explicitly blocked by an ACL icmp deny
  if (attackType === 'scan') {
    for (const hopId of route) {
      const hop = nodes[hopId];
      if (!hop || hop.ownerId !== defenderId || hop.isolated) continue;
      const res = evaluateAclOnNode(hop, 'icmp', 'any', attacker, attackerIp);
      if (res.action === 'deny' && !res.isDefault) {
        return {
          allowed: false,
          status: 'acl-deny',
          blockedByNode: hop,
          targetProto: 'icmp',
          reason: `ICMP заблокирован на ${hop.label} (правило #${res.ruleIndex})`,
        };
      }
    }
    return { allowed: true, status: 'allowed', targetProto: 'icmp' };
  }

  // Pick which open service port on target this attack attempts to hit
  const enabledServices = (target.services ?? []).filter((s) => s.enabled);
  let chosenPort: number | undefined;
  let chosenProto: AclProtocol = spec.protocol;

  if (spec.anyOpen) {
    const first = enabledServices[0];
    if (first) {
      chosenPort = first.port;
      chosenProto = first.protocol;
    }
  } else {
    for (const cand of spec.ports) {
      const match = enabledServices.find((s) => s.port === cand);
      if (match) {
        chosenPort = match.port;
        chosenProto = match.protocol;
        break;
      }
    }
    // BGP Hijack can still hit routers via port 179 if not explicitly stopped
    if (!chosenPort && attackType === 'hijack' && target.type === 'router') {
      const bgp = enabledServices.find((s) => s.port === 179);
      if (bgp) {
        chosenPort = 179;
        chosenProto = 'bgp';
      }
    }
    // DDoS can flood any listening port if main web ports closed, though weaker
    if (!chosenPort && attackType === 'ddos' && enabledServices.length > 0) {
      chosenPort = enabledServices[0].port;
      chosenProto = enabledServices[0].protocol;
    }
  }

  if (chosenPort === undefined) {
    const wantList = spec.ports.length > 0 ? spec.ports.join('/') : 'any';
    return {
      allowed: false,
      status: 'port-closed',
      blockedByNode: target,
      targetProto: spec.protocol,
      reason: `Connection refused: на ${target.label} нет открытых портов (${wantList})`,
    };
  }

  // Walk every defender hop along route (firewalls, routers, target itself) and evaluate ACLs
  for (const hopId of route) {
    const hop = nodes[hopId];
    if (!hop || hop.ownerId !== defenderId || hop.isolated) continue;
    if (hop.offlineUntil && hop.offlineUntil > Date.now()) continue;
    // Evaluate ACL if hop has explicit rules OR non-default deny policy
    if ((hop.aclRules && hop.aclRules.length > 0) || hop.aclDefaultAction === 'deny') {
      const res = evaluateAclOnNode(hop, chosenProto, chosenPort, attacker, attackerIp);
      if (res.action === 'deny') {
        const why = res.isDefault
          ? `implicit DENY (${chosenProto}/${chosenPort})`
          : `правило #${res.ruleIndex} (deny ${res.rule?.protocol}/${res.rule?.port} ${res.rule?.source})`;
        return {
          allowed: false,
          status: 'acl-deny',
          blockedByNode: hop,
          targetPort: chosenPort,
          targetProto: chosenProto,
          reason: `ACL DROP на ${hop.label}: ${why}`,
        };
      }
    }
  }

  return {
    allowed: true,
    status: 'allowed',
    targetPort: chosenPort,
    targetProto: chosenProto,
  };
}
