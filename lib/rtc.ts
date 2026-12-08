'use client';
// 1:1 video call with WebRTC "perfect negotiation". Signalling goes through the room channel.
//
// The call heals itself: a short network drop gets an ICE restart, and a failed or stuck connection
// is rebuilt up to AUTO_RETRIES times (with fresh relay credentials, the last time relay-only).
// Only then does the user see "Reconnect" and "Audio only". Each side tags its messages with the
// id of its current peer connection, so late messages for an old connection cannot break a new one.
import type { RtcSignal } from './collab/room-connection';
import { supabase } from './supabase';

function defaultIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const url = process.env.NEXT_PUBLIC_TURN_URL;
  if (url) {
    servers.push({
      urls: url.split(',').map((u) => u.trim()).filter(Boolean),
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return servers;
}

let iceCache: { servers: RTCIceServer[]; expires: number } | null = null;

/** Gets relay (TURN) servers from /api/turn so calls work on strict networks. Falls back to STUN. */
async function loadIceServers(fresh = false): Promise<RTCIceServer[]> {
  if (!fresh && iceCache && iceCache.expires > Date.now()) return iceCache.servers;
  try {
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return defaultIceServers();
    const res = await fetch('/api/turn', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return iceCache?.servers ?? defaultIceServers();
    const body = (await res.json()) as { iceServers?: RTCIceServer[]; relay?: boolean; ttl?: number };
    if (!Array.isArray(body.iceServers) || !body.iceServers.length) return defaultIceServers();
    const servers = body.relay ? body.iceServers : [...body.iceServers, ...defaultIceServers().slice(1)];
    // Refresh well before the credentials expire; retry soon when no relay came back
    const life = body.relay ? Math.max(60, (body.ttl ?? 3600) - 600) * 1000 : 60_000;
    iceCache = { servers, expires: Date.now() + life };
    return servers;
  } catch {
    return iceCache?.servers ?? defaultIceServers();
  }
}

function hasRelay(servers: RTCIceServer[]): boolean {
  return servers.some((s) => (Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => /^turns?:/i.test(u)));
}

function newSid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export type CallState = 'idle' | 'starting' | 'waiting' | 'connecting' | 'reconnecting' | 'connected' | 'failed';

/** Automatic rebuilds before we ask the user. */
export const AUTO_RETRIES = 3;
const RETRY_DELAYS_MS = [1000, 3000, 6000];
/** A connection that is not up after this long is rebuilt. */
const CONNECT_TIMEOUT_MS = 15_000;
/** A dropped connection gets this long to recover on its own before an ICE restart. */
const DISCONNECT_GRACE_MS = 4000;
/** An ICE restart that has not worked after this long is followed by a full rebuild. */
const ICE_RESTART_TIMEOUT_MS = 8000;

export class VideoCall {
  local: MediaStream | null = null;
  remote: MediaStream | null = null;
  state: CallState = 'idle';
  micOn = true;
  camOn = true;
  /** The partner has their call open (so you can join). */
  peerInCall = false;
  /** Could not start the call, or could not connect. */
  error: string | null = null;
  /** The camera or microphone stopped during the call. */
  mediaError: string | null = null;
  /** Which automatic attempt is running while reconnecting (1..AUTO_RETRIES). */
  attempt = 0;
  private pc: RTCPeerConnection | null = null;
  /** The partner's user id as seen on their call messages (presence can lag behind them). */
  private lastPeer: string | null = null;
  /** Counts peer connections, to notice one was made while we were waiting. */
  private gen = 0;
  private sid = '';
  private remoteSid: string | null = null;
  private pendingCandidates: { sid: string; candidate: RTCIceCandidateInit }[] = [];
  private makingOffer = false;
  private ignoreOffer = false;
  private ice: RTCIceServer[] = defaultIceServers();
  private relayOnly = false;
  private lastRebuild = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdog: ReturnType<typeof setTimeout> | null = null;
  private graceTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  constructor(
    private selfId: string,
    private peerId: () => string | null,
    private signal: (data: RtcSignal) => void,
  ) {}

  onChange(l: () => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  /**
   * Only the "impolite" side (the smaller user id) makes offers; the other side answers. With one
   * offerer there is no glare when both sides rebuild at the same time.
   */
  private get polite(): boolean {
    const p = this.peerId() ?? this.lastPeer;
    return !p || this.selfId > p;
  }

  /** You send video (false after "Audio only" or without a camera). */
  get hasVideo(): boolean {
    return (this.local?.getVideoTracks().length ?? 0) > 0;
  }

  /** The partner's video is actually arriving (false when they are audio only or camera off). */
  get remoteHasVideo(): boolean {
    return !!this.remote?.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);
  }

  async start(video = true): Promise<void> {
    if (this.local || this.state === 'starting') return;
    this.error = null;
    this.mediaError = null;
    this.state = 'starting';
    this.emit();
    const icePromise = loadIceServers();
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: video ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } } : false,
      });
      this.ice = await icePromise;
      if ((this.state as CallState) !== 'starting') {
        // The call was left while we were waiting
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      this.local = media;
    } catch (e) {
      const name = (e as DOMException)?.name;
      this.error =
        name === 'NotAllowedError'
          ? 'Camera/microphone permission was denied. Allow it in the browser address bar and try again.'
          : name === 'NotFoundError'
            ? video
              ? 'No camera was found. Try "Audio only".'
              : 'No microphone was found.'
            : name === 'NotReadableError'
              ? 'Your camera or microphone is being used by another app. Close it and try again.'
              : 'Could not start the camera or microphone.';
      this.state = 'failed';
      this.emit();
      return;
    }
    this.micOn = true;
    this.camOn = video;
    this.attempt = 0;
    this.relayOnly = false;
    const stream = this.local;
    // The camera or mic can stop on its own (unplugged, taken by another app, permission revoked)
    stream.getTracks().forEach((t) =>
      t.addEventListener('ended', () => {
        if (this.local !== stream) return;
        if (t.kind === 'video') {
          this.camOn = false;
          this.mediaError = 'Your camera stopped (another app may be using it). Leave and start the call again to retry.';
        } else {
          this.micOn = false;
          this.mediaError = 'Your microphone stopped. Leave and start the call again to retry.';
        }
        this.emit();
      }),
    );
    // A camera held by another app can hand back a track that is already dead: carry on with audio
    for (const t of stream.getTracks()) {
      if (t.readyState !== 'ended') continue;
      if (t.kind === 'video') {
        stream.removeTrack(t);
        this.camOn = false;
        this.mediaError = 'Your camera did not start (another app may be using it). You are on audio only.';
      } else {
        this.micOn = false;
        this.mediaError = 'Your microphone did not start. Leave and start the call again to retry.';
      }
    }
    this.createPeer();
    this.lastRebuild = Date.now();
    if (this.peerInCall) {
      this.state = 'connecting';
      this.armWatchdog();
    } else {
      this.state = 'waiting';
    }
    this.signal({ kind: 'hello' });
    this.emit();
  }

  stop(notify = true): void {
    if (notify && this.local) this.signal({ kind: 'bye' });
    this.clearTimers();
    this.pc?.close();
    this.pc = null;
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = null;
    this.remote = null;
    this.error = null;
    this.mediaError = null;
    this.attempt = 0;
    this.state = 'idle';
    this.emit();
  }

  toggleMic(): void {
    this.micOn = !this.micOn;
    this.local?.getAudioTracks().forEach((t) => (t.enabled = this.micOn));
    this.emit();
  }

  toggleCam(): void {
    const tracks = this.local?.getVideoTracks() ?? [];
    if (!tracks.length) return;
    this.camOn = !this.camOn;
    tracks.forEach((t) => (t.enabled = this.camOn));
    this.emit();
  }

  /** The user pressed Reconnect: start over with fresh relay credentials. */
  reconnect(): void {
    if (!this.local) return;
    this.attempt = 0;
    this.relayOnly = false;
    this.error = null;
    void this.rebuild(true);
  }

  /** Stop sending video (uses much less data on a weak network) and connect again. */
  switchToAudio(): void {
    const stream = this.local;
    if (!stream) return;
    stream.getVideoTracks().forEach((t) => {
      t.stop();
      stream.removeTrack(t);
    });
    this.camOn = false;
    this.mediaError = null;
    this.attempt = 0;
    this.error = null;
    void this.rebuild(true);
  }

  /**
   * The partner came online again, or our own room connection came back after a drop: messages
   * may have been lost, so offer the call again. A call that is working is left alone.
   */
  announce(): void {
    if (!this.local) return;
    if (this.pc?.connectionState === 'connected') {
      this.signal({ kind: 'ping' });
      return;
    }
    // A rebuild was just made (both triggers often fire together)
    if (Date.now() - this.lastRebuild < 3000 && (this.state === 'connecting' || this.state === 'reconnecting')) return;
    this.attempt = 0;
    void this.rebuild(false);
  }

  /** The partner went offline. A working call is left alone: WebRTC tells us if they really left. */
  partnerOffline(): void {
    if (this.pc?.connectionState === 'connected') return;
    this.peerInCall = false;
    this.remote = null;
    if (this.local) {
      this.clearTimers();
      this.createPeer();
      this.state = 'waiting';
      this.error = null;
      this.attempt = 0;
    }
    this.emit();
  }

  async handle(msg: RtcSignal, from?: string): Promise<void> {
    if (from) this.lastPeer = from;
    if (msg.kind === 'ping') {
      if (!this.peerInCall) {
        this.peerInCall = true;
        this.emit();
      }
      return;
    }
    if (msg.kind === 'hello') {
      this.peerInCall = true;
      // Not in the call: say so, so the partner shows "waiting" instead of retrying in vain
      if (!this.local && this.state !== 'starting') this.signal({ kind: 'bye' });
      // The partner (re)built their connection: build a fresh one too and negotiate with it
      if (this.local) {
        this.clearTimers();
        this.createPeer();
        this.lastRebuild = Date.now();
        if (this.state === 'failed') this.error = null;
        this.state = this.attempt > 0 ? 'reconnecting' : 'connecting';
        this.armWatchdog();
      }
      this.emit();
      return;
    }
    if (msg.kind === 'bye') {
      this.peerInCall = false;
      this.remote = null;
      if (this.local) {
        this.clearTimers();
        this.createPeer();
        this.state = 'waiting';
        this.error = null;
        this.attempt = 0;
      }
      this.emit();
      return;
    }
    let pc = this.pc;
    if (!pc) {
      if (msg.kind === 'description' && msg.description.type === 'offer') {
        this.peerInCall = true;
        this.emit();
      }
      return;
    }
    // Meant for one of our older connections
    if (msg.to && msg.to !== this.sid) return;
    try {
      if (msg.kind === 'description') {
        const d = msg.description;
        if (this.state === 'waiting' && this.local) {
          // The partner is in the call after all
          this.peerInCall = true;
          this.state = 'connecting';
          this.armWatchdog();
          this.emit();
        }
        if (d.type === 'offer' && msg.sid && this.remoteSid && msg.sid !== this.remoteSid) {
          // The partner rebuilt their side without a hello reaching us: start fresh for the new one
          this.createPeer();
          pc = this.pc!;
          this.state = this.attempt > 0 ? 'reconnecting' : 'connecting';
          this.armWatchdog();
          this.emit();
        }
        const collision = d.type === 'offer' && (this.makingOffer || pc.signalingState !== 'stable');
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) return;
        await pc.setRemoteDescription(d);
        if (this.pc !== pc) return;
        if (msg.sid && this.remoteSid !== msg.sid) {
          this.remoteSid = msg.sid;
          await this.flushCandidates(pc);
        }
        if (d.type === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription && this.pc === pc) {
            this.signal({ kind: 'description', description: pc.localDescription.toJSON(), sid: this.sid, to: this.remoteSid ?? undefined });
          }
        }
      } else if (msg.kind === 'candidate') {
        if (msg.sid && msg.sid !== this.remoteSid) {
          // From a connection we have not heard the offer/answer of yet: keep it for a moment
          this.pendingCandidates.push({ sid: msg.sid, candidate: msg.candidate });
          if (this.pendingCandidates.length > 60) this.pendingCandidates.shift();
          return;
        }
        try {
          await pc.addIceCandidate(msg.candidate);
        } catch {
          // stale or belongs to an ignored offer
        }
      }
    } catch {
      // negotiation glitches recover on the next offer, or the watchdog rebuilds the connection
    }
  }

  // ---- internals ------------------------------------------------------------------------

  private async flushCandidates(pc: RTCPeerConnection) {
    const ready = this.pendingCandidates.filter((c) => c.sid === this.remoteSid);
    this.pendingCandidates = this.pendingCandidates.filter((c) => c.sid !== this.remoteSid);
    for (const c of ready) {
      if (this.pc !== pc) return;
      await pc.addIceCandidate(c.candidate).catch(() => {});
    }
  }

  private clearTimers() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.watchdog) clearTimeout(this.watchdog);
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.retryTimer = this.watchdog = this.graceTimer = null;
  }

  /** Build a new connection and ask the partner to do the same. */
  private async rebuild(freshIce: boolean) {
    this.clearTimers();
    this.lastRebuild = Date.now();
    const gen = this.gen;
    this.ice = await loadIceServers(freshIce);
    // Left the call, or the partner's hello already started a fresh connection meanwhile
    if (!this.local || this.gen !== gen) return;
    this.createPeer();
    if (!this.peerId()) {
      // The partner is offline; we offer the call again when they come back
      this.state = 'waiting';
      this.peerInCall = false;
      this.emit();
      return;
    }
    this.state = this.attempt > 0 ? 'reconnecting' : 'connecting';
    this.signal({ kind: 'hello' });
    this.armWatchdog();
    this.emit();
  }

  private scheduleRetry() {
    if (!this.local || this.retryTimer) return;
    if (this.watchdog) clearTimeout(this.watchdog);
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.watchdog = this.graceTimer = null;
    this.remote = null;
    if (!this.peerId()) {
      this.state = 'waiting';
      this.peerInCall = false;
      this.attempt = 0;
      this.emit();
      return;
    }
    if (this.attempt >= AUTO_RETRIES) {
      this.state = 'failed';
      this.error = 'Video could not reconnect. Your network may be blocking calls. Chat and the editor still work.';
      this.emit();
      return;
    }
    const delay = RETRY_DELAYS_MS[Math.min(this.attempt, RETRY_DELAYS_MS.length - 1)] + Math.random() * 800;
    this.attempt++;
    // Last automatic try: go through the relay server only, which gets past most strict networks
    this.relayOnly = this.attempt >= AUTO_RETRIES;
    this.state = 'reconnecting';
    this.emit();
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.rebuild(this.attempt > 1);
    }, delay);
  }

  private armWatchdog(ms = CONNECT_TIMEOUT_MS) {
    if (this.watchdog) clearTimeout(this.watchdog);
    const pc = this.pc;
    this.watchdog = setTimeout(() => {
      this.watchdog = null;
      if (!pc || this.pc !== pc || !this.local) return;
      if (pc.connectionState !== 'connected') this.scheduleRetry();
    }, ms);
  }

  private createPeer() {
    this.pc?.close();
    this.remote = null;
    const relay = this.relayOnly && hasRelay(this.ice);
    const pc = new RTCPeerConnection({ iceServers: this.ice, iceTransportPolicy: relay ? 'relay' : 'all' });
    const sid = newSid();
    this.gen++;
    this.pc = pc;
    this.sid = sid;
    this.remoteSid = null;
    this.pendingCandidates = [];
    this.makingOffer = false;
    this.ignoreOffer = false;
    pc.onnegotiationneeded = async () => {
      // The answering side never offers (see `polite`)
      if (this.polite || this.pc !== pc) return;
      try {
        this.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription && this.pc === pc) {
          this.signal({ kind: 'description', description: pc.localDescription.toJSON(), sid, to: this.remoteSid ?? undefined });
        }
      } catch {
        // ignore
      } finally {
        this.makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && this.pc === pc) this.signal({ kind: 'candidate', candidate: candidate.toJSON(), sid, to: this.remoteSid ?? undefined });
    };
    pc.ontrack = (ev) => {
      if (this.pc !== pc) return;
      // Re-render when the partner turns their camera off/on or the track ends
      const update = () => this.pc === pc && this.emit();
      ev.track.addEventListener('mute', update);
      ev.track.addEventListener('unmute', update);
      ev.track.addEventListener('ended', update);
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      this.remote = stream;
      this.emit();
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const s = pc.connectionState;
      if (s === 'connected') {
        this.clearTimers();
        this.attempt = 0;
        this.relayOnly = false;
        this.error = null;
        this.state = 'connected';
      } else if (s === 'disconnected') {
        // Usually a short network blip that heals by itself; if not, restart ICE, then rebuild
        if (this.state === 'connected') this.state = 'reconnecting';
        if (this.graceTimer) clearTimeout(this.graceTimer);
        this.graceTimer = setTimeout(() => {
          this.graceTimer = null;
          if (this.pc !== pc || pc.connectionState === 'connected') return;
          // The offering side restarts ICE (new network paths); the other side answers it
          if (!this.polite) {
            try {
              pc.restartIce();
            } catch {
              // older browsers: the watchdog rebuilds instead
            }
          }
          this.armWatchdog(ICE_RESTART_TIMEOUT_MS);
        }, DISCONNECT_GRACE_MS);
      } else if (s === 'failed') {
        this.scheduleRetry();
        return;
      }
      this.emit();
    };
    this.local?.getTracks().forEach((t) => pc.addTrack(t, this.local!));
  }
}
