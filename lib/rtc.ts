'use client';
// 1:1 video call with WebRTC "perfect negotiation". Signalling goes through the room channel.
import type { RtcSignal } from './collab/room-connection';

function iceServers(): RTCIceServer[] {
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

export type CallState = 'idle' | 'starting' | 'waiting' | 'connecting' | 'connected' | 'failed';

export class VideoCall {
  local: MediaStream | null = null;
  remote: MediaStream | null = null;
  state: CallState = 'idle';
  micOn = true;
  camOn = true;
  /** The partner has their call open (so you can join). */
  peerInCall = false;
  error: string | null = null;
  private pc: RTCPeerConnection | null = null;
  private makingOffer = false;
  private ignoreOffer = false;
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

  private get polite(): boolean {
    const p = this.peerId();
    return !p || this.selfId > p;
  }

  async start(video = true): Promise<void> {
    if (this.local) return;
    this.error = null;
    this.state = 'starting';
    this.emit();
    try {
      this.local = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: video ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } } : false,
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      this.error =
        name === 'NotAllowedError'
          ? 'Camera/microphone permission was denied. Allow it in the browser address bar and try again.'
          : name === 'NotFoundError'
            ? 'No camera or microphone was found.'
            : 'Could not start the camera or microphone.';
      this.state = 'failed';
      this.emit();
      return;
    }
    this.micOn = true;
    this.camOn = video;
    const stream = this.local;
    // The camera or mic can stop on its own (unplugged, taken by another app, permission revoked)
    stream.getTracks().forEach((t) =>
      t.addEventListener('ended', () => {
        if (this.local !== stream) return;
        if (t.kind === 'video') {
          this.camOn = false;
          this.error = 'Your camera stopped (another app may be using it). Leave and start the call again to retry.';
        } else {
          this.micOn = false;
          this.error = 'Your microphone stopped. Leave and start the call again to retry.';
        }
        this.emit();
      }),
    );
    this.createPeer();
    this.state = this.peerInCall ? 'connecting' : 'waiting';
    this.signal({ kind: 'hello' });
    this.emit();
  }

  stop(notify = true): void {
    if (notify && this.local) this.signal({ kind: 'bye' });
    this.pc?.close();
    this.pc = null;
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = null;
    this.remote = null;
    this.error = null;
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

  async handle(msg: RtcSignal): Promise<void> {
    if (msg.kind === 'hello') {
      this.peerInCall = true;
      // Start a fresh negotiation so the partner gets our offer now that they are listening
      if (this.local) {
        this.createPeer();
        this.state = 'connecting';
      }
      this.emit();
      return;
    }
    if (msg.kind === 'bye') {
      this.peerInCall = false;
      this.remote = null;
      if (this.local) {
        this.createPeer();
        this.state = 'waiting';
      }
      this.emit();
      return;
    }
    const pc = this.pc;
    if (!pc) {
      if (msg.kind === 'description' && msg.description.type === 'offer') {
        this.peerInCall = true;
        this.emit();
      }
      return;
    }
    try {
      if (msg.kind === 'description') {
        const d = msg.description;
        const collision = d.type === 'offer' && (this.makingOffer || pc.signalingState !== 'stable');
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) return;
        await pc.setRemoteDescription(d);
        if (d.type === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription) this.signal({ kind: 'description', description: pc.localDescription.toJSON() });
        }
      } else if (msg.kind === 'candidate') {
        try {
          await pc.addIceCandidate(msg.candidate);
        } catch (e) {
          if (!this.ignoreOffer) throw e;
        }
      }
    } catch {
      // negotiation glitches recover on the next offer
    }
  }

  private createPeer() {
    this.pc?.close();
    this.remote = null;
    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    this.pc = pc;
    this.makingOffer = false;
    this.ignoreOffer = false;
    pc.onnegotiationneeded = async () => {
      try {
        this.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription && this.pc === pc) this.signal({ kind: 'description', description: pc.localDescription.toJSON() });
      } catch {
        // ignore
      } finally {
        this.makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && this.pc === pc) this.signal({ kind: 'candidate', candidate: candidate.toJSON() });
    };
    pc.ontrack = (ev) => {
      if (this.pc !== pc) return;
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      this.remote = stream;
      this.emit();
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === 'connected') this.state = 'connected';
      else if (pc.connectionState === 'failed') {
        this.state = 'failed';
        this.error = 'The video connection failed (your networks may block direct calls). Chat and the editor still work.';
      } else if (pc.connectionState === 'disconnected') this.state = 'connecting';
      this.emit();
    };
    this.local?.getTracks().forEach((t) => pc.addTrack(t, this.local!));
  }
}
