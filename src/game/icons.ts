import { NodeType } from './types';

export interface IconSlot {
  type: NodeType;
  filename: string; // relative to public/icons/
  label: string;
  userProvided: boolean;
  recommendedSize: string;
  notes: string;
}

/**
 * Complete registry of device icons.
 * The app tries to load `/icons/<filename>` first.
 * If the PNG file is not present yet, it automatically falls back to a crisp
 * EVE-NG / Cisco-style vector SVG so the canvas always looks sharp.
 */
export const ICON_SLOTS: IconSlot[] = [
  {
    type: 'router',
    filename: 'router.png',
    label: 'Router (Маршрутизатор)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами и оптимизирован.',
  },
  {
    type: 'web-server',
    filename: 'web-server.png',
    label: 'Web Server (Веб-сервер)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами и оптимизирован.',
  },
  {
    type: 'db-server',
    filename: 'db-server.png',
    label: 'Database Server (БД)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами и оптимизирован.',
  },
  {
    type: 'firewall',
    filename: 'firewall.png',
    label: 'Firewall / ACL (Файрвол)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами (классическая кирпичная стена с глобусом).',
  },
  {
    type: 'switch',
    filename: 'switch.png',
    label: 'Switch L2/L3 (Коммутатор)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Извлечено из netcenter_1.ico (256×256).',
  },
  {
    type: 'cloud-isp',
    filename: 'cloud-isp.png',
    label: 'ISP / Internet Cloud (Облако)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами (классическая иконка Entire Network).',
  },
  {
    type: 'pc-bot',
    filename: 'pc-bot.png',
    label: 'PC / Botnet Node (ПК-атакующий)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами (классический Windows монитор + системник).',
  },
  {
    type: 'ids-ips',
    filename: 'ids-ips.png',
    label: 'IDS / IPS Sensor (Сенсор угроз)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Извлечено из SHIDI_SHIELD_INTERNAL.ico (классический щит безопасности Windows).',
  },
  {
    type: 'load-balancer',
    filename: 'load-balancer.png',
    label: 'Load Balancer / WAF',
    userProvided: false,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Сервер/бокс с расходящимися стрелками балансировки.',
  },
  {
    type: 'honeypot',
    filename: 'honeypot.png',
    label: 'Honeypot (Ловушка-приманка)',
    userProvided: true,
    recommendedSize: '112×112 PNG (pixel-art)',
    notes: 'Извлечено из w98_utopia_smiley.ico (пиксельный смайлик Win98).',
  },
  {
    type: 'dns-server',
    filename: 'dns-server.png',
    label: 'DNS / NTP Server',
    userProvided: false,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Сервер в том же стиле, что Web/DB, но с символом DNS/часов/сетки.',
  },
  {
    type: 'rack-server',
    filename: 'rack-server.png',
    label: 'DC Rack Server (Стойка ЦОД)',
    userProvided: false,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Высокая серверная стойка с LED-индикаторами.',
  },
  {
    type: 'vpn-gateway',
    filename: 'vpn-gateway.png',
    label: 'VPN / IPsec Gateway (Шлюз)',
    userProvided: true,
    recommendedSize: '256×256 PNG (прозрачный фон)',
    notes: 'Загружен вами (Wireless Connection с зелёными волнами).',
  },
];

export const ICON_SLOT_MAP: Record<NodeType, IconSlot> = ICON_SLOTS.reduce(
  (acc, slot) => {
    acc[slot.type] = slot;
    return acc;
  },
  {} as Record<NodeType, IconSlot>
);

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Crisp EVE-NG / Cisco Packet Tracer style vector fallbacks used only when
 * `/icons/<name>.png` has not been supplied yet.
 */
