'use client';
// One connection per open room: a Yjs document synced over a private Supabase Realtime channel
// ("room:<id>", protected by RLS), presence for who is online, and small app events
// (chat, run results, problem changes, WebRTC signalling). The document is also saved to
// `room_docs` so code survives reloads and late joins.
import * as Y from 'yjs';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { base64ToBytes, bytesToBase64 } from '../format';
import type { RunResult } from '../api';

export interface ChatMessage {
  id: string;
  user_id: string;
  name: string;
  content: string;
  created_at: string;
}

export type RoomEvent =
  | { type: 'chat'; message: ChatMessage }
  | { type: 'run-start'; by: string; name: string; mode: 'run' | 'submit' }
  | { type: 'run-result'; by: string; name: string; mode: 'run' | 'submit'; result: RunResult | null; error?: string }
  | { type: 'problem'; slug: string; by: string; name: string }
  | { type: 'rtc'; from: string; data: RtcSignal }
  | { type: 'ended'; by: string; name: string };

// `sid` names the sender's current peer connection and `to` the receiver's, so messages meant
// for an older connection (before a reconnect) are ignored instead of breaking the new one.
export type RtcSignal =
  | { kind: 'hello' }
  | { kind: 'bye' }
  | { kind: 'ping' }
  | { kind: 'description'; description: RTCSessionDescriptionInit; sid?: string; to?: string }
  | { kind: 'candidate'; candidate: RTCIceCandidateInit; sid?: string; to?: string };

