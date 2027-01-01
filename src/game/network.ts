import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { NetEvent } from './types';

export type RealtimeMode = 'online' | 'local';

declare const __NETWAR_SUPABASE_URL__: string;
declare const __NETWAR_SUPABASE_KEY__: string;

const SUPABASE_URL =
  (typeof __NETWAR_SUPABASE_URL__ !== 'undefined' ? __NETWAR_SUPABASE_URL__ : '') ||
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  '';
const SUPABASE_ANON_KEY =
  (typeof __NETWAR_SUPABASE_KEY__ !== 'undefined' ? __NETWAR_SUPABASE_KEY__ : '') ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  '';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      SUPABASE_URL.startsWith('http') &&
      !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
  );
}

export class RealtimeTransport {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  public mode: RealtimeMode = 'local';
  public connected = false;
  public presenceCount = 1;
  private senderId: string;
  private onEvent: (ev: NetEvent) => void;
  private onStatus: (status: { connected: boolean; mode: RealtimeMode; onlineCount: number; message: string }) => void;

  constructor(
    senderId: string,
    onEvent: (ev: NetEvent) => void,
    onStatus: (status: { connected: boolean; mode: RealtimeMode; onlineCount: number; message: string }) => void
  ) {
    this.senderId = senderId;
    this.onEvent = onEvent;
    this.onStatus = onStatus;
  }

  async connect(room: string, nickname: string): Promise<void> {
    if (!isSupabaseConfigured()) {
      this.mode = 'local';
      this.connected = false;
      this.presenceCount = 1;
      this.onStatus({
        connected: false,
        mode: 'local',
        onlineCount: 1,
        message: 'Локальная AI-арена (добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY для глобального онлайна)',
      });
      return;
    }

    try {
      this.client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
        realtime: {
          params: {
            eventsPerSecond: 20,
          },
        },
      });

      this.mode = 'online';
      const chName = `netwar:${room}`;
      this.channel = this.client.channel(chName, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: this.senderId },
        },
      });

      this.channel.on('broadcast', { event: 'game_event' }, ({ payload }) => {
        const ev = payload as NetEvent;
        if (!ev || ev.senderId === this.senderId) return;
        this.onEvent(ev);
      });

      this.channel.on('presence', { event: 'sync' }, () => {
        if (!this.channel) return;
        const pState = this.channel.presenceState();
        const count = Object.keys(pState).length;
        this.presenceCount = Math.max(1, count);
        this.onStatus({
          connected: this.connected,
          mode: 'online',
          onlineCount: this.presenceCount,
          message: `Supabase Realtime • ${chName}`,
        });
      });

      this.channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          this.connected = true;
          await this.channel?.track({
            id: this.senderId,
            nickname,
            joinedAt: Date.now(),
          });
          this.onStatus({
            connected: true,
            mode: 'online',
            onlineCount: this.presenceCount,
            message: `Supabase Realtime • ${chName}`,
          });
          // Ask existing peers for current topology snapshot
          this.send('state_request', { requesterId: this.senderId });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.connected = false;
          this.mode = 'local';
          this.onStatus({
            connected: false,
            mode: 'local',
            onlineCount: 1,
            message: `Ошибка Supabase (${status}) — переключено на локальную арену`,
          });
        }
      });
    } catch {
      this.mode = 'local';
      this.connected = false;
      this.onStatus({
        connected: false,
        mode: 'local',
        onlineCount: 1,
        message: 'Не удалось подключиться к Supabase — работает локальная арена',
      });
    }
  }

  send(kind: NetEvent['kind'], payload: unknown): void {
    if (!this.channel || !this.connected) return;
    const ev: NetEvent = {
      kind,
      senderId: this.senderId,
      timestamp: Date.now(),
      payload,
    };
    this.channel.send({
      type: 'broadcast',
      event: 'game_event',
      payload: ev,
    });
  }

  disconnect(): void {
    if (this.channel) {
      this.channel.unsubscribe().catch(() => {});
      this.channel = null;
    }
    this.client = null;
    this.connected = false;
  }
}
