'use client';
import { useEffect, useState } from 'react';
import { isLangId, type LangId } from './languages';

export function useMediaQuery(query: string, fallback = true): boolean {
  const [match, setMatch] = useState(fallback);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

const LANG_KEY = 'algomate:lang';

export function getSavedLanguage(): LangId {
  if (typeof window === 'undefined') return 'python';
  const v = localStorage.getItem(LANG_KEY);
  return isLangId(v) ? v : 'python';
}

export function saveLanguage(l: LangId) {
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch {
    // storage full or blocked
  }
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
