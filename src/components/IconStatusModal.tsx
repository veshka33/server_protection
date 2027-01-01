import React from 'react';
import { X } from 'lucide-react';
import { FALLBACK_SVG_URLS, ICON_SLOTS, getIconStatusMap } from '../game/icons';

interface IconStatusModalProps {
  onClose: () => void;
}

export const IconStatusModal: React.FC<IconStatusModalProps> = ({ onClose }) => {
  const statusMap = getIconStatusMap();
  const pngCount = Object.values(statusMap).filter((v) => v === 'png').length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="icons-modal" onClick={(e) => e.stopPropagation()}>
        <div className="palette-header" style={{ marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>
              Реестр PNG-иконок ({pngCount} / {ICON_SLOTS.length} загружено)
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>
              Закидывайте ваши прозрачные PNG прямо в <code style={{ color: '#7dd3fc' }}>public/icons/&lt;имя&gt;.png</code> — они подхватятся автоматически!
              Пока файла нет, отображается векторная заглушка EVE-NG.
            </div>
          </div>
          <button className="insp-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {ICON_SLOTS.map((slot) => {
          const isPng = statusMap[slot.type] === 'png';
          const src = isPng ? `/icons/${slot.filename}` : FALLBACK_SVG_URLS[slot.type];
          return (
            <div className="icon-row" key={slot.type}>
              <img src={src} alt={slot.label} />
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f8fafc' }}>
                  {slot.label}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#7dd3fc' }}>
                  public/icons/{slot.filename} • {slot.recommendedSize}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{slot.notes}</div>
              </div>
              <span className={isPng ? 'badge-png' : 'badge-fb'}>
                {isPng ? 'PNG OK' : 'FALLBACK SVG'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
