import type { State } from '../types';
import { defaults } from '../data/defaults';
export const KEY = 'yep-wheel-v1';
export function parse(raw: string): State {
  const d = JSON.parse(raw);
  if (!d || !['players','items','prizes','history'].every(k => Array.isArray(d[k])) || !d.items.length) throw new Error('Dữ liệu không hợp lệ');
  const legacyItems: Record<string, string> = { skip: '⏭️', half: '🥃', one: '🍺', w1: '🤝', w2: '🥂', all: '🍻', sing: '🎤' };
  const legacyPrizes: Record<string, string[]> = { shirt: ['👕', '⏭️'], mouse: ['🖱️'], kb: ['⌨️'], head: ['🎧'] };
  const items = d.items.map((item: State['items'][number]) => item.icon === legacyItems[item.id]
    ? { ...item, icon: defaults.items.find(x => x.id === item.id)?.icon ?? item.icon }
    : item);
  const prizes = d.prizes.map((prize: State['prizes'][number]) => legacyPrizes[prize.id]?.includes(prize.icon)
    ? { ...prize, icon: defaults.prizes.find(x => x.id === prize.id)?.icon ?? prize.icon }
    : prize);
  return { ...defaults, ...d, items, prizes, settings: { ...defaults.settings, ...d.settings }, audio: { ...defaults.audio, ...d.audio } };
}
export function load(): State {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); return raw ? parse(raw) : defaults; }
  catch { if (raw) { try { localStorage.setItem(KEY + '-broken', raw); } catch { /* đầy bộ nhớ */ } } return defaults; }
}
export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
