import React, { useEffect, useRef } from 'react';
import { NODE_BLUEPRINTS } from '../game/constants';
import { getLoadedIcon, getPacketFileImage } from '../game/icons';
import { GameSnapshot, NetLink, NetNode, NodeType, ToolMode } from '../game/types';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

interface TopologyCanvasProps {
  stateRef: React.MutableRefObject<GameSnapshot>;
  cameraRef: React.MutableRefObject<Camera>;
  localPlayerId: string;
  selectedNodeId: string | null;
  toolMode: ToolMode;
  placingType: NodeType | null;
  cableFromId: string | null;
  previewRoute: string[] | null;
  previewDefenseIds: string[];
  showMinimap: boolean;
  onSelectNode: (id: string | null) => void;
  onNodeMoveEnd: (nodeId: string, x: number, y: number) => void;
  onPlaceNode: (type: NodeType, x: number, y: number) => void;
  onCableClick: (nodeId: string) => void;
  onAttackClick: (nodeId: string) => void;
  onDeleteClick: (nodeId: string) => void;
  onDeleteLink: (linkId: string) => void;
}

function getNodeVisualSize(type: NodeType): { w: number; h: number } {
  if (type === 'cloud-isp') return { w: 128, h: 80 };
  if (type === 'router') return { w: 66, h: 50 };
  if (type === 'rack-server') return { w: 54, h: 64 };
  if (type === 'web-server' || type === 'db-server' || type === 'dns-server') return { w: 52, h: 60 };
  return { w: 54, h: 54 };
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  stateRef,
  cameraRef,
  localPlayerId,
  selectedNodeId,
  toolMode,
  placingType,
  cableFromId,
  previewRoute,
  previewDefenseIds,
  showMinimap,
  onSelectNode,
  onNodeMoveEnd,
  onPlaceNode,
  onCableClick,
  onAttackClick,
  onDeleteClick,
  onDeleteLink,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverNodeIdRef = useRef<string | null>(null);
  const hoverLinkIdRef = useRef<string | null>(null);
  const dragRef = useRef<{
    kind: 'none' | 'pan' | 'node';
    startX: number;
    startY: number;
    origCamX: number;
    origCamY: number;
    nodeId?: string;
    origNodeX?: number;
    origNodeY?: number;
    moved: boolean;
  }>({ kind: 'none', startX: 0, startY: 0, origCamX: 0, origCamY: 0, moved: false });
  const pointerWorldRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Latest props stored in refs so RAF loop stays smooth without re-subscribing
  const propsRef = useRef({
    localPlayerId,
    selectedNodeId,
    toolMode,
    placingType,
    cableFromId,
    previewRoute,
    previewDefenseIds,
    showMinimap,
  });
  propsRef.current = {
    localPlayerId,
    selectedNodeId,
    toolMode,
    placingType,
    cableFromId,
    previewRoute,
    previewDefenseIds,
    showMinimap,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const screenToWorld = (sx: number, sy: number) => {
      const rect = canvas.getBoundingClientRect();
      const cam = cameraRef.current;
      return {
        x: (sx - rect.width / 2) / cam.zoom + cam.x,
        y: (sy - rect.height / 2) / cam.zoom + cam.y,
      };
    };

    const hitTestNode = (wx: number, wy: number): NetNode | null => {
      const nodes = Object.values(stateRef.current.nodes);
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        const sz = getNodeVisualSize(n.type);
        const rx = sz.w * 0.56;
        const ry = sz.h * 0.56;
        if (Math.abs(wx - n.x) <= rx && Math.abs(wy - n.y) <= ry) {
          return n;
        }
      }
      return null;
    };

    const hitTestLink = (wx: number, wy: number): NetLink | null => {
      const state = stateRef.current;
      const myId = propsRef.current.localPlayerId;
      const threshold = Math.max(7, Math.min(18, 9 / cameraRef.current.zoom));
      let best: NetLink | null = null;
      let bestDist = threshold;

      for (const l of Object.values(state.links)) {
        const a = state.nodes[l.sourceId];
        const b = state.nodes[l.targetId];
        if (!a || !b) continue;
        if (l.kind === 'backbone' || (a.ownerId === 'isp' && b.ownerId === 'isp')) continue;
        const isMine = l.ownerId === myId || a.ownerId === myId || b.ownerId === myId;
        if (!isMine) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) continue;
        const t = Math.max(0, Math.min(1, ((wx - a.x) * dx + (wy - a.y) * dy) / lenSq));
        const px = a.x + t * dx;
        const py = a.y + t * dy;
        const dist = Math.hypot(wx - px, wy - py);
        if (dist <= bestDist) {
          bestDist = dist;
          best = l;
        }
      }
      return best;
    };

    const drawGrid = (w: number, h: number) => {
      const cam = cameraRef.current;
      // Classic Windows Cisco Packet Tracer / Visio bright drafting grid
      ctx.fillStyle = '#f2f4f7';
      ctx.fillRect(0, 0, w, h);

      const stepMinor = 28 * cam.zoom;
      const stepMajor = stepMinor * 5;
      if (stepMinor >= 8) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
        ctx.lineWidth = 1;
        const offX = ((-cam.x * cam.zoom + w / 2) % stepMinor + stepMinor) % stepMinor;
        const offY = ((-cam.y * cam.zoom + h / 2) % stepMinor + stepMinor) % stepMinor;
        ctx.beginPath();
        for (let x = offX; x < w; x += stepMinor) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = offY; y < h; y += stepMinor) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      if (stepMajor >= 20) {
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
        ctx.lineWidth = 1;
        const offX = ((-cam.x * cam.zoom + w / 2) % stepMajor + stepMajor) % stepMajor;
        const offY = ((-cam.y * cam.zoom + h / 2) % stepMajor + stepMajor) % stepMajor;
        ctx.beginPath();
        for (let x = offX; x < w; x += stepMajor) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = offY; y < h; y += stepMajor) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }
    };

    const drawZones = (state: GameSnapshot, zoom: number, myId: string) => {
      // Central ISP Backbone dashed cloud ring (Packet Tracer white/slate cloud area)
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 10, 215, 165, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 12px "Tahoma", "Segoe UI", sans-serif';
      ctx.fillStyle = '#000080';
      ctx.textAlign = 'center';
      ctx.fillText('INTERNET BACKBONE (BGP CORE)', 0, -133);
      ctx.restore();

      // Player Autonomous System dashed zones (classic Win98/Visio network boxes)
      for (const p of Object.values(state.players)) {
        const isMe = p.id === myId;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.zoneCenter.x, p.zoneCenter.y, p.zoneRadius, 0, Math.PI * 2);
        ctx.fillStyle = isMe ? `${p.color}18` : `${p.color}0e`;
        ctx.fill();
        ctx.strokeStyle = isMe ? p.color : `${p.color}99`;
        ctx.lineWidth = isMe ? 2.4 : 1.7;
        ctx.setLineDash([8, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Classic Win98 floating window-header label above each AS zone
        const label = `${isMe ? '★ ' : ''}AS${p.asn} — ${p.nickname}${p.isBot ? ' [AI]' : ''}`;
        const sub = `${p.subnet}  |  ${Math.floor(p.score)} pts`;
        ctx.font = '700 11.5px "Tahoma", "Segoe UI", sans-serif';
        const tw = Math.max(ctx.measureText(label).width, 136);
        const lx = p.zoneCenter.x;
        const ly = p.zoneCenter.y - p.zoneRadius - 14;
        if (zoom > 0.28) {
          // Box body
          ctx.fillStyle = '#d4d0c8';
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.2;
          ctx.fillRect(lx - tw / 2 - 12, ly - 18, tw + 24, 34);
          ctx.strokeRect(lx - tw / 2 - 12, ly - 18, tw + 24, 34);
          // Blue title bar strip
          ctx.fillStyle = isMe ? '#000080' : p.color;
          ctx.fillRect(lx - tw / 2 - 11, ly - 17, tw + 22, 16);

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(label, lx, ly - 5);
          ctx.font = '700 9.5px "Courier New", monospace';
          ctx.fillStyle = '#000000';
          ctx.fillText(sub, lx, ly + 10);
        }
        ctx.restore();
      }
    };

    const drawPortBadge = (x: number, y: number, text: string, color: string) => {
      ctx.font = '700 8.5px "Courier New", monospace';
      const w = ctx.measureText(text).width + 6;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.fillRect(x - w / 2, y - 6, w, 12);
      ctx.strokeRect(x - w / 2, y - 6, w, 12);
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
    };

    const drawLinks = (state: GameSnapshot, zoom: number) => {
      for (const l of Object.values(state.links)) {
        const a = state.nodes[l.sourceId];
        const b = state.nodes[l.targetId];
        if (!a || !b) continue;

        const congested = l.loadPct > 45;
        const down = a.isolated || b.isolated;

        let color = '#1e3a8a';
        let width = 2;
        let dashed: number[] = [];

        if (l.kind === 'serial') {
          color = congested ? '#cc0000' : '#cc5500';
          width = 2.4;
          dashed = congested ? [6, 4] : [];
        } else if (l.kind === 'fiber') {
          color = congested ? '#cc4400' : '#007744';
          width = 2.4;
        } else if (l.kind === 'tunnel') {
          color = '#5b21b6';
          width = 2;
          dashed = [7, 4];
        } else if (l.kind === 'backbone') {
          color = '#475569';
          width = 3;
          dashed = [6, 4];
        } else if (congested) {
          color = '#cc3300';
        }
        if (down) {
          color = '#9ca3af';
          dashed = [4, 5];
        }

        const isHoverDelete = propsRef.current.toolMode === 'delete' && hoverLinkIdRef.current === l.id;
        if (isHoverDelete) {
          color = '#cc0000';
          width = 4.2;
          dashed = [6, 4];
        }

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dashed);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // PortChannel double-line effect for fiber links (EVE-NG vibe)
        if (l.kind === 'fiber' && !down && zoom > 0.5) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ox = (-dy / len) * 2.5;
          const oy = (dx / len) * 2.5;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(a.x + ox, a.y + oy);
          ctx.lineTo(b.x + ox, b.y + oy);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();

        // Draw authentic EVE-NG interface badges when zoomed in
        if (zoom >= 0.68 && l.kind !== 'backbone') {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          if (len > 86) {
            const off = Math.min(44, len * 0.28);
            const sx = a.x + (dx / len) * off;
            const sy = a.y + (dy / len) * off;
            const tx = b.x - (dx / len) * off;
            const ty = b.y - (dy / len) * off;
            drawPortBadge(sx, sy, l.sourcePort, down ? '#f59e0b' : color);
            drawPortBadge(tx, ty, l.targetPort, down ? '#f59e0b' : color);
          }
        }
      }

      // Live route preview when targeting an enemy node or hovering an attack
      const pr = propsRef.current.previewRoute;
      if (pr && pr.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#cc0000';
        ctx.lineWidth = 3.6;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -(Date.now() / 35) % 16;
        ctx.beginPath();
        for (let i = 0; i < pr.length - 1; i++) {
          const a = state.nodes[pr[i]];
          const b = state.nodes[pr[i + 1]];
          if (!a || !b) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Live cable preview while wiring
      if (propsRef.current.toolMode === 'cable' && propsRef.current.cableFromId) {
        const src = state.nodes[propsRef.current.cableFromId];
        if (src) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(src.x, src.y);
          ctx.lineTo(pointerWorldRef.current.x, pointerWorldRef.current.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const drawPackets = (state: GameSnapshot) => {
      const fileImg = getPacketFileImage();
      const hasFileImg = Boolean(fileImg && fileImg.complete && fileImg.naturalWidth > 0);

      for (const p of state.packets) {
        if (p.progress < 0) continue;
        const a = state.nodes[p.route[p.segmentIndex]];
        const b = state.nodes[p.route[p.segmentIndex + 1]];
        if (!a || !b) continue;
        const x = a.x + (b.x - a.x) * p.progress;
        const y = a.y + (b.y - a.y) * p.progress;

        const isTraffic = p.type === 'traffic';
        ctx.save();
        if (hasFileImg && fileImg) {
          // Crisp classic Windows 98 flying folder/document (directory_open_file_mydocs_4)
          ctx.imageSmoothingEnabled = false;
          const sz = isTraffic ? 17 : 23;
          if (!isTraffic) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.8;
            ctx.fillRect(x - sz / 2 - 2, y - sz / 2 - 2, sz + 4, sz + 4);
            ctx.strokeRect(x - sz / 2 - 2, y - sz / 2 - 2, sz + 4, sz + 4);
          }
          ctx.drawImage(fileImg, Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
        } else if (isTraffic) {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(x - 5, y - 4, 10, 8);
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 5, y - 4, 10, 8);
        }
        ctx.restore();

        if (!isTraffic && p.label) {
          ctx.save();
          ctx.font = '700 9px "Tahoma", sans-serif';
          const lw = ctx.measureText(p.label).width + 6;
          ctx.fillStyle = p.color;
          ctx.fillRect(x - lw / 2, y - 24, lw, 12);
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(x - lw / 2, y - 24, lw, 12);
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.label, x, y - 18);
          ctx.restore();
        }
      }
    };

    const drawRipples = (state: GameSnapshot) => {
      for (const r of state.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life * 0.75);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawNodes = (state: GameSnapshot, zoom: number) => {
      const { selectedNodeId: selId, localPlayerId: myId, cableFromId: cFrom, toolMode: mode } = propsRef.current;
      const hoverId = hoverNodeIdRef.current;

      for (const n of Object.values(state.nodes)) {
        const bp = NODE_BLUEPRINTS[n.type];
        const sz = getNodeVisualSize(n.type);
        const owner = state.players[n.ownerId];
        const isSel = n.id === selId;
        const isHover = n.id === hoverId;
        const isCableSrc = n.id === cFrom;
        const isMe = n.ownerId === myId;
        const isIsp = n.ownerId === 'isp';
        const isPreviewDef = propsRef.current.previewDefenseIds.includes(n.id);
        const isOffline = Boolean(n.offlineUntil && n.offlineUntil > Date.now());
        const recentlyHit = Date.now() - n.lastHitAt < 450;

        ctx.save();

        // Highlight defensive hop along previewed attack route
        if (isPreviewDef) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(sz.w, sz.h) * 0.68, 0, Math.PI * 2);
          ctx.strokeStyle = '#cc5500';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([5, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Selection / hover / attack halo
        if (isSel || isHover || isCableSrc || recentlyHit) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(sz.w, sz.h) * 0.62, 0, Math.PI * 2);
          ctx.strokeStyle = recentlyHit
            ? '#ef4444'
            : isCableSrc
            ? '#38bdf8'
            : mode === 'attack' && !isMe && !isIsp
            ? '#f87171'
            : isSel
            ? '#38bdf8'
            : 'rgba(226, 232, 240, 0.45)';
          ctx.lineWidth = isSel || recentlyHit ? 2.5 : 1.5;
          ctx.fillStyle = recentlyHit
            ? 'rgba(239, 68, 68, 0.16)'
            : isSel
            ? 'rgba(56, 189, 248, 0.14)'
            : 'rgba(255,255,255,0.04)';
          ctx.fill();
          ctx.stroke();
        }

        // DDoS congestion ring
        if (!isIsp && n.ddosLoad > 18) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(sz.w, sz.h) * 0.56, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(249, 115, 22, ${Math.min(0.9, n.ddosLoad / 100)})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Draw crisp PNG (or SVG fallback) icon with subtle shadow so white router pops cleanly
        const loaded = getLoadedIcon(n.type);
        if (loaded && loaded.img.complete && loaded.img.naturalWidth > 0) {
          const ratio = loaded.img.naturalWidth / loaded.img.naturalHeight;
          let dw = sz.w;
          let dh = dw / ratio;
          if (dh > sz.h) {
            dh = sz.h;
            dw = dh * ratio;
          }
          ctx.save();
          if (n.isolated) ctx.globalAlpha = 0.45;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
          ctx.shadowBlur = 4;
          ctx.shadowOffsetY = 2;
          ctx.drawImage(loaded.img, n.x - dw / 2, n.y - dh / 2, dw, dh);
          ctx.restore();
        } else {
          ctx.fillStyle = bp.accent;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 18, 0, Math.PI * 2);
          ctx.fill();
        }

        // Patch badge (v1/v2/v3) & isolated badge
        if (!isIsp && zoom > 0.5) {
          if (n.patchLevel > 0) {
            ctx.fillStyle = '#065f46';
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(n.x + sz.w * 0.22, n.y - sz.h * 0.46, 20, 13, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#d1fae5';
            ctx.font = '700 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`v${n.patchLevel}`, n.x + sz.w * 0.22 + 10, n.y - sz.h * 0.46 + 7);
          }
          if (n.isolated) {
            ctx.fillStyle = '#78350f';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(n.x - 24, n.y - sz.h * 0.48 - 2, 48, 13, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('SHUTDOWN', n.x, n.y - sz.h * 0.48 + 5);
          }
          if (isOffline && n.offlineUntil) {
            const secsLeft = Math.max(1, Math.ceil((n.offlineUntil - Date.now()) / 1000));
            ctx.fillStyle = '#800000';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.fillRect(n.x - 31, n.y - sz.h * 0.48 - 2, 62, 13);
            ctx.strokeRect(n.x - 31, n.y - sz.h * 0.48 - 2, 62, 13);
            ctx.fillStyle = '#ffff00';
            ctx.font = '700 8px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`OFFLINE ${secsLeft}s`, n.x, n.y - sz.h * 0.48 + 5);
          } else if (n.compromised) {
            ctx.fillStyle = '#7f1d1d';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(n.x - 24, n.y - sz.h * 0.48 - 2, 48, 13, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fecaca';
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('BREACHED', n.x, n.y - sz.h * 0.48 + 5);
          }
        }

        // Classic Windows / Packet Tracer icon label + IP below
        if (zoom > 0.35) {
          const textY = n.y + sz.h * 0.52 + 8;
          ctx.font = '700 10.5px "Tahoma", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const statusDot = n.isolated ? '#cc8800' : n.compromised ? '#cc0000' : '#008800';
          const nameWidth = ctx.measureText(n.label).width;
          // Crisp white label box with thin classic border
          ctx.fillStyle = isSel ? '#000080' : 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = isSel ? '#000000' : 'rgba(100, 116, 139, 0.45)';
          ctx.lineWidth = 0.8;
          ctx.fillRect(n.x - nameWidth / 2 - 11, textY - 7, nameWidth + 19, 14);
          ctx.strokeRect(n.x - nameWidth / 2 - 11, textY - 7, nameWidth + 19, 14);

          ctx.fillStyle = isSel ? '#00ff00' : statusDot;
          ctx.beginPath();
          ctx.arc(n.x - nameWidth / 2 - 5, textY, 2.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isSel ? '#ffffff' : '#000000';
          ctx.fillText(n.label, n.x + 3, textY + 0.5);

          if (zoom > 0.6) {
            ctx.font = '700 9px "Courier New", monospace';
            const ipW = ctx.measureText(n.ip).width + 6;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
            ctx.fillRect(n.x - ipW / 2, textY + 8, ipW, 11);
            ctx.fillStyle = owner ? owner.color : '#334155';
            ctx.fillText(n.ip, n.x, textY + 13.5);
          }

          // Compact classic Win98 HP / Shield bar
          if (!isIsp && (isMe || n.discoveredBy.includes(myId) || n.hp < n.maxHp || zoom > 0.75)) {
            const bw = 48;
            const bx = n.x - bw / 2;
            const by = textY + (zoom > 0.6 ? 21 : 10);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#404040';
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, bw, 5);
            ctx.strokeRect(bx, by, bw, 5);
            const hpPct = Math.max(0, Math.min(1, n.hp / n.maxHp));
            ctx.fillStyle = hpPct > 0.5 ? '#009900' : hpPct > 0.25 ? '#cc8800' : '#cc0000';
            ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * hpPct), 3);
            if (n.maxShield > 0 && n.shield > 0) {
              const shPct = Math.max(0, Math.min(1, n.shield / n.maxShield));
              ctx.fillStyle = '#0055cc';
              ctx.fillRect(bx, by + 6, bw * shPct, 2);
            }
          }
        }

        ctx.restore();
      }

      // Ghost preview when placing a new node
      if (propsRef.current.placingType) {
        const pt = pointerWorldRef.current;
        const bp = NODE_BLUEPRINTS[propsRef.current.placingType];
        const loaded = getLoadedIcon(propsRef.current.placingType);
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 32, 0, Math.PI * 2);
        ctx.strokeStyle = bp.accent;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        if (loaded && loaded.img.complete && loaded.img.naturalWidth > 0) {
          ctx.drawImage(loaded.img, pt.x - 24, pt.y - 24, 48, 48);
        }
        ctx.restore();
      }
    };

    const drawFloatingTexts = (state: GameSnapshot) => {
      for (const ft of state.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    };

    const drawMinimap = (state: GameSnapshot, w: number, h: number) => {
      if (!propsRef.current.showMinimap) return;
      const mw = 148;
      const mh = 112;
      const mx = w - mw - 12;
      const my = h - mh - 42;
      const worldSpan = 2600;
      const scale = Math.min(mw, mh) / worldSpan;
      const cx = mx + mw / 2;
      const cy = my + mh / 2;

      ctx.save();
      ctx.fillStyle = '#d4d0c8';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx + 4, my + 4, mw - 8, mh - 8);
      ctx.strokeStyle = '#808080';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx + 4, my + 4, mw - 8, mh - 8);

      // ISP core dot
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Players
      for (const p of Object.values(state.players)) {
        const px = cx + p.zoneCenter.x * scale;
        const py = cy + p.zoneCenter.y * scale;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.id === propsRef.current.localPlayerId ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (p.id === propsRef.current.localPlayerId) {
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Camera viewport rectangle
      const cam = cameraRef.current;
      const vw = (w / cam.zoom) * scale;
      const vh = (h / cam.zoom) * scale;
      const vx = cx + cam.x * scale - vw / 2;
      const vy = cy + cam.y * scale - vh / 2;
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(
        Math.max(mx + 5, vx),
        Math.max(my + 5, vy),
        Math.min(mw - 10, vw),
        Math.min(mh - 10, vh)
      );
      ctx.restore();
    };

    // Mouse / wheel interactions
    const onPointerDown = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Check minimap click jump
      if (propsRef.current.showMinimap) {
        const mw = 148;
        const mh = 112;
        const mx = rect.width - mw - 12;
        const my = rect.height - mh - 42;
        if (sx >= mx && sx <= mx + mw && sy >= my && sy <= my + mh) {
          const scale = Math.min(mw, mh) / 2600;
          cameraRef.current.x = (sx - (mx + mw / 2)) / scale;
          cameraRef.current.y = (sy - (my + mh / 2)) / scale;
          return;
        }
      }

      const wpt = screenToWorld(sx, sy);
      pointerWorldRef.current = wpt;

      if (propsRef.current.placingType) {
        onPlaceNode(propsRef.current.placingType, wpt.x, wpt.y);
        return;
      }

      const hit = hitTestNode(wpt.x, wpt.y);
      const mode = propsRef.current.toolMode;

      if (e.button === 1 || e.button === 2) {
        dragRef.current = {
          kind: 'pan',
          startX: sx,
          startY: sy,
          origCamX: cameraRef.current.x,
          origCamY: cameraRef.current.y,
          moved: false,
        };
        return;
      }

      if (hit) {
        if (mode === 'cable') {
          onCableClick(hit.id);
          return;
        }
        if (mode === 'attack') {
          onAttackClick(hit.id);
          return;
        }
        if (mode === 'delete') {
          onDeleteClick(hit.id);
          return;
        }
        onSelectNode(hit.id);
        if (hit.ownerId === propsRef.current.localPlayerId) {
          dragRef.current = {
            kind: 'node',
            startX: sx,
            startY: sy,
            origCamX: cameraRef.current.x,
            origCamY: cameraRef.current.y,
            nodeId: hit.id,
            origNodeX: hit.x,
            origNodeY: hit.y,
            moved: false,
          };
          return;
        }
      } else if (mode === 'delete') {
        const hitLink = hitTestLink(wpt.x, wpt.y);
        if (hitLink) {
          onDeleteLink(hitLink.id);
          hoverLinkIdRef.current = null;
          return;
        }
      }

      // Pan background
      dragRef.current = {
        kind: 'pan',
        startX: sx,
        startY: sy,
        origCamX: cameraRef.current.x,
        origCamY: cameraRef.current.y,
        moved: false,
      };
    };

    const onPointerMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wpt = screenToWorld(sx, sy);
      pointerWorldRef.current = wpt;

      const drag = dragRef.current;
      if (drag.kind === 'pan') {
        const dx = sx - drag.startX;
        const dy = sy - drag.startY;
        if (Math.hypot(dx, dy) > 3) drag.moved = true;
        cameraRef.current.x = drag.origCamX - dx / cameraRef.current.zoom;
        cameraRef.current.y = drag.origCamY - dy / cameraRef.current.zoom;
      } else if (drag.kind === 'node' && drag.nodeId) {
        const dx = sx - drag.startX;
        const dy = sy - drag.startY;
        if (Math.hypot(dx, dy) > 3) drag.moved = true;
        const n = stateRef.current.nodes[drag.nodeId];
        if (n && drag.origNodeX !== undefined && drag.origNodeY !== undefined) {
          n.x = Math.round(drag.origNodeX + dx / cameraRef.current.zoom);
          n.y = Math.round(drag.origNodeY + dy / cameraRef.current.zoom);
        }
      } else {
        const hit = hitTestNode(wpt.x, wpt.y);
        hoverNodeIdRef.current = hit ? hit.id : null;
        const hitLink = !hit && propsRef.current.toolMode === 'delete' ? hitTestLink(wpt.x, wpt.y) : null;
        hoverLinkIdRef.current = hitLink ? hitLink.id : null;
        canvas.style.cursor = propsRef.current.placingType
          ? 'copy'
          : hit
          ? propsRef.current.toolMode === 'attack'
            ? 'crosshair'
            : propsRef.current.toolMode === 'cable'
            ? 'cell'
            : propsRef.current.toolMode === 'delete'
            ? 'not-allowed'
            : 'pointer'
          : hitLink
          ? 'not-allowed'
          : 'grab';
      }
    };

    const onPointerUp = () => {
      const drag = dragRef.current;
      if (drag.kind === 'node' && drag.nodeId && drag.moved) {
        const n = stateRef.current.nodes[drag.nodeId];
        if (n) onNodeMoveEnd(n.id, n.x, n.y);
      } else if (drag.kind === 'pan' && !drag.moved) {
        onSelectNode(null);
      }
      dragRef.current.kind = 'none';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cam = cameraRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      cam.zoom = Math.max(0.22, Math.min(2.2, cam.zoom * factor));
    };

    const onCtx = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onCtx);

    let rafId = 0;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;
      const cam = cameraRef.current;
      const state = stateRef.current;

      drawGrid(w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      drawZones(state, cam.zoom, propsRef.current.localPlayerId);
      drawLinks(state, cam.zoom);
      drawRipples(state);
      drawPackets(state);
      drawNodes(state, cam.zoom);
      drawFloatingTexts(state);

      ctx.restore();

      drawMinimap(state, w, h);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onCtx);
    };
  }, [stateRef, cameraRef, onSelectNode, onNodeMoveEnd, onPlaceNode, onCableClick, onAttackClick, onDeleteClick, onDeleteLink]);

  return (
    <div className="canvas-stage">
      <canvas ref={canvasRef} />
    </div>
  );
};
