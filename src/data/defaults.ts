import type { State } from '../types';
export const TURNS = 30;
const item = (id: string, name: string, icon: string, weight = 10) => ({ id, name, icon, weight });
const prize = (id: string, name: string, icon: string) => ({ id, name, icon, qty: 1 });
export const defaults: State = {
  players: [], current: '', history: [], pending: null,
  items: [item('skip','Qua lượt','skip'), item('half','Uống nửa chén','wine'), item('one','Uống 1 chén','beer'), item('w1','Chúc 1 người','handshake'), item('w2','Chúc 2 người','users'), item('all','Uống cả mâm','beer',4), item('sing','Hát 1 bài','mic',8)],
  prizes: [prize('shirt','Áo phông','/images/aoPolo.png'), prize('mouse','Chuột máy tính','/images/chuot.png'), prize('kb','Bàn phím','/images/banPhim.png'), prize('head','Tai nghe','/images/taiNghe.png')],
  settings: { boostAt: 0.5, early: 0.15, late: 1.2, guarantee: true },
  audio: { music: true, fx: true, musicVol: 0.5, fxVol: 0.8 },
};
