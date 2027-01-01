import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DefeatModal } from './components/DefeatModal';
import { IconStatusModal } from './components/IconStatusModal';
import { InspectorPanel } from './components/InspectorPanel';
import { JoinModal } from './components/JoinModal';
import { Leaderboard } from './components/Leaderboard';
import { LeftToolbar } from './components/LeftToolbar';
import { TaskState, TasksWindow } from './components/TasksWindow';
import { TerminalDrawer } from './components/TerminalDrawer';
import { ThreatToast } from './components/ThreatToast';
import { Camera, TopologyCanvas } from './components/TopologyCanvas';
import { TopBar } from './components/TopBar';
import { executeCliCommand } from './game/cli';
import { ATTACK_SPECS, MAX_BOTS_LOCAL, MAX_BOTS_ONLINE, NODE_BLUEPRINTS } from './game/constants';
import { preloadAllIcons, subscribeIconStatus } from './game/icons';
import { RealtimeMode, RealtimeTransport } from './game/network';
import {
  addKillFeed,
  applyDefenseAction,
  buildNodeForPlayer,
  createInitialState,
  deleteLinkSafe,
  deleteNodeSafe,
  getActiveAttackCount,
  getMaxConcurrentAttacks,
  getTimeStamp,
  launchAttackPackets,
  previewAttackOutcome,
  recomputePlayerStats,
  spawnBots,
  stepBots,
  stepSimulation,
} from './game/simulation';
import { sfx } from './game/sound';
import { createLink, generateStarterAS, makeId } from './game/topologyGen';
import {
  AclRule,
  AttackType,
  DefenseType,
  GameSnapshot,
  IncomingThreat,
  LogEntry,
  NetEvent,
  NetLink,
  NetNode,
  NodeService,
  NodeType,
  PlayerAS,
  ToolMode,
} from './game/types';

