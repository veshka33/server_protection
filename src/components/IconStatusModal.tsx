import React from 'react';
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
        <div className="win-titlebar">
          <span>Icon Manager — {pngCount} / {ICON_SLOTS.length} PNG loaded (+ packet-file.png)</span>
          <button className="win-titlebar-btn" onClick={onClose}>×</button>
        </div>

        <div className="icons-modal-body">
          <div style={{ fontSize: 11, color: '#222', marginBottom: 8, lineHeight: 1.35 }}>
            Прозрачные PNG загружаются из <b>public/icons/&lt;имя&gt;.png</b>. Для летающих пакетов используется
            <b> public/icons/packet-file.png</b> (ваш <code>directory_open_file_mydocs_4</code>).
          </div>

          <div className="icon-row">
            <img
              src="/icons/packet-file.png"
              alt="Flying file"
              style={{ imageRendering: 'pixelated' }}
            />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#000080' }}>
                Flying Packet / File (directory_open_file_mydocs_4)
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#333' }}>
                public/icons/packet-file.png • Летает по кабелям при передаче и атаках!
              </div>
            </div>
            <span className="badge-png">PNG OK</span>
          </div>

          {ICON_SLOTS.map((slot) => {
            const isPng = statusMap[slot.type] === 'png';
            const src = isPng ? `/icons/${slot.filename}` : FALLBACK_SVG_URLS[slot.type];
            return (
              <div className="icon-row" key={slot.type}>
                <img src={src} alt={slot.label} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#000' }}>
                    {slot.label}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#000080' }}>
                    public/icons/{slot.filename} • {slot.recommendedSize}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#444' }}>{slot.notes}</div>
                </div>
                <span className={isPng ? 'badge-png' : 'badge-fb'}>
                  {isPng ? 'PNG OK' : 'FALLBACK'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
