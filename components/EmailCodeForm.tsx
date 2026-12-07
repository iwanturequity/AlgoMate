'use client';
// Passwordless sign-in: email a 6-digit code, then type it here. Also creates the account on first use.
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ExternalLink, MailCheck, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';
import { ErrorBox, Spinner } from './ui';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

function inboxLink(email: string): { href: string; label: string } | null {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return { href: 'https://mail.google.com/mail/u/0/#search/AlgoMate+code+newer_than%3A1h', label: 'Open Gmail' };
  }
  if (/^(outlook|hotmail|live|msn)\./.test(domain)) return { href: 'https://outlook.live.com/mail/0/', label: 'Open Outlook' };
  if (/^yahoo\./.test(domain)) return { href: 'https://mail.yahoo.com/', label: 'Open Yahoo Mail' };
  return null;
}

export function EmailCodeForm({ onDone, compact }: { onDone: () => void; compact?: boolean }) {
  const { sendEmailCode, verifyEmailCode } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const lastTried = useRef('');
  const reduce = useReducedMotion();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fail = (err: unknown) => {
    const msg = errorText(err);
    setError(msg);
    setErrorKey((k) => k + 1);
    const wait = msg.match(/wait (\d+) seconds/);
    if (wait) setCooldown(Number(wait[1]));
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email, name);
      setStep('code');
      setCode('');
      lastTried.current = '';
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (value.length !== CODE_LENGTH || busy) return;
    lastTried.current = value;
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(email, value);
      onDone();
    } catch (err) {
      fail(err);
      setBusy(false);
      // Start over with empty boxes so the next try is a clean code
      setCode('');
      lastTried.current = '';
    }
  };

  // Submit on its own once all six digits are in (typed, pasted or autofilled)
  useEffect(() => {
    if (step === 'code' && code.length === CODE_LENGTH && code !== lastTried.current) void verify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  const inbox = inboxLink(email);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 'email' ? (
        <motion.form
          key="email"
          initial={reduce ? false : { opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: -16 }}
          transition={{ duration: 0.2 }}
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div>
            <label className="label" htmlFor="code-email">
              Email
            </label>
            <input
              id="code-email"
              type="email"
              className="input"
              required
              value={email}
              placeholder="you@example.com"
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          {!compact && (
            <div>
              <label className="label" htmlFor="code-name">
                Name <span className="normal-case text-slate-500">(optional, for new accounts)</span>
              </label>
              <input
                id="code-name"
                className="input"
                value={name}
                maxLength={40}
                placeholder="Shown to your coding partner"
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}
          {error && <ErrorBox>{error}</ErrorBox>}
          <button className="btn-primary w-full" disabled={busy || cooldown > 0}>
            {busy ? <Spinner /> : <Send className="h-4 w-4" />} {cooldown > 0 ? `Wait ${cooldown}s` : 'Email me a code'}
          </button>
          <p className="text-center text-xs leading-5 text-slate-500">
            No password needed. New here? This also creates your free account with 7 free matches.
          </p>
        </motion.form>
      ) : (
        <motion.form
          key="code"
          initial={reduce ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: 16 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void verify(code);
          }}
        >
          <div className="flex items-start gap-3 rounded-xl border border-brand-400/25 bg-brand-500/10 p-3">
            <motion.span
              initial={reduce ? false : { scale: 0.6, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/20 text-brand-300"
            >
              <MailCheck className="h-4 w-4" />
            </motion.span>
            <div className="text-sm text-slate-300">
              We sent a 6-digit code to <b className="break-all text-white">{email.trim()}</b>. It expires in 10 minutes.
            </div>
          </div>

          <motion.div key={errorKey} animate={errorKey && !reduce ? { x: [0, -10, 10, -6, 6, 0] } : undefined} transition={{ duration: 0.35 }}>
            <CodeInput value={code} onChange={setCode} disabled={busy} invalid={!!error} />
          </motion.div>

          {error && <ErrorBox>{error}</ErrorBox>}

          <button className="btn-primary w-full" disabled={busy || code.length !== CODE_LENGTH}>
            {busy ? <Spinner /> : <ShieldCheck className="h-4 w-4" />} Verify and sign in
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
              onClick={() => {
                setStep('email');
                setError(null);
                setCode('');
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Change email
            </button>
            <button type="button" className="text-brand-300 hover:underline disabled:text-slate-500 disabled:no-underline" disabled={busy || cooldown > 0} onClick={() => void send()}>
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
          </div>

          <p className="text-center text-xs text-slate-500">
            Can&apos;t find it? Check your Spam or Promotions folder.
            {inbox && (
              <>
                {' '}
                <a href={inbox.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-brand-300 hover:underline">
                  {inbox.label} <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

/** Six digit boxes that accept typing, paste and one-time-code autofill. */
export function CodeInput({ value, onChange, disabled, invalid }: { value: string; onChange: (v: string) => void; disabled?: boolean; invalid?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    refs.current[Math.min(value.length, CODE_LENGTH - 1)]?.focus();
    // focus the first empty box when the step opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the boxes are cleared (wrong code), go back to the first one once they are enabled again
  useEffect(() => {
    if (!value && !disabled) refs.current[0]?.focus();
  }, [value, disabled]);

  // The code is kept without gaps: writing past the end appends
  const setFrom = (index: number, digits: string) => {
    const start = Math.min(index, value.length);
    const next = (value.slice(0, start) + digits + value.slice(start + digits.length)).slice(0, CODE_LENGTH);
    onChange(next);
    refs.current[Math.min(start + digits.length, CODE_LENGTH - 1)]?.focus();
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) {
        onChange(value.slice(0, i - 1) + value.slice(i));
        refs.current[i - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < CODE_LENGTH - 1) refs.current[i + 1]?.focus();
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!digits) return;
    e.preventDefault();
    setFrom(digits.length >= CODE_LENGTH ? 0 : i, digits);
  };

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {Array.from({ length: CODE_LENGTH }, (_, i) => {
        const filled = !!value[i];
        return (
          <motion.input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={i === 0 ? 'otp-code' : undefined}
            aria-label={`Digit ${i + 1}`}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            disabled={disabled}
            value={value[i] ?? ''}
            animate={filled ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={{ duration: 0.18 }}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '');
              if (!digits) return;
              // A whole code autofilled into one box starts from the first box
              if (digits.length >= CODE_LENGTH) return setFrom(0, digits.slice(0, CODE_LENGTH));
              const old = value[i] ?? '';
              const typed = old && digits.length === 2 ? (digits[0] === old ? digits[1] : digits[0]) : digits;
              setFrom(i, typed);
            }}
            onKeyDown={(e) => onKey(i, e)}
            onPaste={(e) => onPaste(i, e)}
            onFocus={(e) => e.target.select()}
            className={`h-12 w-full min-w-0 rounded-xl border bg-ink-850 text-center font-mono text-xl font-semibold text-white outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 disabled:opacity-60 ${
              invalid ? 'border-red-500/50' : filled ? 'border-brand-400/60' : 'border-ink-600'
            }`}
          />
        );
      })}
    </div>
  );
}
