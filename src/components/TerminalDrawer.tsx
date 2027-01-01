import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Terminal } from 'lucide-react';
import { CLI_AUTOCOMPLETE_COMMANDS } from '../game/cli';
import { LogEntry } from '../game/types';

interface TerminalDrawerProps {
  open: boolean;
  logs: LogEntry[];
  onToggle: () => void;
  onExecute: (cmd: string) => void;
}

export const TerminalDrawer: React.FC<TerminalDrawerProps> = ({ open, logs, onToggle, onExecute }) => {
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const logsEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      logsEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [logs, open]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 40)]);
    setHistIdx(-1);
    onExecute(trimmed);
    setValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(history.length - 1, histIdx + 1);
      if (next >= 0 && history[next]) {
        setHistIdx(next);
        setValue(history[next]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = histIdx - 1;
      if (next >= 0) {
        setHistIdx(next);
        setValue(history[next]);
      } else {
        setHistIdx(-1);
        setValue('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const token = value.trim().toLowerCase();
      if (!token) return;
      const match = CLI_AUTOCOMPLETE_COMMANDS.find((c) => c.startsWith(token));
      if (match) setValue(match + ' ');
    }
  };

  return (
    <div className={`terminal-drawer ${open ? 'open' : 'closed'}`}>
      <div
        className="term-bar"
        onClick={() => {
          onToggle();
          if (!open) setTimeout(() => inputRef.current?.focus(), 60);
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Terminal size={13} color="#34d399" />
          <span>CLI Console (help • nmap • ddos • exploit • buy • iptables)</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#64748b', fontSize: 10 }}>{logs.length} events</span>
          {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </div>
      </div>

      {open && (
        <>
          <div className="term-logs">
            {logs.map((entry) => (
              <div key={entry.id} className={`log-line log-${entry.level}`}>
                <span className="log-ts">[{entry.timestamp}]</span>
                {entry.text}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
          <div className="term-input-row">
            <span className="term-prompt">root@netwar:~#</span>
            <input
              ref={inputRef}
              className="term-input"
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='Введите команду (например: help, players, buy firewall, nmap, ddos)...'
              spellCheck={false}
              autoComplete="off"
            />
          </div>
        </>
      )}
    </div>
  );
};
