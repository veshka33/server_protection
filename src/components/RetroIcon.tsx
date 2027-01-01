import React from 'react';

export type RetroIconName =
  | 'plus'
  | 'cursor'
  | 'cable'
  | 'crosshair'
  | 'trash'
  | 'zoom-in'
  | 'zoom-out'
  | 'home'
  | 'fit'
  | 'map'
  | 'terminal'
  | 'images'
  | 'dollar'
  | 'activity'
  | 'sword'
  | 'shield'
  | 'radio'
  | 'users'
  | 'volume'
  | 'mute'
  | 'scrub'
  | 'wrench'
  | 'lightning'
  | 'power'
  | 'ban';

interface RetroIconProps {
  name: RetroIconName;
  size?: number;
  className?: string;
}

/**
 * Crisp 16x16 pixel-art icons styled after Windows 98 / 2000 toolbar bitmaps.
 */
export const RetroIcon: React.FC<RetroIconProps> = ({ name, size = 16, className }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    shapeRendering: 'crispEdges' as const,
    className,
    style: { display: 'inline-block', flexShrink: 0, imageRendering: 'pixelated' as const },
    'aria-hidden': true,
  };

  switch (name) {
    case 'plus':
      return (
        <svg {...common}>
          <rect x="6" y="2" width="4" height="12" fill="#000" />
          <rect x="2" y="6" width="12" height="4" fill="#000" />
          <rect x="7" y="3" width="2" height="10" fill="#008000" />
          <rect x="3" y="7" width="10" height="2" fill="#008000" />
          <rect x="7" y="3" width="1" height="1" fill="#00ff00" />
          <rect x="3" y="7" width="3" height="1" fill="#00ff00" />
        </svg>
      );

    case 'cursor':
      return (
        <svg {...common}>
          <path d="M3 1v12h1v-1h1v-1h1v2h1v2h2v-2h1v-2h-1v-1h3V9h-1V8h-1V7H9V6H8V5H7V4H6V3H5V2H4V1z" fill="#000" />
          <path d="M4 3v8h1v-1h1V9h2v2h1v-2H8V8h3V7h-1V6H9V5H8V4H7V3H6V2H5v1z" fill="#fff" />
        </svg>
      );

    case 'cable':
      return (
        <svg {...common}>
          {/* Left RJ45 plug */}
          <rect x="1" y="9" width="4" height="5" fill="#000" />
          <rect x="2" y="10" width="2" height="3" fill="#ffff00" />
          {/* Right RJ45 plug */}
          <rect x="11" y="2" width="4" height="5" fill="#000" />
          <rect x="12" y="3" width="2" height="3" fill="#ffff00" />
          {/* Wire */}
          <rect x="4" y="11" width="4" height="2" fill="#000080" />
          <rect x="7" y="4" width="2" height="9" fill="#000080" />
          <rect x="8" y="4" width="3" height="2" fill="#000080" />
          <rect x="7" y="5" width="1" height="6" fill="#0000ff" />
          <rect x="4" y="11" width="3" height="1" fill="#0000ff" />
        </svg>
      );

    case 'crosshair':
      return (
        <svg {...common}>
          <rect x="5" y="2" width="6" height="1" fill="#800000" />
          <rect x="5" y="13" width="6" height="1" fill="#800000" />
          <rect x="2" y="5" width="1" height="6" fill="#800000" />
          <rect x="13" y="5" width="1" height="6" fill="#800000" />
          <rect x="3" y="3" width="2" height="2" fill="#ff0000" />
          <rect x="11" y="3" width="2" height="2" fill="#ff0000" />
          <rect x="3" y="11" width="2" height="2" fill="#ff0000" />
          <rect x="11" y="11" width="2" height="2" fill="#ff0000" />
          <rect x="7" y="1" width="2" height="4" fill="#ff0000" />
          <rect x="7" y="11" width="2" height="4" fill="#ff0000" />
          <rect x="1" y="7" width="4" height="2" fill="#ff0000" />
          <rect x="11" y="7" width="4" height="2" fill="#ff0000" />
          <rect x="7" y="7" width="2" height="2" fill="#000" />
        </svg>
      );

    case 'trash':
      return (
        <svg {...common}>
          {/* Classic Win98 Recycle Bin */}
          <rect x="5" y="1" width="6" height="2" fill="#000" />
          <rect x="6" y="2" width="4" height="1" fill="#c0c0c0" />
          <rect x="2" y="3" width="12" height="2" fill="#000" />
          <rect x="3" y="4" width="10" height="1" fill="#dfdfdf" />
          <rect x="3" y="5" width="10" height="10" fill="#000" />
          <rect x="4" y="5" width="8" height="9" fill="#c0c0c0" />
          <rect x="4" y="5" width="2" height="9" fill="#ffffff" />
          <rect x="10" y="5" width="2" height="9" fill="#808080" />
          <rect x="5" y="7" width="1" height="6" fill="#008000" />
          <rect x="7" y="7" width="2" height="6" fill="#008000" />
          <rect x="10" y="7" width="1" height="6" fill="#008000" />
          <rect x="6" y="8" width="1" height="1" fill="#00ff00" />
        </svg>
      );

    case 'zoom-in':
      return (
        <svg {...common}>
          <rect x="3" y="2" width="6" height="1" fill="#000" />
          <rect x="3" y="9" width="6" height="1" fill="#000" />
          <rect x="2" y="3" width="1" height="6" fill="#000" />
          <rect x="9" y="3" width="1" height="6" fill="#000" />
          <rect x="3" y="3" width="6" height="6" fill="#ccffff" />
          <rect x="3" y="3" width="2" height="1" fill="#fff" />
          {/* Plus inside glass */}
          <rect x="5" y="4" width="2" height="4" fill="#000080" />
          <rect x="4" y="5" width="4" height="2" fill="#000080" />
          {/* Handle */}
          <rect x="9" y="9" width="2" height="2" fill="#000" />
          <rect x="10" y="10" width="2" height="2" fill="#808000" />
          <rect x="11" y="11" width="2" height="2" fill="#000" />
          <rect x="12" y="12" width="2" height="2" fill="#804000" />
          <rect x="13" y="13" width="2" height="2" fill="#000" />
        </svg>
      );

    case 'zoom-out':
      return (
        <svg {...common}>
          <rect x="3" y="2" width="6" height="1" fill="#000" />
          <rect x="3" y="9" width="6" height="1" fill="#000" />
          <rect x="2" y="3" width="1" height="6" fill="#000" />
          <rect x="9" y="3" width="1" height="6" fill="#000" />
          <rect x="3" y="3" width="6" height="6" fill="#ccffff" />
          <rect x="3" y="3" width="2" height="1" fill="#fff" />
          {/* Minus inside glass */}
          <rect x="4" y="5" width="4" height="2" fill="#800000" />
          {/* Handle */}
          <rect x="9" y="9" width="2" height="2" fill="#000" />
          <rect x="10" y="10" width="2" height="2" fill="#808000" />
          <rect x="11" y="11" width="2" height="2" fill="#000" />
          <rect x="12" y="12" width="2" height="2" fill="#804000" />
          <rect x="13" y="13" width="2" height="2" fill="#000" />
        </svg>
      );

    case 'home':
      return (
        <svg {...common}>
          {/* Classic Win98 red roof house */}
          <rect x="7" y="1" width="2" height="1" fill="#800000" />
          <rect x="5" y="2" width="6" height="2" fill="#ff0000" />
          <rect x="3" y="4" width="10" height="2" fill="#ff0000" />
          <rect x="1" y="6" width="14" height="2" fill="#800000" />
          <rect x="3" y="8" width="10" height="7" fill="#000" />
          <rect x="4" y="8" width="8" height="6" fill="#ffffcc" />
          <rect x="6" y="10" width="4" height="4" fill="#804000" />
          <rect x="9" y="12" width="1" height="1" fill="#ffff00" />
        </svg>
      );

    case 'fit':
      return (
        <svg {...common}>
          <rect x="1" y="1" width="5" height="2" fill="#000080" />
          <rect x="1" y="1" width="2" height="5" fill="#000080" />
          <rect x="10" y="1" width="5" height="2" fill="#000080" />
          <rect x="13" y="1" width="2" height="5" fill="#000080" />
          <rect x="1" y="13" width="5" height="2" fill="#000080" />
          <rect x="1" y="10" width="2" height="5" fill="#000080" />
          <rect x="10" y="13" width="5" height="2" fill="#000080" />
          <rect x="13" y="10" width="2" height="5" fill="#000080" />
          <rect x="5" y="5" width="6" height="6" fill="#000" />
          <rect x="6" y="6" width="4" height="4" fill="#00ffff" />
        </svg>
      );

    case 'map':
      return (
        <svg {...common}>
          <rect x="1" y="2" width="14" height="12" fill="#000" />
          <rect x="2" y="3" width="4" height="10" fill="#ffffcc" />
          <rect x="6" y="3" width="4" height="10" fill="#e0e0b0" />
          <rect x="10" y="3" width="4" height="10" fill="#ffffcc" />
          {/* Little map routes & dots */}
          <rect x="3" y="5" width="2" height="2" fill="#0000ff" />
          <rect x="5" y="6" width="4" height="1" fill="#800000" />
          <rect x="8" y="6" width="2" height="2" fill="#008000" />
          <rect x="10" y="8" width="2" height="2" fill="#ff0000" />
        </svg>
      );

    case 'terminal':
      return (
        <svg {...common}>
          {/* Classic MS-DOS prompt icon */}
          <rect x="1" y="2" width="14" height="12" fill="#000" />
          <rect x="2" y="3" width="12" height="2" fill="#000080" />
          <rect x="12" y="3" width="2" height="2" fill="#c0c0c0" />
          <rect x="3" y="7" width="1" height="1" fill="#00ff00" />
          <rect x="4" y="8" width="1" height="1" fill="#00ff00" />
          <rect x="5" y="9" width="1" height="1" fill="#00ff00" />
          <rect x="4" y="10" width="1" height="1" fill="#00ff00" />
          <rect x="3" y="11" width="1" height="1" fill="#00ff00" />
          <rect x="7" y="11" width="4" height="1" fill="#ffffff" />
        </svg>
      );

    case 'images':
      return (
        <svg {...common}>
          <rect x="1" y="2" width="14" height="12" fill="#000" />
          <rect x="2" y="3" width="12" height="10" fill="#fff" />
          <rect x="3" y="4" width="10" height="8" fill="#008080" />
          <rect x="4" y="5" width="2" height="2" fill="#ffff00" />
          <rect x="3" y="9" width="4" height="3" fill="#008000" />
          <rect x="5" y="8" width="4" height="4" fill="#008000" />
          <rect x="8" y="7" width="5" height="5" fill="#00aa00" />
          <rect x="9" y="6" width="2" height="1" fill="#00ff00" />
        </svg>
      );

    case 'dollar':
      return (
        <svg {...common}>
          <rect x="3" y="2" width="10" height="12" fill="#808000" />
          <rect x="2" y="3" width="12" height="10" fill="#808000" />
          <rect x="3" y="3" width="10" height="10" fill="#ffff00" />
          <rect x="4" y="4" width="8" height="8" fill="#ffcc00" />
          <rect x="7" y="4" width="2" height="8" fill="#804000" />
          <rect x="5" y="5" width="6" height="1" fill="#804000" />
          <rect x="5" y="7" width="6" height="2" fill="#804000" />
          <rect x="5" y="10" width="6" height="1" fill="#804000" />
          <rect x="5" y="6" width="2" height="1" fill="#804000" />
          <rect x="9" y="9" width="2" height="1" fill="#804000" />
        </svg>
      );

    case 'activity':
      return (
        <svg {...common}>
          <rect x="1" y="2" width="14" height="12" fill="#000" />
          <rect x="2" y="3" width="12" height="10" fill="#003300" />
          <rect x="2" y="8" width="3" height="1" fill="#00ff00" />
          <rect x="5" y="6" width="1" height="3" fill="#00ff00" />
          <rect x="6" y="4" width="1" height="3" fill="#00ff00" />
          <rect x="7" y="6" width="1" height="5" fill="#00ff00" />
          <rect x="8" y="9" width="1" height="3" fill="#00ff00" />
          <rect x="9" y="7" width="1" height="3" fill="#00ff00" />
          <rect x="10" y="8" width="4" height="1" fill="#00ff00" />
        </svg>
      );

    case 'sword':
      return (
        <svg {...common}>
          <rect x="12" y="1" width="2" height="2" fill="#808080" />
          <rect x="10" y="3" width="3" height="2" fill="#c0c0c0" />
          <rect x="8" y="5" width="3" height="2" fill="#c0c0c0" />
          <rect x="6" y="7" width="3" height="2" fill="#ffffff" />
          <rect x="4" y="9" width="3" height="2" fill="#808080" />
          {/* Guard */}
          <rect x="3" y="8" width="2" height="2" fill="#800000" />
          <rect x="6" y="11" width="2" height="2" fill="#800000" />
          <rect x="4" y="10" width="2" height="2" fill="#ffff00" />
          {/* Handle */}
          <rect x="2" y="12" width="2" height="2" fill="#804000" />
          <rect x="1" y="13" width="2" height="2" fill="#000" />
        </svg>
      );

    case 'shield':
      return (
        <svg {...common}>
          <rect x="2" y="1" width="12" height="8" fill="#000" />
          <rect x="3" y="9" width="10" height="2" fill="#000" />
          <rect x="5" y="11" width="6" height="2" fill="#000" />
          <rect x="7" y="13" width="2" height="2" fill="#000" />
          {/* 4 classic Windows shield quadrants */}
          <rect x="3" y="2" width="5" height="5" fill="#ff0000" />
          <rect x="8" y="2" width="5" height="5" fill="#00aa00" />
          <rect x="3" y="7" width="5" height="2" fill="#0055cc" />
          <rect x="4" y="9" width="4" height="2" fill="#0055cc" />
          <rect x="6" y="11" width="2" height="2" fill="#0055cc" />
          <rect x="8" y="7" width="5" height="2" fill="#ffff00" />
          <rect x="8" y="9" width="4" height="2" fill="#ffff00" />
          <rect x="8" y="11" width="2" height="2" fill="#ffff00" />
        </svg>
      );

    case 'radio':
      return (
        <svg {...common}>
          <rect x="7" y="6" width="2" height="2" fill="#ff0000" />
          <rect x="7" y="8" width="2" height="6" fill="#000" />
          <rect x="5" y="13" width="6" height="1" fill="#000" />
          <rect x="4" y="4" width="1" height="5" fill="#008000" />
          <rect x="11" y="4" width="1" height="5" fill="#008000" />
          <rect x="2" y="2" width="1" height="9" fill="#00aa00" />
          <rect x="13" y="2" width="1" height="9" fill="#00aa00" />
        </svg>
      );

    case 'users':
      return (
        <svg {...common}>
          {/* Back user */}
          <rect x="9" y="3" width="4" height="4" fill="#ffcc99" />
          <rect x="9" y="2" width="4" height="1" fill="#804000" />
          <rect x="8" y="8" width="6" height="5" fill="#008000" />
          {/* Front user */}
          <rect x="3" y="4" width="4" height="4" fill="#ffcc99" />
          <rect x="3" y="3" width="4" height="1" fill="#000" />
          <rect x="2" y="9" width="6" height="5" fill="#000080" />
          <rect x="4" y="9" width="2" height="2" fill="#fff" />
        </svg>
      );

    case 'volume':
      return (
        <svg {...common}>
          {/* Classic Win98 yellow speaker */}
          <rect x="2" y="6" width="3" height="4" fill="#000" />
          <rect x="3" y="7" width="2" height="2" fill="#c0c0c0" />
          <rect x="5" y="5" width="2" height="6" fill="#000" />
          <rect x="7" y="3" width="2" height="10" fill="#000" />
          <rect x="5" y="6" width="2" height="4" fill="#ffff00" />
          <rect x="7" y="4" width="1" height="8" fill="#ffff00" />
          <rect x="10" y="5" width="1" height="6" fill="#000080" />
          <rect x="12" y="3" width="1" height="10" fill="#000080" />
          <rect x="14" y="5" width="1" height="6" fill="#008080" />
        </svg>
      );

    case 'mute':
      return (
        <svg {...common}>
          <rect x="2" y="6" width="3" height="4" fill="#808080" />
          <rect x="5" y="5" width="2" height="6" fill="#808080" />
          <rect x="7" y="3" width="2" height="10" fill="#808080" />
          <rect x="10" y="5" width="2" height="2" fill="#ff0000" />
          <rect x="12" y="7" width="2" height="2" fill="#ff0000" />
          <rect x="14" y="5" width="2" height="2" fill="#ff0000" />
          <rect x="10" y="9" width="2" height="2" fill="#ff0000" />
          <rect x="14" y="9" width="2" height="2" fill="#ff0000" />
        </svg>
      );

    case 'scrub':
      return (
        <svg {...common}>
          <rect x="4" y="2" width="8" height="2" fill="#008080" />
          <rect x="11" y="3" width="2" height="4" fill="#008080" />
          <rect x="2" y="4" width="2" height="5" fill="#008080" />
          <rect x="4" y="12" width="8" height="2" fill="#000080" />
          <rect x="2" y="9" width="2" height="4" fill="#000080" />
          <rect x="12" y="9" width="2" height="3" fill="#000080" />
          <rect x="10" y="1" width="2" height="4" fill="#00ffff" />
          <rect x="9" y="3" width="3" height="2" fill="#00ffff" />
          <rect x="4" y="11" width="2" height="4" fill="#0000ff" />
        </svg>
      );

    case 'wrench':
      return (
        <svg {...common}>
          <rect x="9" y="1" width="5" height="2" fill="#808080" />
          <rect x="12" y="3" width="2" height="3" fill="#808080" />
          <rect x="8" y="3" width="2" height="4" fill="#c0c0c0" />
          <rect x="10" y="5" width="2" height="2" fill="#c0c0c0" />
          <rect x="6" y="7" width="3" height="2" fill="#808080" />
          <rect x="4" y="9" width="3" height="2" fill="#c0c0c0" />
          <rect x="2" y="11" width="3" height="3" fill="#000" />
          <rect x="3" y="12" width="1" height="1" fill="#ffff00" />
        </svg>
      );

    case 'lightning':
      return (
        <svg {...common}>
          <rect x="7" y="1" width="5" height="2" fill="#000" />
          <rect x="5" y="3" width="5" height="3" fill="#000" />
          <rect x="4" y="6" width="8" height="2" fill="#000" />
          <rect x="7" y="8" width="4" height="3" fill="#000" />
          <rect x="5" y="11" width="4" height="3" fill="#000" />
          <rect x="8" y="2" width="3" height="2" fill="#ffff00" />
          <rect x="6" y="4" width="3" height="2" fill="#ffff00" />
          <rect x="5" y="6" width="6" height="1" fill="#ffff00" />
          <rect x="8" y="7" width="2" height="3" fill="#ffaa00" />
          <rect x="6" y="10" width="2" height="3" fill="#ffaa00" />
        </svg>
      );

    case 'power':
      return (
        <svg {...common}>
          <rect x="7" y="1" width="2" height="6" fill="#cc0000" />
          <rect x="3" y="3" width="2" height="2" fill="#800000" />
          <rect x="11" y="3" width="2" height="2" fill="#800000" />
          <rect x="2" y="5" width="2" height="6" fill="#cc0000" />
          <rect x="12" y="5" width="2" height="6" fill="#cc0000" />
          <rect x="3" y="11" width="2" height="2" fill="#cc0000" />
          <rect x="11" y="11" width="2" height="2" fill="#cc0000" />
          <rect x="5" y="12" width="6" height="2" fill="#800000" />
        </svg>
      );

    case 'ban':
      return (
        <svg {...common}>
          <rect x="4" y="1" width="8" height="2" fill="#cc0000" />
          <rect x="4" y="13" width="8" height="2" fill="#cc0000" />
          <rect x="1" y="4" width="2" height="8" fill="#cc0000" />
          <rect x="13" y="4" width="2" height="8" fill="#cc0000" />
          <rect x="2" y="2" width="2" height="2" fill="#ff0000" />
          <rect x="12" y="2" width="2" height="2" fill="#ff0000" />
          <rect x="2" y="12" width="2" height="2" fill="#ff0000" />
          <rect x="12" y="12" width="2" height="2" fill="#ff0000" />
          {/* Diagonal slash */}
          <rect x="4" y="4" width="2" height="2" fill="#ff0000" />
          <rect x="6" y="6" width="2" height="2" fill="#ff0000" />
          <rect x="8" y="8" width="2" height="2" fill="#ff0000" />
          <rect x="10" y="10" width="2" height="2" fill="#ff0000" />
        </svg>
      );
  }
};
