'use client';
import { useEffect, useReducer, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, RefreshCw, Video, VideoOff, Volume2, WifiOff } from 'lucide-react';
import { AUTO_RETRIES, type VideoCall } from '@/lib/rtc';
import { Spinner } from './ui';

function VideoEl({ stream, muted, mirrored, className }: { stream: MediaStream | null; muted?: boolean; mirrored?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (v.srcObject !== stream) v.srcObject = stream;
    if (!stream) return;
    v.muted = !!muted;
    v.play().catch((e: DOMException) => {
      // Browsers may block sound until the user interacts: play muted and offer a button
      if (!muted && e?.name === 'NotAllowedError') {
        v.muted = true;
        setBlocked(true);
        void v.play().catch(() => {});
      }
    });
  }, [stream, muted]);
  return (
    <>
      <video ref={ref} autoPlay playsInline muted={muted} className={`${className} ${mirrored ? '-scale-x-100' : ''}`} />
      {blocked && (
        <button
          className="btn-primary btn-sm absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            v.muted = false;
            void v.play().then(() => setBlocked(false)).catch(() => {});
          }}
        >
          <Volume2 className="h-4 w-4" /> Enable sound
        </button>
      )}
    </>
  );
}

export function VideoPanel({ call, partnerName, partnerOnline }: { call: VideoCall; partnerName: string | null; partnerOnline: boolean }) {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => call.onChange(force), [call]);

  const inCall = !!call.local;
  const who = partnerName ?? 'your partner';
  const status =
    call.state === 'starting'
      ? 'Starting camera…'
      : call.state === 'waiting'
        ? partnerOnline
          ? `Waiting for ${who} to join the call…`
          : 'Waiting for your partner to come online…'
        : call.state === 'connecting'
          ? `Connecting to ${who}…`
          : call.state === 'reconnecting'
            ? call.attempt > 0
              ? `Reconnecting… (try ${call.attempt} of ${AUTO_RETRIES})`
              : 'Reconnecting…'
            : call.state === 'failed'
              ? call.error
              : null;

  if (!inCall) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-5 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-500/15 text-brand-300">
          <Video className="h-5 w-5" />
        </div>
        <div className="text-sm text-slate-300">
          {call.peerInCall ? `${partnerName ?? 'Your partner'} started a video call` : 'Talk face to face while you code'}
        </div>
        {call.error && <div className="text-xs text-red-300">{call.error}</div>}
        <div className="flex gap-2">
          <button className="btn-primary btn-sm px-3" onClick={() => void call.start(true)} disabled={call.state === 'starting'}>
            {call.state === 'starting' ? <Spinner className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
            {call.peerInCall ? 'Join call' : 'Start video'}
          </button>
          <button className="btn-secondary btn-sm px-3" onClick={() => void call.start(false)} disabled={call.state === 'starting'}>
            <Mic className="h-3.5 w-3.5" /> Audio only
          </button>
        </div>
      </div>
    );
  }

  const failed = call.state === 'failed';
  const reconnecting = call.state === 'reconnecting';
  const remoteVideo = call.remoteHasVideo;
  // From the second automatic try on, offer the lighter audio-only call right away
  const audioOffer =
    reconnecting && call.attempt >= 2 && call.hasVideo ? (
      <button className="btn-secondary btn-sm px-3" onClick={() => call.switchToAudio()} title="Uses much less data">
        <Mic className="h-3.5 w-3.5" /> Switch to audio only
      </button>
    ) : null;

  return (
    <div className="p-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-ink-950">
        {call.remote ? (
          <>
            {/* Kept mounted even without video: it also plays the partner's sound */}
            <VideoEl stream={call.remote} className={`h-full w-full object-cover ${remoteVideo ? '' : 'opacity-0'}`} />
            {!remoteVideo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500/15 text-brand-300">
                  <Mic className="h-5 w-5" />
                </div>
                <span className="text-xs">{partnerName ? `${partnerName} is on audio` : 'Audio call'}</span>
              </div>
            )}
            {reconnecting && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/60 px-4 text-center text-xs text-slate-200">
                <span className="flex items-center gap-2">
                  <Spinner className="h-3.5 w-3.5" /> {status}
                </span>
                {audioOffer}
              </div>
            )}
          </>
        ) : failed ? (
          // The self-preview is hidden here so it cannot cover these buttons in the narrow sidebar
          <div className="flex h-full flex-col items-center justify-center gap-2 overflow-y-auto px-3 py-2 text-center">
            <WifiOff className="h-4 w-4 shrink-0 text-red-300" />
            <span className="text-xs leading-snug text-red-300">{status}</span>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primary btn-sm px-3" onClick={() => call.reconnect()}>
                <RefreshCw className="h-3.5 w-3.5" /> Reconnect
              </button>
              {call.hasVideo && (
                <button className="btn-secondary btn-sm px-3" onClick={() => call.switchToAudio()} title="Uses much less data">
                  <Mic className="h-3.5 w-3.5" /> Audio only
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-slate-400">
            <span className="flex items-center gap-2">
              <Spinner className="h-3.5 w-3.5" /> {status}
            </span>
            {reconnecting && audioOffer}
          </div>
        )}
        {!failed && !(reconnecting && call.attempt >= 2) && (
          <div className="absolute bottom-2 right-2 aspect-video w-1/3 overflow-hidden rounded-lg border border-ink-600 bg-ink-900 shadow-lg">
            {call.camOn && call.hasVideo ? (
              <VideoEl stream={call.local} muted mirrored className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-500">
                <VideoOff className="h-4 w-4" />
              </div>
            )}
          </div>
        )}
        {call.remote && partnerName && remoteVideo && (
          <span className="absolute left-2 top-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-white">{partnerName}</span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-center gap-2">
        <button className={call.micOn ? 'btn-secondary btn-sm' : 'btn-danger btn-sm'} onClick={() => call.toggleMic()} title={call.micOn ? 'Mute' : 'Unmute'}>
          {call.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </button>
        {call.hasVideo && (
          <button className={call.camOn ? 'btn-secondary btn-sm' : 'btn-danger btn-sm'} onClick={() => call.toggleCam()} title={call.camOn ? 'Turn camera off' : 'Turn camera on'}>
            {call.camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>
        )}
        <button className="btn btn-sm bg-red-500 text-white hover:bg-red-400" onClick={() => call.stop()} title="Leave call">
          <PhoneOff className="h-4 w-4" /> Leave
        </button>
      </div>
      {call.mediaError && <div className="mt-1.5 text-center text-xs text-amber-300">{call.mediaError}</div>}
    </div>
  );
}
