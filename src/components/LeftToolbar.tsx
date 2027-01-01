import React from 'react';
import { NODE_BLUEPRINTS } from '../game/constants';
import { FALLBACK_SVG_URLS, getLoadedIcon } from '../game/icons';
import { NodeType, ToolMode } from '../game/types';
import { RetroIcon } from './RetroIcon';

interface LeftToolbarProps {
  toolMode: ToolMode;
  placingType: NodeType | null;
  paletteOpen: boolean;
  showMinimap: boolean;
  terminalOpen: boolean;
  credits: number;
  onSetTool: (mode: ToolMode) => void;
  onTogglePalette: () => void;
  onPickPlacing: (type: NodeType | null) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFocusMine: () => void;
  onFitAll: () => void;
  onToggleMinimap: () => void;
  onToggleTerminal: () => void;
  onOpenIcons: () => void;
}

const GROUPS: Array<{ title: string; types: NodeType[] }> = [
  { title: 'Сеть / Ядро', types: ['router', 'switch'] },
  { title: 'Серверы (доход $)', types: ['web-server', 'db-server', 'dns-server', 'rack-server'] },
  { title: 'Защита / SecOps', types: ['firewall', 'load-balancer', 'ids-ips', 'vpn-gateway', 'honeypot'] },
  { title: 'Атака', types: ['pc-bot'] },
];

export const LeftToolbar: React.FC<LeftToolbarProps> = ({
  toolMode,
  placingType,
  paletteOpen,
  showMinimap,
  terminalOpen,
  credits,
  onSetTool,
  onTogglePalette,
  onPickPlacing,
  onZoomIn,
  onZoomOut,
  onFocusMine,
  onFitAll,
  onToggleMinimap,
  onToggleTerminal,
  onOpenIcons,
}) => {
  const iconSrc = (type: NodeType) => {
    const loaded = getLoadedIcon(type);
    return loaded?.source === 'png' ? `/icons/${type}.png` : FALLBACK_SVG_URLS[type];
  };

  return (
    <>
      <aside className="left-toolbar">
        <button
          className={`tb-btn ${paletteOpen ? 'active' : ''}`}
          onClick={onTogglePalette}
          title="Добавить узел (+)"
        >
          <RetroIcon name="plus" size={18} />
        </button>
        <button
          className={`tb-btn ${toolMode === 'select' && !placingType ? 'active' : ''}`}
          onClick={() => {
            onPickPlacing(null);
            onSetTool('select');
          }}
          title="Выбор и перетаскивание (Esc)"
        >
          <RetroIcon name="cursor" size={18} />
        </button>
        <button
          className={`tb-btn ${toolMode === 'cable' ? 'active' : ''}`}
          onClick={() => {
            onPickPlacing(null);
            onSetTool('cable');
          }}
          title="Соединить кабелем (C)"
        >
          <RetroIcon name="cable" size={18} />
        </button>
        <button
          className={`tb-btn danger ${toolMode === 'attack' ? 'active' : ''}`}
          onClick={() => {
            onPickPlacing(null);
            onSetTool('attack');
          }}
          title="Быстрая атака (A)"
        >
          <RetroIcon name="crosshair" size={18} />
        </button>
        <button
          className={`tb-btn danger ${toolMode === 'delete' ? 'active' : ''}`}
          onClick={() => {
            onPickPlacing(null);
            onSetTool('delete');
          }}
          title="Удалить узел (+50% $) или отсоединить кабель"
        >
          <RetroIcon name="trash" size={18} />
        </button>

        <div className="tb-divider" />

        <button className="tb-btn" onClick={onZoomIn} title="Приблизить">
          <RetroIcon name="zoom-in" size={18} />
        </button>
        <button className="tb-btn" onClick={onZoomOut} title="Отдалить">
          <RetroIcon name="zoom-out" size={18} />
        </button>
        <button className="tb-btn" onClick={onFocusMine} title="Моя сеть (Home)">
          <RetroIcon name="home" size={18} />
        </button>
        <button className="tb-btn" onClick={onFitAll} title="Вся карта">
          <RetroIcon name="fit" size={18} />
        </button>

        <div className="tb-divider" />

        <button
          className={`tb-btn ${showMinimap ? 'active' : ''}`}
          onClick={onToggleMinimap}
          title="Миникарта"
        >
          <RetroIcon name="map" size={18} />
        </button>
        <button
          className={`tb-btn ${terminalOpen ? 'active' : ''}`}
          onClick={onToggleTerminal}
          title="CLI Терминал (~)"
        >
          <RetroIcon name="terminal" size={18} />
        </button>
        <button className="tb-btn" onClick={onOpenIcons} title="Список PNG-иконок">
          <RetroIcon name="images" size={18} />
        </button>
      </aside>

      {paletteOpen && (
        <div className="build-palette">
          <div className="palette-header">
            <span>Add Device — Network Palette</span>
            <button className="win-titlebar-btn" onClick={onTogglePalette}>×</button>
          </div>
          <div className="palette-body">
          {GROUPS.map((g) => (
            <div key={g.title} className="palette-group">
              <div className="palette-group-title">{g.title}</div>
              <div className="palette-grid">
                {g.types.map((t) => {
                  const bp = NODE_BLUEPRINTS[t];
                  const affordable = credits >= bp.cost;
                  return (
                    <button
                      key={t}
                      className={`palette-item ${placingType === t ? 'selected' : ''}`}
                      disabled={!affordable}
                      onClick={() => onPickPlacing(placingType === t ? null : t)}
                      title={bp.description}
                    >
                      <img src={iconSrc(t)} alt={bp.shortName} />
                      <div className="palette-item-name">{bp.shortName}</div>
                      <div className="palette-item-cost">
                        ${bp.cost}
                        {bp.incomePerSec > 0 ? ` • +${bp.incomePerSec}/s` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          </div>
        </div>
      )}
    </>
  );
};