export default function App() {
  const [joined, setJoined] = useState(false);
  const [localPlayerId, setLocalPlayerId] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [placingType, setPlacingType] = useState<NodeType | null>(null);
  const [cableFromId, setCableFromId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [iconsModalOpen, setIconsModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [hoveredAttack, setHoveredAttack] = useState<AttackType | null>(null);
  const [latestThreat, setLatestThreat] = useState<IncomingThreat | null>(null);
  const [tasksOpen, setTasksOpen] = useState(true);
  const [tasks, setTasks] = useState<TaskState>({
    scannedEnemy: false,
    defendedNode: false,
    tacticalHit: false,
  });
  const [, setHudTick] = useState(0);
  const [, setIconVersion] = useState(0);
  const cooldownsRef = useRef<Partial<Record<AttackType, number>>>({});
  const seenIncomingKeysRef = useRef<Set<string>>(new Set());
  const tasksRef = useRef<TaskState>(tasks);
  tasksRef.current = tasks;
  const [rtStatus, setRtStatus] = useState<{
    mode: RealtimeMode;
    onlineCount: number;
    room: string;
    message: string;
  }>({
    mode: 'local',
    onlineCount: 1,
    room: 'global-eu',
    message: 'AI Arena',
  });

  const stateRef = useRef<GameSnapshot>(createInitialState('global-eu'));
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 0.56 });
  const transportRef = useRef<RealtimeTransport | null>(null);
  const localIdRef = useRef('');
  localIdRef.current = localPlayerId;
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedNodeId;

  const addLog = useCallback((level: LogEntry['level'], text: string) => {
    setLogs((prev) => {
      const next = [...prev, { id: makeId('log'), timestamp: getTimeStamp(), level, text }];
      return next.length > 140 ? next.slice(next.length - 140) : next;
    });
  }, []);

  // Preload icons + subscribe to updates
  useEffect(() => {
    preloadAllIcons();
    const unsub = subscribeIconStatus(() => setIconVersion((v) => v + 1));
    // Populate preview bots behind Join modal so background immediately looks alive!
    spawnBots(stateRef.current, MAX_BOTS_LOCAL);
    return () => {
      unsub();
    };
  }, []);

  const focusCoords = useCallback((x: number, y: number, zoom?: number) => {
    cameraRef.current.x = x;
    cameraRef.current.y = y;
    if (zoom !== undefined) cameraRef.current.zoom = zoom;
  }, []);

  const focusNode = useCallback(
    (nodeId: string) => {
      const n = stateRef.current.nodes[nodeId];
      if (n) focusCoords(n.x, n.y, Math.max(cameraRef.current.zoom, 0.85));
    },
    [focusCoords]
  );

  const focusMine = useCallback(() => {
    const me = stateRef.current.players[localIdRef.current];
    if (me) focusCoords(me.zoneCenter.x, me.zoneCenter.y, 0.88);
    else focusCoords(0, 0, 0.56);
  }, [focusCoords]);

  const removePlayerFromState = useCallback(
    (pid: string, logLeave = true) => {
      const st = stateRef.current;
      const p = st.players[pid];
      if (!p) return;
      if (logLeave && !p.isBot) {
        addLog('system', `[BGP] Сосед ${p.nickname} (AS${p.asn}) отключился`);
      }
      delete st.players[pid];
      for (const n of Object.values(st.nodes)) {
        if (n.ownerId === pid) delete st.nodes[n.id];
      }
      for (const l of Object.values(st.links)) {
        if (l.ownerId === pid) {
          [st.nodes[l.sourceId], st.nodes[l.targetId]].forEach((node) => {
            node?.interfaces.forEach((iface) => {
              if (iface.connectedLinkId === l.id) iface.connectedLinkId = null;
            });
          });
          delete st.links[l.id];
        }
      }
      st.packets = st.packets.filter((pkt) => pkt.ownerId !== pid && pkt.targetOwnerId !== pid);
    },
    [addLog]
  );

  const clearLocalBots = useCallback(() => {
    const botIds = Object.values(stateRef.current.players)
      .filter((p) => p.isBot)
      .map((p) => p.id);
    if (botIds.length === 0) return;
    botIds.forEach((id) => removePlayerFromState(id, false));
  }, [removePlayerFromState]);

  const handleRemoteEvent = useCallback(
    (ev: NetEvent) => {
      const st = stateRef.current;
      const myId = localIdRef.current;
      const payload = ev.payload as Record<string, unknown>;

      switch (ev.kind) {
        case 'state_request': {
          const me = st.players[myId];
          if (!me) return;
          const myNodes = Object.values(st.nodes).filter((n) => n.ownerId === myId);
          const myLinks = Object.values(st.links).filter((l) => l.ownerId === myId);
          transportRef.current?.send('state_snapshot', {
            player: me,
            nodes: myNodes,
            links: myLinks,
          });
          break;
        }
        case 'state_snapshot': {
          const p = payload.player as PlayerAS | undefined;
          const nodes = (payload.nodes as NetNode[]) ?? [];
          const links = (payload.links as NetLink[]) ?? [];
          if (!p || p.id === myId) return;
          clearLocalBots();
          const isNew = !st.players[p.id];
          st.players[p.id] = p;
          for (const n of nodes) st.nodes[n.id] = n;
          for (const l of links) st.links[l.id] = l;
          recomputePlayerStats(st, p.id);
          if (isNew) {
            addLog('info', `[BGP] Обнаружен игрок: ${p.nickname} (AS${p.asn}, ${p.subnet})`);
          }
          break;
        }
        case 'player_upsert': {
          const p = payload.player as PlayerAS | undefined;
          const nodes = (payload.nodes as NetNode[]) ?? [];
          const links = (payload.links as NetLink[]) ?? [];
          if (!p || p.id === myId) return;
          clearLocalBots();
          const isNew = !st.players[p.id];
          st.players[p.id] = p;
          for (const n of nodes) st.nodes[n.id] = n;
          for (const l of links) st.links[l.id] = l;
          recomputePlayerStats(st, p.id);
          if (isNew) {
            addKillFeed(st, `${p.nickname} (AS${p.asn}) подключился к сети`, p.color);
            addLog('info', `[BGP] Новый сосед: ${p.nickname} (AS${p.asn}, ${p.subnet})`);
          }
          break;
        }
        case 'player_stats': {
          const { playerId, score, credits, kills, blocks, incomePerSec } = payload as {
            playerId: string;
            score: number;
            credits: number;
            kills: number;
            blocks: number;
            incomePerSec: number;
          };
          const p = st.players[playerId];
          if (p && playerId !== myId) {
            p.score = score;
            p.credits = credits;
            p.kills = kills;
            p.blocks = blocks;
            p.incomePerSec = incomePerSec;
          }
          break;
        }
        case 'player_leave': {
          const pid = payload.playerId as string;
          if (!pid || pid === myId) return;
          removePlayerFromState(pid, true);
          break;
        }
        case 'node_upsert': {
          const n = payload.node as NetNode | undefined;
          if (n && n.ownerId !== myId) st.nodes[n.id] = n;
          break;
        }
        case 'node_move': {
          const { nodeId, x, y } = payload as { nodeId: string; x: number; y: number };
          const n = st.nodes[nodeId];
          if (n && n.ownerId !== myId) {
            n.x = x;
            n.y = y;
          }
          break;
        }
        case 'node_config': {
          const { nodeId, aclRules, aclDefaultAction, services } = payload as {
            nodeId: string;
            aclRules?: AclRule[];
            aclDefaultAction?: 'permit' | 'deny';
            services?: NodeService[];
          };
          const n = st.nodes[nodeId];
          if (n && n.ownerId !== myId) {
            if (aclRules) n.aclRules = aclRules;
            if (aclDefaultAction) n.aclDefaultAction = aclDefaultAction;
            if (services) {
              n.services = services;
              n.openPorts = services.filter((s) => s.enabled).map((s) => s.port);
            }
            recomputePlayerStats(st, n.ownerId);
          }
          break;
        }
        case 'node_delete': {
          const { nodeId, deletedLinkIds } = payload as { nodeId: string; deletedLinkIds?: string[] };
          delete st.nodes[nodeId];
          deletedLinkIds?.forEach((lid) => delete st.links[lid]);
          break;
        }
        case 'link_upsert': {
          const l = payload.link as NetLink | undefined;
          if (l) st.links[l.id] = l;
          break;
        }
        case 'link_delete': {
          const { linkId } = payload as { linkId?: string };
          if (!linkId) break;
          const l = st.links[linkId];
          if (l) {
            [st.nodes[l.sourceId], st.nodes[l.targetId]].forEach((node) => {
              node?.interfaces.forEach((iface) => {
                if (iface.connectedLinkId === linkId) iface.connectedLinkId = null;
              });
            });
            delete st.links[linkId];
          }
          break;
        }
        case 'attack_launch': {
          const { attackerId, targetNodeId, attackType } = payload as {
            attackerId: string;
            targetNodeId: string;
            attackType: AttackType;
          };
          if (attackerId !== myId) {
            launchAttackPackets(st, attackerId, targetNodeId, attackType, myId, addLog);
          }
          break;
        }
        case 'defense_action': {
          const { playerId, nodeId, action } = payload as {
            playerId: string;
            nodeId: string;
            action: DefenseType;
          };
          if (playerId !== myId) {
            applyDefenseAction(st, playerId, nodeId, action, myId, addLog);
          }
          break;
        }
        default:
          break;
      }
    },
    [addLog, clearLocalBots, removePlayerFromState]
  );

  const handleJoin = useCallback(
    async (nickname: string, color: string, room: string) => {
      sfx.deploy();
      const playerId = makeId('u');
      const st = createInitialState(room);
      stateRef.current = st;
      setLocalPlayerId(playerId);
      localIdRef.current = playerId;
      setRtStatus({ mode: 'local', onlineCount: 1, room, message: `Подключение к #${room}...` });

      const transport = new RealtimeTransport(
        playerId,
        handleRemoteEvent,
        (status) => {
          setRtStatus({
            mode: status.mode,
            onlineCount: status.onlineCount,
            room: status.room,
            message: status.message,
          });
        },
        (peerId) => {
          removePlayerFromState(peerId, true);
        }
      );
      transportRef.current = transport;

      // 1. Wait until Supabase Realtime channel is actually SUBSCRIBED
      const isOnline = await transport.connect(room, nickname);

      // 2. Give peers already in this room ~450ms to answer state_request
      //    so we pick a guaranteed free non-overlapping ring slot!
      if (isOnline) {
        await new Promise((r) => window.setTimeout(r, 450));
      }

      const ispNodes = Object.values(st.nodes).filter((n) => n.ownerId === 'isp');
      const existingRealPlayers = Object.values(st.players).filter((p) => !p.isBot);
      const generated = generateStarterAS(
        playerId,
        nickname,
        color,
        existingRealPlayers,
        false,
        ispNodes
      );
      st.players[playerId] = generated.player;
      for (const n of generated.nodes) st.nodes[n.id] = n;
      for (const l of generated.links) st.links[l.id] = l;
      recomputePlayerStats(st, playerId);

      setJoined(true);
      focusCoords(generated.player.zoneCenter.x, generated.player.zoneCenter.y, 0.85);

      if (isOnline) {
        // Now connected is guaranteed TRUE — broadcast our AS immediately!
        transport.send('player_upsert', {
          player: generated.player,
          nodes: generated.nodes,
          links: generated.links,
        });
        // Spawn practice bots only if we're currently alone in the room
        if (existingRealPlayers.length === 0 && transport.presenceCount <= 1) {
          spawnBots(st, MAX_BOTS_ONLINE);
        }
      } else {
        spawnBots(st, MAX_BOTS_LOCAL);
      }

      addKillFeed(st, `${nickname} (AS${generated.player.asn}) вошёл в #${room}`, color);
      addLog('ok', `Добро пожаловать в NetWar.io, ${nickname}! Ваш AS${generated.player.asn} (${generated.player.subnet})`);
      addLog(
        'system',
        isOnline
          ? `Режим: Supabase Realtime LIVE • комната #${room} (канал netwar:${room})`
          : 'Режим: Локальная AI-арена'
      );
      addLog('info', 'Подсказка: нажмите "#" сверху, чтобы скопировать ссылку-приглашение в эту комнату.');
    },
    [addLog, focusCoords, handleRemoteEvent, removePlayerFromState]
  );

  // Clean up on unmount / tab close
  useEffect(() => {
    const onUnload = () => {
      if (localIdRef.current) {
        transportRef.current?.send('player_leave', { playerId: localIdRef.current });
      }
      transportRef.current?.disconnect();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      onUnload();
    };
  }, []);

  // Main simulation tick loop (20Hz sim, 6Hz HUD snapshot update)
  useEffect(() => {
    let last = performance.now();
    let hudAcc = 0;
    let botAcc = 0;
    let syncAcc = 0;
    const simTimer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.12, (now - last) / 1000);
      last = now;

      stepSimulation(stateRef.current, dt, localIdRef.current, addLog);

      if (joined) {
        botAcc += dt;
        if (botAcc >= 2.8) {
          botAcc = 0;
          stepBots(stateRef.current, localIdRef.current, addLog);
        }

        // Detect new incoming attack waves against our AS and surface 1-click ThreatToast
        const myIdNow = localIdRef.current;
        for (const pkt of stateRef.current.packets) {
          if (pkt.targetOwnerId !== myIdNow || pkt.ownerId === myIdNow) continue;
          if (pkt.type === 'traffic' || pkt.type === 'defense' || pkt.type === 'alert' || pkt.type === 'scan') continue;
          const targetId = pkt.route[pkt.route.length - 1];
          const bucket = Math.floor(Date.now() / 6000);
          const key = `${pkt.ownerId}:${targetId}:${pkt.type}:${bucket}`;
          if (seenIncomingKeysRef.current.has(key)) continue;
          seenIncomingKeysRef.current.add(key);
          if (seenIncomingKeysRef.current.size > 60) {
            seenIncomingKeysRef.current.clear();
          }
          const attacker = stateRef.current.players[pkt.ownerId];
          const targetNode = stateRef.current.nodes[targetId];
          if (attacker && targetNode) {
            setLatestThreat({
              id: key,
              attackerId: attacker.id,
              attackerName: attacker.nickname,
              attackerAsn: attacker.asn,
              targetNodeId: targetNode.id,
              targetLabel: targetNode.label,
              attackType: pkt.type,
              timestamp: Date.now(),
            });
          }
        }

        // Periodic stats sync & self-healing room discovery in online mode
        syncAcc += dt;
        if (syncAcc >= 5) {
          syncAcc = 0;
          const tr = transportRef.current;
          const meNow = stateRef.current.players[localIdRef.current];
          if (tr && tr.connected && meNow) {
            tr.send('player_stats', {
              playerId: meNow.id,
              score: meNow.score,
              credits: meNow.credits,
              kills: meNow.kills,
              blocks: meNow.blocks,
              incomePerSec: meNow.incomePerSec,
            });
            const realCount = Object.values(stateRef.current.players).filter((p) => !p.isBot).length;
            if (tr.presenceCount > realCount) {
              tr.send('state_request', { requesterId: meNow.id });
            }
          }
        }
      }

      hudAcc += dt;
      if (hudAcc >= 0.16) {
        hudAcc = 0;
        setHudTick((t) => (t + 1) % 100000);
      }
    }, 50);

    return () => window.clearInterval(simTimer);
  }, [joined, addLog]);

  const completeTask = useCallback(
    (key: keyof TaskState, label: string) => {
      if (tasksRef.current[key]) return;
      const next = { ...tasksRef.current, [key]: true };
      tasksRef.current = next;
      setTasks(next);
      const me = stateRef.current.players[localIdRef.current];
      if (me) me.credits += 80;
      addLog('ok', `[TASK COMPLETE] ${label} — награда +$80!`);
      sfx.defend();
      if (next.scannedEnemy && next.defendedNode && next.tacticalHit) {
        window.setTimeout(() => setTasksOpen(false), 3000);
      }
    },
    [addLog]
  );

  // Action handlers
  const handleAttack = useCallback(
    (targetNodeId: string, type: AttackType) => {
      const st = stateRef.current;
      const pid = localIdRef.current;
      const me = st.players[pid];
      const spec = ATTACK_SPECS[type];
      if (!me) return;

      const cdEnd = cooldownsRef.current[type] ?? 0;
      const cdLeft = cdEnd - Date.now();
      if (cdLeft > 0) {
        addLog('warn', `${spec.label} на перезарядке ещё ${(cdLeft / 1000).toFixed(1)}с.`);
        return;
      }

      if (type !== 'scan') {
        const active = getActiveAttackCount(st, pid);
        const maxSlots = getMaxConcurrentAttacks(st, pid);
        if (active >= maxSlots) {
          addLog('warn', `Все атакующие слоты заняты (${active}/${maxSlots}). Постройте ещё BOT PC или дождитесь удара.`);
          return;
        }
      }

      if (me.credits < spec.cost) {
        addLog('warn', `Недостаточно средств для ${spec.label}: нужно $${spec.cost}.`);
        return;
      }

      const target = st.nodes[targetNodeId];
      const wasScanned = Boolean(target && target.discoveredBy.includes(pid));
      const res = launchAttackPackets(st, pid, targetNodeId, type, pid, addLog);
      if (!res.ok) {
        addLog('warn', res.error ?? 'Атака невозможна.');
        return;
      }
      me.credits -= spec.cost;
      cooldownsRef.current[type] = Date.now() + spec.cooldownSec * 1000;

      if (type === 'scan') {
        completeTask('scannedEnemy', 'Разведка nmap выполнена');
      } else if (wasScanned) {
        completeTask('tacticalHit', 'Тактическая атака по просканированному узлу');
      } else if (target) {
        addLog('warn', `[BLIND FIRE] ${target.label} не просканирован! Урон −45% (сначала запустите nmap).`);
      }

      transportRef.current?.send('attack_launch', {
        attackerId: pid,
        targetNodeId,
        attackType: type,
      });
      setHudTick((t) => t + 1);
    },
    [addLog, completeTask]
  );

  const handleDefend = useCallback(
    (nodeId: string, action: DefenseType) => {
      const st = stateRef.current;
      const pid = localIdRef.current;
      const res = applyDefenseAction(st, pid, nodeId, action, pid, addLog);
      if (!res.ok) {
        addLog('warn', res.message);
        return;
      }
      if (action === 'patch' || action === 'firewall-boost') {
        completeTask('defendedNode', 'Защита узла усилена');
      }
      transportRef.current?.send('defense_action', { playerId: pid, nodeId, action });
      setHudTick((t) => t + 1);
    },
    [addLog, completeTask]
  );

  const handlePlaceNode = useCallback(
    (type: NodeType, x?: number, y?: number) => {
      const st = stateRef.current;
      const pid = localIdRef.current;
      const res = buildNodeForPlayer(st, pid, type, x, y, selectedIdRef.current ?? undefined);
      if (!res.ok || !res.node) {
        addLog('warn', res.error ?? 'Не удалось построить узел.');
        return;
      }
      sfx.deploy();
      addLog('ok', `Развёрнут ${res.node.label} (${NODE_BLUEPRINTS[type].name}) • IP ${res.node.ip}`);
      if (type === 'firewall' || type === 'ids-ips' || type === 'load-balancer' || type === 'vpn-gateway' || type === 'honeypot') {
        completeTask('defendedNode', 'Построен узел защиты');
      }
      setSelectedNodeId(res.node.id);
      setPlacingType(null);
      transportRef.current?.send('node_upsert', { node: res.node });
      if (res.link) transportRef.current?.send('link_upsert', { link: res.link });
      setHudTick((t) => t + 1);
    },
    [addLog, completeTask]
  );

  const handleConnectNodes = useCallback(
    (idA: string, idB: string) => {
      if (idA === idB) return;
      const st = stateRef.current;
      const a = st.nodes[idA];
      const b = st.nodes[idB];
      if (!a || !b) return;
      const exists = Object.values(st.links).some(
        (l) => (l.sourceId === idA && l.targetId === idB) || (l.sourceId === idB && l.targetId === idA)
      );
      if (exists) {
        addLog('warn', `Кабель между ${a.label} и ${b.label} уже существует.`);
        return;
      }
      const isAllowed = a.ownerId === localIdRef.current || b.ownerId === localIdRef.current;
      if (!isAllowed) {
        addLog('warn', 'Можно соединять только кабели своей сети (или свой роутер с ISP).');
        return;
      }
      const link = createLink(a, b, localIdRef.current);
      st.links[link.id] = link;
      sfx.cable();
      addLog('ok', `Кабель подключён: ${a.label}[${link.sourcePort}] ── ${b.label}[${link.targetPort}] (${link.kind})`);
      transportRef.current?.send('link_upsert', { link });
    },
    [addLog]
  );

  const handleCableClick = useCallback(
    (nodeId: string) => {
      if (!cableFromId) {
        setCableFromId(nodeId);
        const n = stateRef.current.nodes[nodeId];
        addLog('system', `Выберите второй узел для кабеля от ${n?.label ?? nodeId}...`);
      } else {
        handleConnectNodes(cableFromId, nodeId);
        setCableFromId(null);
      }
    },
    [addLog, cableFromId, handleConnectNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      const st = stateRef.current;
      const node = st.nodes[nodeId];
      const res = deleteNodeSafe(st, localIdRef.current, nodeId);
      if (!res.ok) {
        addLog('warn', res.error ?? 'Нельзя удалить этот узел.');
        return;
      }
      sfx.click();
      addLog('system', `Удалён узел ${node?.label ?? nodeId} (возврат 50%)`);
      if (selectedIdRef.current === nodeId) setSelectedNodeId(null);
      transportRef.current?.send('node_delete', { nodeId, deletedLinkIds: res.deletedLinkIds });
      setHudTick((t) => t + 1);
    },
    [addLog]
  );

  const handleDeleteLink = useCallback(
    (linkId: string) => {
      const st = stateRef.current;
      const res = deleteLinkSafe(st, localIdRef.current, linkId);
      if (!res.ok || !res.link) {
        addLog('warn', res.error ?? 'Нельзя отсоединить этот кабель.');
        return;
      }
      sfx.click();
      addLog(
        'system',
        `Кабель отсоединён: ${res.sourceLabel ?? res.link.sourceId}[${res.link.sourcePort}] ✕ ${res.targetLabel ?? res.link.targetId}[${res.link.targetPort}]`
      );
      transportRef.current?.send('link_delete', { linkId });
      setHudTick((t) => t + 1);
    },
    [addLog]
  );

  const handleDisconnectNodes = useCallback(
    (idA: string, idB: string) => {
      const st = stateRef.current;
      const link = Object.values(st.links).find(
        (l) => (l.sourceId === idA && l.targetId === idB) || (l.sourceId === idB && l.targetId === idA)
      );
      if (!link) {
        addLog('warn', 'Между этими узлами нет кабеля.');
        return;
      }
      handleDeleteLink(link.id);
    },
    [addLog, handleDeleteLink]
  );

  const handleNodeMoveEnd = useCallback((nodeId: string, x: number, y: number) => {
    recomputePlayerStats(stateRef.current, localIdRef.current);
    transportRef.current?.send('node_move', { nodeId, x, y });
  }, []);

  const handleToggleBlockAsn = useCallback(
    (asn: number) => {
      const me = stateRef.current.players[localIdRef.current];
      if (!me) return;
      const idx = me.blockedAsns.indexOf(asn);
      if (idx >= 0) {
        me.blockedAsns.splice(idx, 1);
        addLog('ok', `iptables -D INPUT -s AS${asn} -j DROP (разблокирован)`);
      } else {
        me.blockedAsns.push(asn);
        sfx.block();
        addLog('drop', `iptables -A INPUT -s AS${asn} -j DROP (трафик режется на 75%!)`);
      }
      setHudTick((t) => t + 1);
    },
    [addLog]
  );

  const syncNodeConfig = useCallback((node: NetNode) => {
    recomputePlayerStats(stateRef.current, node.ownerId);
    transportRef.current?.send('node_config', {
      nodeId: node.id,
      aclRules: node.aclRules,
      aclDefaultAction: node.aclDefaultAction,
      services: node.services,
    });
    setHudTick((t) => t + 1);
  }, []);

  const handleAddAclRule = useCallback(
    (nodeId: string, rule: Omit<AclRule, 'id'>) => {
      const node = stateRef.current.nodes[nodeId];
      if (!node || node.ownerId !== localIdRef.current) return;
      const fullRule: AclRule = { ...rule, id: makeId('acl') };
      node.aclRules = [...node.aclRules, fullRule];
      sfx.defend();
      addLog(
        'ok',
        `[ACL] ${node.label} +#${node.aclRules.length}: ${fullRule.action.toUpperCase()} ${fullRule.protocol}/${fullRule.port} ← ${fullRule.source}`
      );
      completeTask('defendedNode', 'Добавлено ACL-правило');
      syncNodeConfig(node);
    },
    [addLog, completeTask, syncNodeConfig]
  );

  const handleDeleteAclRule = useCallback(
    (nodeId: string, index1Based: number) => {
      const node = stateRef.current.nodes[nodeId];
      if (!node || node.ownerId !== localIdRef.current) return;
      const idx = index1Based - 1;
      if (idx < 0 || idx >= node.aclRules.length) {
        addLog('warn', `Правило #${index1Based} не найдено на ${node.label}.`);
        return;
      }
      node.aclRules = node.aclRules.filter((_, i) => i !== idx);
      sfx.click();
      addLog('system', `[ACL] ${node.label}: удалено правило #${index1Based}`);
      syncNodeConfig(node);
    },
    [addLog, syncNodeConfig]
  );

  const handleSetAclDefault = useCallback(
    (nodeId: string, action: 'permit' | 'deny') => {
      const node = stateRef.current.nodes[nodeId];
      if (!node || node.ownerId !== localIdRef.current) return;
      node.aclDefaultAction = action;
      sfx.defend();
      addLog('system', `[ACL] ${node.label}: политика по умолчанию → ${action.toUpperCase()}`);
      completeTask('defendedNode', 'Настроена политика ACL по умолчанию');
      syncNodeConfig(node);
    },
    [addLog, completeTask, syncNodeConfig]
  );

  const handleToggleServicePort = useCallback(
    (nodeId: string, port: number, explicitEnabled?: boolean) => {
      const node = stateRef.current.nodes[nodeId];
      if (!node || node.ownerId !== localIdRef.current) return;
      const svc = node.services.find((s) => s.port === port);
      if (!svc) {
        addLog('warn', `Порт ${port} не найден на ${node.label}.`);
        return;
      }
      svc.enabled = explicitEnabled !== undefined ? explicitEnabled : !svc.enabled;
      node.openPorts = node.services.filter((s) => s.enabled).map((s) => s.port);
      sfx.click();
      addLog(
        svc.enabled ? 'ok' : 'warn',
        `[PORT] ${node.label} ${svc.protocol}/${svc.port} (${svc.name}) → ${svc.enabled ? 'OPEN' : 'CLOSED'}${!svc.enabled && svc.essential ? ' (доход снижен!)' : ''}`
      );
      if (!svc.enabled) completeTask('defendedNode', 'Закрыт уязвимый порт');
      syncNodeConfig(node);
    },
    [addLog, completeTask, syncNodeConfig]
  );

  const handleQuickAttackClick = useCallback(
    (nodeId: string) => {
      const n = stateRef.current.nodes[nodeId];
      if (!n || n.ownerId === localIdRef.current || n.ownerId === 'isp') {
        setSelectedNodeId(nodeId);
        return;
      }
      setSelectedNodeId(nodeId);
      handleAttack(nodeId, 'ddos');
    },
    [handleAttack]
  );

  const handleExecuteCli = useCallback(
    (raw: string) => {
      executeCliCommand(raw, {
        getState: () => stateRef.current,
        getPlayerId: () => localIdRef.current,
        getSelectedNodeId: () => selectedIdRef.current,
        selectNode: setSelectedNodeId,
        focusNode,
        launchAttack: handleAttack,
        applyDefense: handleDefend,
        buyNode: (t) => handlePlaceNode(t),
        connectNodes: handleConnectNodes,
        disconnectNodes: handleDisconnectNodes,
        toggleBlockAsn: handleToggleBlockAsn,
        addAclRule: handleAddAclRule,
        deleteAclRule: handleDeleteAclRule,
        setAclDefault: handleSetAclDefault,
        toggleServicePort: handleToggleServicePort,
        addLog,
        clearLogs: () => setLogs([]),
      });
    },
    [
      addLog,
      focusNode,
      handleAddAclRule,
      handleAttack,
      handleConnectNodes,
      handleDefend,
      handleDeleteAclRule,
      handleDisconnectNodes,
      handlePlaceNode,
      handleSetAclDefault,
      handleToggleBlockAsn,
      handleToggleServicePort,
    ]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (!joined) return;

      if (e.key === 'Escape') {
        setPlacingType(null);
        setCableFromId(null);
        setToolMode('select');
        setPaletteOpen(false);
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'с' || e.key === 'С') {
        setToolMode('cable');
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') {
        setToolMode('attack');
      } else if (e.key === '`' || e.key === '~' || e.key === 'ё' || e.key === 'Ё') {
        e.preventDefault();
        setTerminalOpen((o) => !o);
      } else if (e.key === 'Home') {
        focusMine();
      } else if (e.key === 'Delete' && selectedIdRef.current) {
        const n = stateRef.current.nodes[selectedIdRef.current];
        if (n && n.ownerId === localIdRef.current) handleDeleteNode(n.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMine, handleDeleteNode, joined]);

  const st = stateRef.current;
  const me = st.players[localPlayerId] ?? null;
  const allPlayers = Object.values(st.players);
  const selectedNode = selectedNodeId ? st.nodes[selectedNodeId] ?? null : null;
  const selectedOwner = selectedNode ? st.players[selectedNode.ownerId] ?? null : null;
  const isEnemySelected = Boolean(
    joined && selectedNode && selectedNode.ownerId !== localPlayerId && selectedNode.ownerId !== 'isp'
  );
  const forecast =
    isEnemySelected && selectedNode
      ? previewAttackOutcome(st, localPlayerId, selectedNode.id, hoveredAttack ?? 'ddos')
      : null;
  const activeAttacks = joined ? getActiveAttackCount(st, localPlayerId) : 0;
  const maxAttacks = joined ? getMaxConcurrentAttacks(st, localPlayerId) : 1;

  const modeBanner = placingType
    ? `Кликните на сетке, чтобы разместить: ${NODE_BLUEPRINTS[placingType].name} ($${NODE_BLUEPRINTS[placingType].cost}) • Esc — отмена`
    : toolMode === 'cable'
    ? cableFromId
      ? `Выберите второй узел для подключения кабеля • Esc — отмена`
      : `Режим кабеля: кликните первый узел • Esc — отмена`
    : toolMode === 'attack'
    ? `Режим быстрой атаки: кликните по вражескому серверу (DDoS) • Esc — отмена`
    : toolMode === 'delete'
    ? `Режим удаления: кликните по своему узлу (+50% $) или по кабелю • Esc — отмена`
    : null;

  return (
    <div className="app-shell">
      <TopologyCanvas
        stateRef={stateRef}
        cameraRef={cameraRef}
        localPlayerId={localPlayerId}
        selectedNodeId={selectedNodeId}
        toolMode={toolMode}
        placingType={placingType}
        cableFromId={cableFromId}
        previewRoute={forecast && forecast.reachable ? forecast.route : null}
        previewDefenseIds={forecast ? forecast.defenseHops.map((h) => h.id) : []}
        showMinimap={showMinimap && joined}
        onSelectNode={setSelectedNodeId}
        onNodeMoveEnd={handleNodeMoveEnd}
        onPlaceNode={(type, x, y) => handlePlaceNode(type, x, y)}
        onCableClick={handleCableClick}
        onAttackClick={handleQuickAttackClick}
        onDeleteClick={handleDeleteNode}
        onDeleteLink={handleDeleteLink}
      />

      {joined && (
        <>
          <TopBar
            me={me}
            onlineCount={rtStatus.onlineCount}
            totalPlayers={allPlayers.length}
            mode={rtStatus.mode}
            room={rtStatus.room}
            muted={muted}
            onToggleMute={() => {
              sfx.muted = !muted;
              setMuted(!muted);
            }}
            onOpenIcons={() => setIconsModalOpen(true)}
            onFocusMine={focusMine}
            onCopyRoomLink={() => {
              const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(rtStatus.room)}`;
              navigator.clipboard?.writeText(url).catch(() => {});
              addLog('ok', `Ссылка на комнату #${rtStatus.room} скопирована: ${url}`);
            }}
          />

          <LeftToolbar
            toolMode={toolMode}
            placingType={placingType}
            paletteOpen={paletteOpen}
            showMinimap={showMinimap}
            terminalOpen={terminalOpen}
            credits={me?.credits ?? 0}
            onSetTool={(m) => {
              setCableFromId(null);
              setToolMode(m);
            }}
            onTogglePalette={() => setPaletteOpen((o) => !o)}
            onPickPlacing={(t) => {
              setPlacingType(t);
              setToolMode('select');
            }}
            onZoomIn={() => {
              cameraRef.current.zoom = Math.min(2.2, cameraRef.current.zoom * 1.2);
            }}
            onZoomOut={() => {
              cameraRef.current.zoom = Math.max(0.22, cameraRef.current.zoom * 0.82);
            }}
            onFocusMine={focusMine}
            onFitAll={() => focusCoords(0, 0, 0.42)}
            onToggleMinimap={() => setShowMinimap((m) => !m)}
            onToggleTerminal={() => setTerminalOpen((o) => !o)}
            onOpenIcons={() => setIconsModalOpen(true)}
          />

          {modeBanner && <div className="mode-banner">{modeBanner}</div>}

          <div className="killfeed">
            {st.killFeed.slice(0, 4).map((kf) => (
              <div key={kf.id} className="kf-item" style={{ borderLeftColor: kf.color }}>
                {kf.text}
              </div>
            ))}
          </div>

          <Leaderboard
            players={allPlayers}
            localPlayerId={localPlayerId}
            onSelectPlayer={(pid) => {
              const target = st.players[pid];
              if (target) focusCoords(target.zoneCenter.x, target.zoneCenter.y, 0.85);
            }}
          />

          {selectedNode && (
            <InspectorPanel
              node={selectedNode}
              owner={selectedOwner}
              me={me}
              links={Object.values(st.links).filter(
                (l) => l.sourceId === selectedNode.id || l.targetId === selectedNode.id
              )}
              allNodes={st.nodes}
              forecast={forecast}
              cooldowns={cooldownsRef.current}
              activeAttacks={activeAttacks}
              maxAttacks={maxAttacks}
              onClose={() => {
                setHoveredAttack(null);
                setSelectedNodeId(null);
              }}
              onAttack={handleAttack}
              onHoverAttack={setHoveredAttack}
              onDefend={handleDefend}
              onDelete={handleDeleteNode}
              onDisconnectLink={handleDeleteLink}
              onToggleBlockAsn={handleToggleBlockAsn}
              onAddAclRule={handleAddAclRule}
              onDeleteAclRule={handleDeleteAclRule}
              onSetAclDefault={handleSetAclDefault}
              onToggleServicePort={(nid, port) => handleToggleServicePort(nid, port)}
            />
          )}

          {tasksOpen && <TasksWindow tasks={tasks} onClose={() => setTasksOpen(false)} />}

          {latestThreat && Date.now() - latestThreat.timestamp < 12000 && (
            <ThreatToast
              threat={latestThreat}
              isAsnBlocked={Boolean(me && me.blockedAsns.includes(latestThreat.attackerAsn))}
              onCounterDefend={handleDefend}
              onBlockAsn={handleToggleBlockAsn}
              onFocusTarget={(nid) => {
                setSelectedNodeId(nid);
                focusNode(nid);
              }}
              onDismiss={() => setLatestThreat(null)}
            />
          )}

          <TerminalDrawer
            open={terminalOpen}
            logs={logs}
            onToggle={() => setTerminalOpen((o) => !o)}
            onExecute={handleExecuteCli}
          />
        </>
      )}

      {!joined && <JoinModal onJoin={handleJoin} />}

      {joined && me?.defeated && (
        <DefeatModal
          me={me}
          onRedeploy={() => {
            transportRef.current?.send('player_leave', { playerId: me.id });
            transportRef.current?.disconnect();
            setJoined(false);
            setSelectedNodeId(null);
            setLatestThreat(null);
            setTasks({ scannedEnemy: false, defendedNode: false, tacticalHit: false });
            setTasksOpen(true);
            cooldownsRef.current = {};
          }}
        />
      )}

      {iconsModalOpen && <IconStatusModal onClose={() => setIconsModalOpen(false)} />}
    </div>
  );
}