export const FALLBACK_SVG_URLS: Record<NodeType, string> = {
  router: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
    <ellipse cx="48" cy="48" rx="38" ry="18" fill="#1d4ed8" stroke="#93c5fd" stroke-width="2.5"/>
    <rect x="10" y="26" width="76" height="22" fill="#1e40af"/>
    <line x1="10" y1="26" x2="10" y2="48" stroke="#93c5fd" stroke-width="2.5"/>
    <line x1="86" y1="26" x2="86" y2="48" stroke="#93c5fd" stroke-width="2.5"/>
    <ellipse cx="48" cy="26" rx="38" ry="17" fill="#2563eb" stroke="#bfdbfe" stroke-width="2.5"/>
    <g stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M30 18 L43 24 M30 24 L30 18 L36 18"/>
      <path d="M66 34 L53 28 M66 28 L66 34 L60 34"/>
      <path d="M66 18 L53 24 M60 18 L66 18 L66 24"/>
      <path d="M30 34 L43 28 M36 34 L30 34 L30 28"/>
    </g>
  </svg>`),
  switch: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="14" y="14" width="68" height="68" rx="9" fill="#0f766e" stroke="#6ee7b7" stroke-width="3"/>
    <rect x="20" y="20" width="56" height="56" rx="6" fill="#14b8a6" fill-opacity="0.28"/>
    <g fill="#f8fafc">
      <polygon points="48,22 57,33 51,33 51,42 45,42 45,33 39,33"/>
      <polygon points="48,74 57,63 51,63 51,54 45,54 45,63 39,63"/>
      <polygon points="22,48 33,39 33,45 42,45 42,51 33,51 33,57"/>
      <polygon points="74,48 63,39 63,45 54,45 54,51 63,51 63,57"/>
    </g>
    <circle cx="48" cy="48" r="5" fill="#ecfdf5"/>
  </svg>`),
  firewall: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <path d="M48 8 L82 22 V48 C82 69 67 82 48 89 C29 82 14 69 14 48 V22 Z" fill="#9a3412" stroke="#fdba74" stroke-width="3"/>
    <g stroke="#fed7aa" stroke-width="2" fill="#ea580c">
      <rect x="25" y="28" width="21" height="12" rx="1"/>
      <rect x="50" y="28" width="21" height="12" rx="1"/>
      <rect x="22" y="43" width="14" height="12" rx="1"/>
      <rect x="39" y="43" width="18" height="12" rx="1"/>
      <rect x="60" y="43" width="14" height="12" rx="1"/>
      <rect x="30" y="58" width="17" height="12" rx="1"/>
      <rect x="50" y="58" width="17" height="12" rx="1"/>
    </g>
    <path d="M48 22 C54 31 61 36 58 46 C56 54 44 55 41 47 C38 39 45 31 48 22 Z" fill="#fef08a" stroke="#f97316" stroke-width="1.5"/>
  </svg>`),
  'web-server': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="14" y="10" width="44" height="74" rx="5" fill="#cbd5e1" stroke="#475569" stroke-width="3"/>
    <line x1="20" y1="24" x2="52" y2="24" stroke="#64748b" stroke-width="3"/>
    <line x1="20" y1="36" x2="52" y2="36" stroke="#64748b" stroke-width="3"/>
    <circle cx="36" cy="58" r="5" fill="#22c55e"/>
    <circle cx="62" cy="60" r="24" fill="#2563eb" stroke="#bfdbfe" stroke-width="3"/>
    <ellipse cx="62" cy="60" rx="11" ry="23" fill="none" stroke="#dbeafe" stroke-width="2"/>
    <line x1="39" y1="60" x2="85" y2="60" stroke="#dbeafe" stroke-width="2"/>
  </svg>`),
  'db-server': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="12" y="10" width="44" height="74" rx="5" fill="#cbd5e1" stroke="#475569" stroke-width="3"/>
    <ellipse cx="62" cy="36" rx="22" ry="9" fill="#60a5fa" stroke="#dbeafe" stroke-width="2"/>
    <rect x="40" y="36" width="44" height="38" fill="#2563eb"/>
    <ellipse cx="62" cy="74" rx="22" ry="9" fill="#1d4ed8" stroke="#bfdbfe" stroke-width="2"/>
    <path d="M40 49 A22 9 0 0 0 84 49" fill="none" stroke="#bfdbfe" stroke-width="2"/>
    <path d="M40 62 A22 9 0 0 0 84 62" fill="none" stroke="#bfdbfe" stroke-width="2"/>
  </svg>`),
  'cloud-isp': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110">
    <defs>
      <radialGradient id="cg" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="65%" stop-color="#cbd5e1"/>
        <stop offset="100%" stop-color="#64748b"/>
      </radialGradient>
    </defs>
    <path d="M44 92 C20 92 10 74 20 56 C14 38 30 22 48 26 C58 8 86 6 98 22 C116 10 144 18 148 38 C168 42 174 66 158 82 C152 90 140 92 128 92 Z" fill="url(#cg)" stroke="#475569" stroke-width="3"/>
    <circle cx="90" cy="56" r="21" fill="#0284c7" fill-opacity="0.22" stroke="#0369a1" stroke-width="2"/>
    <ellipse cx="90" cy="56" rx="10" ry="20" fill="none" stroke="#0369a1" stroke-width="1.8"/>
    <line x1="69" y1="56" x2="111" y2="56" stroke="#0369a1" stroke-width="1.8"/>
  </svg>`),
  'pc-bot': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="14" y="14" width="68" height="48" rx="6" fill="#1e293b" stroke="#f87171" stroke-width="3"/>
    <rect x="21" y="21" width="54" height="34" rx="2" fill="#090d16"/>
    <path d="M27 32 L35 38 L27 44" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
    <line x1="39" y1="44" x2="56" y2="44" stroke="#f87171" stroke-width="3" stroke-linecap="round"/>
    <rect x="40" y="62" width="16" height="10" fill="#64748b"/>
    <path d="M20 76 H76 L82 84 H14 Z" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
  </svg>`),
  'ids-ips': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <circle cx="48" cy="48" r="36" fill="#422006" stroke="#facc15" stroke-width="3"/>
    <circle cx="48" cy="48" r="24" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="6 4"/>
    <circle cx="48" cy="48" r="12" fill="#eab308" fill-opacity="0.35" stroke="#fef08a" stroke-width="2"/>
    <path d="M48 48 L72 28" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="63" cy="36" r="4" fill="#ef4444"/>
    <circle cx="48" cy="48" r="4" fill="#fef08a"/>
  </svg>`),
  'load-balancer': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="12" y="20" width="72" height="56" rx="10" fill="#115e59" stroke="#5eead4" stroke-width="3"/>
    <circle cx="30" cy="48" r="7" fill="#ccfbf1"/>
    <circle cx="68" cy="32" r="5" fill="#99f6e4"/>
    <circle cx="68" cy="48" r="5" fill="#99f6e4"/>
    <circle cx="68" cy="64" r="5" fill="#99f6e4"/>
    <g stroke="#5eead4" stroke-width="3" fill="none" stroke-linecap="round">
      <path d="M37 46 L61 33"/>
      <path d="M37 48 L61 48"/>
      <path d="M37 50 L61 63"/>
    </g>
  </svg>`),
  honeypot: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <polygon points="48,10 82,29 82,67 48,86 14,67 14,29" fill="#500724" stroke="#f472b6" stroke-width="3"/>
    <polygon points="48,24 68,36 68,60 48,72 28,60 28,36" fill="#be185d" stroke="#fbcfe8" stroke-width="2"/>
    <circle cx="48" cy="48" r="9" fill="#facc15" stroke="#fff" stroke-width="2"/>
    <path d="M44 48 H52 M48 44 V52" stroke="#78350f" stroke-width="2.5"/>
  </svg>`),
  'dns-server': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="16" y="12" width="64" height="72" rx="8" fill="#312e81" stroke="#c4b5fd" stroke-width="3"/>
    <circle cx="48" cy="39" r="18" fill="#6366f1" fill-opacity="0.4" stroke="#e0e7ff" stroke-width="2.2"/>
    <ellipse cx="48" cy="39" rx="8" ry="17" fill="none" stroke="#e0e7ff" stroke-width="1.8"/>
    <line x1="30" y1="39" x2="66" y2="39" stroke="#e0e7ff" stroke-width="1.8"/>
    <text x="48" y="74" text-anchor="middle" fill="#f5f3ff" font-family="monospace" font-size="16" font-weight="bold">DNS</text>
  </svg>`),
  'rack-server': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="18" y="8" width="60" height="80" rx="6" fill="#0f172a" stroke="#22d3ee" stroke-width="3"/>
    <g fill="#1e293b" stroke="#38bdf8" stroke-width="1.5">
      <rect x="24" y="16" width="48" height="14" rx="2"/>
      <rect x="24" y="34" width="48" height="14" rx="2"/>
      <rect x="24" y="52" width="48" height="14" rx="2"/>
      <rect x="24" y="70" width="48" height="10" rx="2"/>
    </g>
    <g>
      <circle cx="32" cy="23" r="2.6" fill="#22c55e"/><circle cx="40" cy="23" r="2.6" fill="#38bdf8"/>
      <circle cx="32" cy="41" r="2.6" fill="#22c55e"/><circle cx="40" cy="41" r="2.6" fill="#facc15"/>
      <circle cx="32" cy="59" r="2.6" fill="#22c55e"/><circle cx="40" cy="59" r="2.6" fill="#38bdf8"/>
      <rect x="48" y="21" width="18" height="4" rx="1" fill="#475569"/>
      <rect x="48" y="39" width="18" height="4" rx="1" fill="#475569"/>
      <rect x="48" y="57" width="18" height="4" rx="1" fill="#475569"/>
    </g>
  </svg>`),
  'vpn-gateway': svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect x="12" y="26" width="72" height="46" rx="12" fill="#1e1b4b" stroke="#a5b4fc" stroke-width="3"/>
    <path d="M38 46 V37 A10 10 0 0 1 58 37 V46" fill="none" stroke="#e0e7ff" stroke-width="4" stroke-linecap="round"/>
    <rect x="33" y="45" width="30" height="20" rx="4" fill="#6366f1" stroke="#e0e7ff" stroke-width="2"/>
    <circle cx="48" cy="54" r="3" fill="#fff"/>
    <line x1="48" y1="56" x2="48" y2="61" stroke="#fff" stroke-width="2.5"/>
  </svg>`),
};

export interface LoadedIcon {
  img: HTMLImageElement;
  source: 'png' | 'fallback';
}

const iconCache = new Map<NodeType, LoadedIcon>();
const statusListeners = new Set<() => void>();
let packetFileImg: HTMLImageElement | null = null;

export function getPacketFileImage(): HTMLImageElement | null {
  return packetFileImg;
}

export function subscribeIconStatus(fn: () => void): () => void {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

export function getLoadedIcon(type: NodeType): LoadedIcon | null {
  return iconCache.get(type) ?? null;
}

export function getIconStatusMap(): Record<NodeType, 'png' | 'fallback' | 'loading'> {
  const out = {} as Record<NodeType, 'png' | 'fallback' | 'loading'>;
  for (const slot of ICON_SLOTS) {
    const entry = iconCache.get(slot.type);
    out[slot.type] = entry ? entry.source : 'loading';
  }
  return out;
}

export function preloadAllIcons(): void {
  if (!packetFileImg) {
    const pf = new Image();
    pf.src = '/icons/packet-file.png';
    packetFileImg = pf;
  }
  for (const slot of ICON_SLOTS) {
    if (iconCache.has(slot.type)) continue;
    // Immediately populate fallback so canvas renders cleanly on frame 1
    const fb = new Image();
    fb.src = FALLBACK_SVG_URLS[slot.type];
    iconCache.set(slot.type, { img: fb, source: 'fallback' });

    // Only fetch `/icons/*.png` — if it exists, swap smoothly to the PNG
    const png = new Image();
    png.onload = () => {
      if (png.naturalWidth > 0) {
        iconCache.set(slot.type, { img: png, source: 'png' });
        statusListeners.forEach((fn) => fn());
      }
    };
    png.onerror = () => {
      // keep fallback SVG
    };
    png.src = `/icons/${slot.filename}`;
  }
}