export interface Peer {
  userId: string;
  name: string;
  color: string;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'closed';

export interface SelfInfo {
  userId: string;
  name: string;
  color: string;
}

const SAVE_DELAY_MS = 3000;
// Events worth delivering late: sent while the connection is down, they go out after reconnecting
const QUEUED_EVENTS = new Set<RoomEvent['type']>(['chat', 'run-result', 'problem', 'ended']);
const MAX_OUTBOX = 30;

// Supabase reuses a channel object per topic, so a new connection to the same room must wait
// until the previous one (e.g. from a quick remount) has fully left the channel.
let lastTeardown: Promise<void> = Promise.resolve();

export class RoomConnection {
  readonly doc = new Y.Doc();
  readonly awareness = new Awareness(this.doc);
  status: ConnectionStatus = 'connecting';
  peers: Peer[] = [];
  private channel: RealtimeChannel | null = null;
  private eventListeners = new Set<(e: RoomEvent) => void>();
  private changeListeners = new Set<() => void>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private destroyed = false;
  private retries = 0;
  private reopenTimer: ReturnType<typeof setTimeout> | null = null;
  private outbox: RoomEvent[] = [];
  private onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      void this.save();
      return;
    }
    // Back in the foreground: if the channel dropped while the tab was asleep, rejoin right away
    const ch = this.channel;
    if (!this.destroyed && ch && ch.state !== 'joined' && ch.state !== 'joining') {
      this.retries = 0;
      this.setStatus('reconnecting');
      this.scheduleReopen();
    } else if (this.status === 'connected') {
      this.requestSync();
    }
  };

  constructor(readonly roomId: string, readonly self: SelfInfo) {
    this.awareness.setLocalStateField('user', { id: self.userId, name: self.name, color: self.color });
  }

  /** Load the saved document and join the realtime channel. */
  async connect(): Promise<void> {
    const sb = supabase();
    const { data } = await sb.from('room_docs').select('state').eq('room_id', this.roomId).maybeSingle();
    if (this.destroyed) return;
    if (data?.state) {
      try {
        Y.applyUpdate(this.doc, base64ToBytes(data.state), 'db');
      } catch {
        // a corrupt snapshot must not block the room; peers will resync
      }
    }

    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== 'remote' && origin !== 'db') this.broadcast('y', { u: bytesToBase64(update) });
      if (origin !== 'db') this.scheduleSave();
    });
    this.awareness.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
      if (origin === 'remote') return;
      const changed = added.concat(updated, removed);
      this.broadcast('aw', { u: bytesToBase64(encodeAwarenessUpdate(this.awareness, changed)) });
    });

    await lastTeardown;
    if (this.destroyed) return;
    document.addEventListener('visibilitychange', this.onVisibility);
    await this.openChannel();
  }

  /** Join the room channel; on errors, leave and join again with a growing delay. */
  private async openChannel(): Promise<void> {
    const sb = supabase();
    try {
      await sb.realtime.setAuth();
    } catch {
      // token refresh problems surface as a channel error below
    }
    if (this.destroyed) return;
    const ch = sb.channel(`room:${this.roomId}`, {
      config: { private: true, broadcast: { self: false, ack: false }, presence: { key: this.self.userId } },
    });
    ch.on('broadcast', { event: 'y' }, ({ payload }) => this.applyRemote(payload?.u));
    ch.on('broadcast', { event: 'sync-req' }, ({ payload }) => {
      if (!payload?.sv || payload.from === this.self.userId) return;
      try {
        const update = Y.encodeStateAsUpdate(this.doc, base64ToBytes(payload.sv));
        // Include our state vector so the requester can send back what we are missing
        this.broadcast('sync-res', { to: payload.from, u: bytesToBase64(update), sv: bytesToBase64(Y.encodeStateVector(this.doc)) });
        this.broadcast('aw', { u: bytesToBase64(encodeAwarenessUpdate(this.awareness, [this.doc.clientID])) });
      } catch {
        // ignore malformed request
      }
    });
    ch.on('broadcast', { event: 'sync-res' }, ({ payload }) => {
      if (payload?.to !== this.self.userId) return;
      this.applyRemote(payload.u);
      if (typeof payload.sv === 'string') {
        try {
          const missing = Y.encodeStateAsUpdate(this.doc, base64ToBytes(payload.sv));
          // an empty update is 2 bytes
          if (missing.length > 2) this.broadcast('y', { u: bytesToBase64(missing) });
        } catch {
          // ignore malformed state vector
        }
      }
    });
    ch.on('broadcast', { event: 'aw' }, ({ payload }) => {
      if (!payload?.u) return;
      try {
        applyAwarenessUpdate(this.awareness, base64ToBytes(payload.u), 'remote');
      } catch {
        // ignore
      }
    });
    ch.on('broadcast', { event: 'ev' }, ({ payload }) => {
      if (payload && typeof payload.type === 'string') this.eventListeners.forEach((l) => l(payload as RoomEvent));
    });
    ch.on('presence', { event: 'sync' }, () => this.refreshPeers());
    ch.on('presence', { event: 'join' }, ({ key }) => {
      if (key !== this.self.userId) this.requestSync();
    });
    this.channel = ch;
    ch.subscribe(async (status) => {
      if (this.destroyed || this.channel !== ch) return;
      if (status === 'SUBSCRIBED') {
        this.retries = 0;
        this.setStatus('connected');
        this.requestSync();
        this.broadcast('aw', { u: bytesToBase64(encodeAwarenessUpdate(this.awareness, [this.doc.clientID])) });
        try {
          await ch.track({ name: this.self.name, color: this.self.color, online_at: new Date().toISOString() });
        } catch {
          // presence is best effort
        }
        // Deliver chat messages and results that were sent while we were offline
        for (const e of this.outbox.splice(0)) this.broadcast('ev', e);
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        this.setStatus('reconnecting');
        this.scheduleReopen();
      }
    });
  }

  private scheduleReopen() {
    if (this.destroyed || this.reopenTimer) return;
    const delay = Math.min(15000, 1000 * 2 ** Math.min(this.retries, 4)) + Math.random() * 500;
    this.retries++;
    this.reopenTimer = setTimeout(async () => {
      this.reopenTimer = null;
      if (this.destroyed) return;
      const old = this.channel;
      this.channel = null;
      if (old) await supabase().removeChannel(old).catch(() => {});
      await this.openChannel();
    }, delay);
  }

  /** Send an app event to the other people in the room. */
  send(event: RoomEvent): void {
    if (this.status !== 'connected' || !this.channel) {
      if (QUEUED_EVENTS.has(event.type)) {
        this.outbox.push(event);
        if (this.outbox.length > MAX_OUTBOX) this.outbox.shift();
      }
      return;
    }
    this.broadcast('ev', event);
  }

  onEvent(listener: (e: RoomEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  /** Called when status or peers change. */
  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  destroy(): Promise<void> {
    if (this.destroyed) return lastTeardown;
    this.destroyed = true;
    if (this.reopenTimer) clearTimeout(this.reopenTimer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    const teardown = (async () => {
      try {
        // tell the partner our cursor is gone, then save and leave
        removeAwarenessStates(this.awareness, [this.doc.clientID], 'local');
        await this.save().catch(() => {});
        const ch = this.channel;
        this.channel = null;
        if (ch) {
          await ch.untrack().catch(() => {});
          await supabase().removeChannel(ch).catch(() => {});
        }
      } finally {
        this.awareness.destroy();
        this.doc.destroy();
        this.setStatus('closed');
      }
    })();
    lastTeardown = lastTeardown.then(() => teardown).catch(() => {});
    return lastTeardown;
  }

  /** Persist the merged document now (debounced automatically after edits). */
  async save(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.dirty) return;
    this.dirty = false;
    const state = bytesToBase64(Y.encodeStateAsUpdate(this.doc));
    const { error } = await supabase()
      .from('room_docs')
      .upsert({ room_id: this.roomId, state, updated_at: new Date().toISOString() }, { onConflict: 'room_id' });
    if (error) this.dirty = true;
  }

  private scheduleSave() {
    this.dirty = true;
    if (this.destroyed || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.save();
    }, SAVE_DELAY_MS);
  }

  private applyRemote(b64: unknown) {
    if (typeof b64 !== 'string') return;
    try {
      Y.applyUpdate(this.doc, base64ToBytes(b64), 'remote');
    } catch {
      // ignore malformed update
    }
  }

  private requestSync() {
    this.broadcast('sync-req', { from: this.self.userId, sv: bytesToBase64(Y.encodeStateVector(this.doc)) });
  }

  private broadcast(event: string, payload: Record<string, unknown> | RoomEvent) {
    const ch = this.channel;
    if (!ch || this.status !== 'connected') return;
    void ch.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  private refreshPeers() {
    const ch = this.channel;
    if (!ch) return;
    const state = ch.presenceState<{ name?: string; color?: string }>();
    const peers: Peer[] = [];
    for (const [key, metas] of Object.entries(state)) {
      const m = metas[0];
      if (!m) continue;
      peers.push({ userId: key, name: m.name || 'Guest', color: m.color || '#818cf8' });
    }
    this.peers = peers;
    this.changeListeners.forEach((l) => l());
  }

  private setStatus(s: ConnectionStatus) {
    if (this.status === s) return;
    this.status = s;
    this.changeListeners.forEach((l) => l());
  }
}

/**
 * Put starter code into a shared text exactly once, even if several people do it at the same time:
 * the insert is created with a client id derived from the key and content, so every copy of it is
 * the same Yjs operation and merges into one. Re-applying it later is a no-op.
 */
export function seedText(doc: Y.Doc, key: string, content: string): void {
  const tmp = new Y.Doc();
  tmp.clientID = seedClientId(key + '\u0000' + content);
  tmp.getText(key).insert(0, content);
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(tmp), 'seed');
  tmp.destroy();
}

function seedClientId(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // keep it away from small numbers and within 31 bits
  return (h & 0x3fffffff) + 0x40000000;
}
