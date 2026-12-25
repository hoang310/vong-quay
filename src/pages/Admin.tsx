import { useState } from 'react';
import { FileUp } from 'lucide-react';
import Papa from 'papaparse';
import type { State } from '../types';
import { TURNS, defaults } from '../data/defaults';
import { left, turnLimit, used } from '../utils/probability';
import { download, parse } from '../utils/storage';
import { createId } from '../utils/id';
import EntryIcon from '../components/EntryIcon';
import type { Sound } from '../hooks/useAudio';

const DRINK_COUNT_ITEM_IDS = new Set(['one', 'w1', 'w2', 'all']);

export default function Admin({ s, set, audio }: {
  s: State;
  set: (f: (s: State) => State) => void;
  audio: { play: (sound: Sound) => void; stopAll: () => void; missing: string[] };
}) {
  const [filter, setFilter] = useState({ player: '', item: '' });
  const rows = s.history.map((h, i) => ({ ...h, no: i + 1 })).filter(h => (!filter.player || h.playerId === filter.player) && (!filter.item || (filter.item === 'prize' ? !!h.prizeId : h.itemId === filter.item)));
  const drinkCounts = new Map<string, { id: string; name: string; count: number }>();
  s.history.forEach(spin => {
    if (!DRINK_COUNT_ITEM_IDS.has(spin.itemId)) return;
    const player = drinkCounts.get(spin.playerId) ?? {
      id: spin.playerId,
      name: spin.playerName,
      count: 0,
    };
    player.count += 1;
    drinkCounts.set(spin.playerId, player);
  });
  const drinkRanking = [...drinkCounts.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'),
  );
  const setting = (k: 'boostAt' | 'early' | 'late', v: number) => set(x => ({ ...x, settings: { ...x.settings, [k]: v } }));
  const addPlayers = (rows: string[][]) => {
    const names = rows
      .map(row => row[0]?.trim())
      .filter((name): name is string => !!name && !/^(tên|name|họ)/i.test(name));

    set(state => {
      const added = [...new Set(names)]
        .filter(name => !state.players.some(player => player.name === name))
        .map(name => ({
          id: createId(),
          name,
          turnsUsed: 0,
          turnsLimit: TURNS,
        }));

      return {
        ...state,
        players: [...state.players, ...added],
        current: state.current || added[0]?.id || '',
      };
    });
  };
  const importCsv = (file: File) => Papa.parse<string[]>(file, {
    skipEmptyLines: true,
    complete: result => addPlayers(result.data),
  });
  const importDefaultNames = async () => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}in-name.csv`);
      if (!response.ok) {
        throw new Error(`Tải danh sách thất bại (${response.status})`);
      }

      const csvText = await response.text();
      const result = Papa.parse<string[]>(csvText, { skipEmptyLines: true });
      addPlayers(result.data);
    } catch (error) {
      console.error('Không thể nhập public/in-name.csv', error);
      alert('Không tải được danh sách public/in-name.csv.');
    }
  };
  const csv = () => download('ket-qua.csv', '\ufeff' + Papa.unparse(rows.map(h => ({ STT: h.no, 'Người chơi': h.playerName, 'Lượt': h.turn, 'Kết quả': h.label, 'Thời gian': new Date(h.time).toLocaleString('vi-VN'), 'Trúng thưởng': h.prizeId ? 'Có' : 'Không', 'Bảo đảm trao giải': h.forced ? 'Có' : '' })), { escapeFormulae: true }), 'text/csv');
  const restore = async (f: File) => { try { const d = parse(await f.text()); if (confirm('Ghi đè toàn bộ dữ liệu hiện tại?')) set(() => d); } catch { alert('File sao lưu không hợp lệ.'); } };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="box space-y-3">
        <h2 className="text-xl font-bold text-[#123B65]">Người chơi ({s.players.length})</h2>
        <label className="btn inline-flex items-center gap-2 text-[#123B65]">
          <FileUp size={18} aria-hidden="true" />
          <span className="text-white">Nhập danh sách CSV</span>
          <input
            className="hidden"
            type="file"
            accept=".csv"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) importCsv(file);
              e.target.value = '';
            }}
          />
        </label>
        <button className="btn inline-flex items-center gap-2 ml-2" onClick={() => void importDefaultNames()}>
          <FileUp size={18} aria-hidden="true" />
          Nhập danh sách có sẵn
        </button>
        {s.players.map(player => {
          const editPlayer = (changes: Partial<typeof player>) => {
            set(state => ({
              ...state,
              players: state.players.map(current => current.id === player.id
                ? { ...current, ...changes }
                : current),
            }));
          };

          return (
            <div key={player.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_120px_120px_auto]">
              <input
                aria-label={`Tên người chơi ${player.name}`}
                value={player.name}
                onChange={e => editPlayer({ name: e.target.value })}
              />
              <label className="flex items-center gap-2 text-sm">
                <span className=" text-[#123B65]">Đã dùng</span>
                <input
                  className="w-14"
                  type="number"
                  min={0}
                  step={1}
                  value={used(s, player.id)}
                  aria-label={`Lượt đã dùng của ${player.name}`}
                  onChange={e => {
                    const value = e.target.valueAsNumber;
                    if (Number.isFinite(value)) editPlayer({ turnsUsed: Math.max(0, Math.floor(value)) });
                  }}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className=" text-[#123B65]">Giới hạn</span>
                <input
                  className="w-14"
                  type="number"
                  min={0}
                  step={1}
                  value={turnLimit(s, player.id)}
                  aria-label={`Giới hạn lượt của ${player.name}`}
                  onChange={e => {
                    const value = e.target.valueAsNumber;
                    if (Number.isFinite(value)) editPlayer({ turnsLimit: Math.max(0, Math.floor(value)) });
                  }}
                />
              </label>
              <button
                className="btn"
                onClick={() => confirm(`Xóa ${player.name}?`) && set(state => {
                  const players = state.players.filter(current => current.id !== player.id);
                  return {
                    ...state,
                    players,
                    current: state.current === player.id ? players[0]?.id ?? '' : state.current,
                  };
                })}
              >
                Xóa
              </button>
            </div>
          );
        })}
      </section>
      <section className="box space-y-2"><h2 className="text-xl font-bold text-[#123B65]">Phần thưởng</h2>
        <p className="text-sm text-[#123B65]">Mỗi người chơi chỉ có thể nhận tối đa một phần quà.</p>
        {s.prizes.map(p => {
          const edit = (v: Partial<typeof p>) => set(x => ({ ...x, prizes: x.prizes.map(q => q.id === p.id ? { ...q, ...v } : q) }));
          return <div key={p.id} className="flex items-center gap-2">
            <EntryIcon icon={p.icon} className="h-16 w-16 shrink-0 object-contain flex items-center justify-center" />
            <input className="w-40" aria-label={`Biểu tượng ${p.name}`} value={p.icon} onChange={e => edit({ icon: e.target.value })} />
            <input className="flex-1" value={p.name} onChange={e => edit({ name: e.target.value })} />
            <input className="w-16" type="number" min={0} value={p.qty} onChange={e => edit({ qty: Math.max(0, Math.floor(+e.target.value)) })} />
            <span className="text-[#123B65]">{left(s, p.id) ? `còn ${left(s, p.id)}` : 'đã trao'}</span>
            <button className="btn" onClick={() => confirm(`Xóa giải ${p.name}?`) && set(x => ({ ...x, prizes: x.prizes.filter(q => q.id !== p.id) }))}>Xóa</button>
          </div>;
        })}
        <button className="btn" onClick={() => set(x => ({ ...x, prizes: [...x.prizes, { id: createId(), name: 'Giải mới', icon: '🎁', qty: 1 }] }))}>Thêm giải</button>
      </section>
      <section className="box space-y-2"><h2 className="text-xl font-bold text-[#123B65]">Xác suất</h2>
        {([['boostAt', 'Mốc tăng tỷ lệ (0–1)'], ['early', 'Hệ số trước mốc'], ['late', 'Hệ số sau mốc']] as const).map(([k, l]) =>
          <label key={k} className="flex justify-between ">
            <span className="text-[#123B65]">{l}</span>
          <input className="w-24" type="number" step="0.05" min={0} value={s.settings[k]} onChange={e => setting(k, Math.max(0, +e.target.value))} /></label>)}
        <label className="flex gap-2 text-[#123B65]">
          <input type="checkbox" checked={s.settings.guarantee} onChange={e => set(x => ({ ...x, settings: { ...x.settings, guarantee: e.target.checked } }))} />Bảo đảm trao hết quà còn có thể trao: lượt đủ điều kiện sẽ chắc chắn trúng khi số lượt của người chưa trúng không nhiều hơn số quà còn lại</label>
        <h2 className="text-xl font-bold text-[#123B65]">Kết quả vòng quay</h2>
        {s.items.map(item => (
          <div key={item.id} className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[40px_minmax(0,1fr)_130px_auto] sm:gap-3">
            <div className="flex h-10 w-9 items-center justify-center text-[#123B65]">
              <EntryIcon icon={item.icon} className="h-8 w-8 shrink-0 flex items-center justify-center" />
            </div>
            <input
              className="w-full min-w-0"
              aria-label={`Tên phần tử ${item.name}`}
              value={item.name}
              onChange={e => set(state => ({
                ...state,
                items: state.items.map(current => current.id === item.id
                  ? { ...current, name: e.target.value }
                  : current),
              }))}
            />
            <label className="flex items-center justify-between gap-2 text-sm">
              <span className="text-[#123B65]">Trọng số</span>
              <input
                className="w-16"
                type="number"
                min={1}
                step={1}
                value={item.weight}
                onChange={e => {
                  const value = e.target.valueAsNumber;
                  if (Number.isFinite(value)) {
                    set(state => ({
                      ...state,
                      items: state.items.map(current => current.id === item.id
                        ? { ...current, weight: Math.max(1, Math.floor(value)) }
                        : current),
                    }));
                  }
                }}
              />
            </label>
            <button
              className="btn"
              disabled={s.items.length <= 1}
              aria-label={`Xóa phần tử ${item.name}`}
              onClick={() => set(state => ({
                ...state,
                items: state.items.filter(current => current.id !== item.id),
              }))}
            >
              Xóa
            </button>
          </div>
        ))}
        <button
          className="btn"
          onClick={() => set(state => ({
            ...state,
            items: [...state.items, {
              id: createId(),
              name: 'Ô mới',
              icon: '🎁',
              weight: 10,
            }],
          }))}
        >
          Thêm ô mới
        </button>
      </section>
      <section className="box space-y-2"><h2 className="text-xl font-bold text-[#123B65]">Âm thanh</h2>
        {([['music', 'musicVol', 'Nhạc nền'], ['fx', 'fxVol', 'Hiệu ứng']] as const).map(([on, vol, label]) =>
          <label key={on} className="flex text-[#123B65] items-center gap-2"><input type="checkbox" checked={s.audio[on]} onChange={e => set(x => ({ ...x, audio: { ...x.audio, [on]: e.target.checked } }))} />{label}<input className="min-w-0 flex-1" type="range" min={0} max={1} step={0.05} value={s.audio[vol]} onChange={e => set(x => ({ ...x, audio: { ...x.audio, [vol]: +e.target.value } }))} /></label>)}
        <div className="flex gap-2"><button className="btn" onClick={() => audio.play('result')}>Phát thử</button><button className="btn" onClick={audio.stopAll}>Dừng tất cả</button></div>
        {audio.missing.length > 0 && <p className="text-sm text-yellow-300">Chưa có file: {audio.missing.join(', ')}</p>}
        <h2 className="text-xl font-bold text-[#123B65] mt-5">Hệ thống</h2>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={csv}>Xuất CSV</button>
          <button className="btn" onClick={() => download('sao-luu.json', JSON.stringify(s), 'application/json')}>Sao lưu</button>
          <button className="btn btn-warning" onClick={() => confirm('Xóa lịch sử, giữ người chơi và cấu hình?') && set(x => ({ ...x, history: [], pending: null, players: x.players.map(p => ({ ...p, turnsUsed: 0 })) }))}>Reset lượt quay</button>
          <button className="btn btn-danger" onClick={() => confirm('Xóa TOÀN BỘ dữ liệu?') && set(() => defaults)}>Reset tất cả</button>
        </div>
        <label className="btn inline-flex items-center gap-2 text-[#123B65]">
          <FileUp size={18} aria-hidden="true" />
          <span className="text-white">Khôi phục dữ liệu</span>
          <input className="hidden" type="file" accept=".json" onChange={e => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = ''; }} />
        </label>
        <p className="text-[#123B65]">Tổng lượt: {s.history.length}. Quà đã trao: {s.history.filter(h => h.prizeId).length}.</p>
        <p className="text-[#123B65]">{[...s.items, ...s.prizes].map(i => `${i.name}: ${s.history.length ? Math.round(s.history.filter(h => h.itemId === i.id).length / s.history.length * 100) : 0}%`).join(', ')}</p>
      </section>
      <section className="box space-y-2 lg:col-span-2">
        <h2 className="text-xl font-bold text-[#123B65]">Thống kê lượt uống</h2>
        <p className="text-sm text-[#123B65]">Tính các kết quả: Uống 1 chén, Chúc 1 người, Chúc 2 người và Uống cả mâm.</p>
        {drinkRanking.length ? (
          <ol className="space-y-1 text-[#123B65]">
            {drinkRanking.map((entry, index) => (
              <li key={entry.id} className="flex justify-between gap-3">
                <span>{entry.count === drinkRanking[0].count ? '🏆 ' : ''}{index + 1}. {entry.name}</span>
                <strong>{entry.count} lần</strong>
              </li>
            ))}
          </ol>
        ) : <p className="text-[#123B65]">Chưa có kết quả thuộc nhóm này.</p>}
      </section>
      <section className="box overflow-x-auto lg:col-span-2"><h2 className="text-xl text-[#123B65]">Lịch sử</h2>
        <select value={filter.player} onChange={e => setFilter({ ...filter, player: e.target.value })}><option value="">Mọi người chơi</option>{s.players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{' '}
        <select value={filter.item} onChange={e => setFilter({ ...filter, item: e.target.value })}><option value="">Mọi kết quả</option><option value="prize">Chỉ trúng thưởng</option>{[...s.items, ...s.prizes].map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <table className="mt-2 w-full text-left"><thead className="text-[#123B65]"><tr><th>STT</th><th>Người chơi</th><th>Lượt</th><th>Kết quả</th><th>Thời gian</th><th>Trúng</th></tr></thead>
          <tbody className="text-[#123B65]">{rows.reverse().map(h => <tr key={h.id}><td>{h.no}</td><td>{h.playerName}</td><td>{h.turn}</td><td>{h.label}</td><td>{new Date(h.time).toLocaleTimeString('vi-VN')}</td><td>{h.prizeId ? (h.forced ? '🏆 (bảo đảm)' : '🏆') : ''}</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}
