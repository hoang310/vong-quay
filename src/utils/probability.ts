import type { State } from '../types';
import { TURNS } from '../data/defaults';
export const used = (s: State, playerId: string) => {
  const player = s.players.find(p => p.id === playerId);
  return player?.turnsUsed ?? s.history.filter(h => h.playerId === playerId).length;
};
export const turnLimit = (s: State, playerId: string) =>
  s.players.find(p => p.id === playerId)?.turnsLimit ?? TURNS;
export const left = (s: State, prizeId: string) => Math.max(0, (s.prizes.find(p => p.id === prizeId)?.qty ?? 0) - s.history.filter(h => h.prizeId === prizeId).length);

/** Chọn kết quả cho lượt quay tiếp theo của người chơi hiện tại. */
export function draw(s: State, rnd: () => number = Math.random): { itemId: string; label: string; prizeId?: string; forced?: boolean } {
  const total = s.players.reduce((n, p) => n + (p.turnsLimit ?? TURNS), 0);
  const remaining = s.players.reduce((n, p) => n + Math.max(0, (p.turnsLimit ?? TURNS) - used(s, p.id)), 0);
  const prizesLeft = s.prizes.reduce((n, p) => n + left(s, p.id), 0);
  const eligible = s.prizes.filter(prize =>
    left(s, prize.id) > 0
    && !s.history.some(spin => spin.playerId === s.current && spin.prizeId),
  );
  const eligibleRemaining = s.players.reduce((sum, player) => {
    const alreadyWon = s.history.some(spin => spin.playerId === player.id && spin.prizeId);
    if (alreadyWon) return sum;
    return sum + Math.max(0, (player.turnsLimit ?? TURNS) - used(s, player.id));
  }, 0);
  const { boostAt, early, late, guarantee } = s.settings;
  const progress = total ? 1 - remaining / total : 0;
  const forced = guarantee && eligibleRemaining > 0 && eligibleRemaining <= prizesLeft;
  let chance = eligibleRemaining > 0 ? prizesLeft / eligibleRemaining : 0;
  if (progress < boostAt) {
    const awarded = s.history.filter(h => h.prizeId).length;
    chance = awarded >= 1 ? 0 : chance * early; // nửa đầu tối đa 1 quà
  } else chance *= late;
  if (eligible.length && (forced || rnd() < chance)) {
    const p = eligible[Math.floor(rnd() * eligible.length)];
    return { itemId: p.id, label: p.name, prizeId: p.id, forced };
  }
  const sum = s.items.reduce((n, i) => n + i.weight, 0);
  let r = rnd() * sum;
  const it = s.items.find(i => (r -= i.weight) < 0) ?? s.items[0];
  return { itemId: it.id, label: it.name };
}
