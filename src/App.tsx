import { useCallback, useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Maximize, Music, Settings, VolumeX, X } from 'lucide-react';
import Wheel from './components/Wheel';
import EntryIcon from './components/EntryIcon';
import Admin from './pages/Admin';
import { TURNS } from './data/defaults';
import { draw, left, turnLimit, used } from './utils/probability';
import { KEY, load } from './utils/storage';
import { createId } from './utils/id';
import { useAudio } from './hooks/useAudio';
import type { Audio, State } from './types';

export default function App() {
  const [s, setS] = useState<State>(load);
  const [spinning, setSpinning] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [started, setStarted] = useState(false);
  const [name, setName] = useState('');
  const [saveError, setSaveError] = useState(false);
  const busy = useRef(false);
  const rotate = useMotionValue(0);
  const pointer = useMotionValue(0);
  const audio = useAudio(s.audio);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [s]);

  const segments = [
    ...s.items,
    ...s.prizes.map(prize => ({
      ...prize,
      off: !spinning && left(s, prize.id) === 0,
    })),
  ];
  const player = s.players.find(p => p.id === s.current);
  const shown: State = spinning
    ? {
      ...s,
      history: s.history.slice(0, -1),
      players: s.players.map(currentPlayer => currentPlayer.id === s.current
        ? { ...currentPlayer, turnsUsed: Math.max(0, used(s, currentPlayer.id) - 1) }
        : currentPlayer),
    }
    : s;
  const playerTurnLimit = player ? turnLimit(shown, player.id) : 0;
  const turnsLeft = player ? Math.max(0, playerTurnLimit - used(shown, player.id)) : 0;
  const result = !spinning ? s.history.find(h => h.id === s.pending) : undefined;
  const canSpin = !!player && turnsLeft > 0 && !spinning && !admin;

  const spin = () => {
    if (!canSpin || !player || busy.current) return;
    busy.current = true;
    if (result) {
      audio.stop('win', 'jackpot', 'applause', 'result', 'lose');
    }

    const out = draw(s);
    const id = createId();
    const spinRecord = {
      ...out,
      id,
      playerId: player.id,
      playerName: player.name,
      turn: used(s, player.id) + 1,
      time: Date.now(),
    };

    setS(current => ({
      ...current,
      pending: id,
      history: [...current.history, spinRecord],
      players: current.players.map(currentPlayer => currentPlayer.id === player.id
        ? { ...currentPlayer, turnsUsed: used(current, player.id) + 1 }
        : currentPlayer),
    }));
    setSpinning(true);
    setStarted(true);
    audio.startMusic();
    audio.duck(0.25);
    audio.play('spin');

    const segmentAngle = 360 / segments.length;
    const segmentIndex = segments.findIndex(segment => segment.id === out.itemId);
    const from = rotate.get();
    const offset = 360 - (segmentIndex + 0.5) * segmentAngle
      + (Math.random() - 0.5) * segmentAngle * 0.7;
    const to = from + 360 * 6 + ((offset - from) % 360 + 360) % 360;
    let lastSegment = -1;
    let playedSuspense = false;

    animate(rotate, to, {
      duration: 14, ease: [0.3, 0.05, 0.1, 1],
      onUpdate: v => {
        const segment = Math.floor(v / segmentAngle);
        if (segment !== lastSegment) {
          lastSegment = segment;
          audio.play('tick');
          animate(pointer, [-18, 0], { duration: 0.15 });
        }

        if (!playedSuspense && (v - from) / (to - from) > 0.85) {
          playedSuspense = true;
          audio.stop('spin');
          audio.play('suspense');
        }
      },
      onComplete: () => {
        busy.current = false;
        setSpinning(false);
        audio.stop('spin', 'suspense');
        audio.duck(0.1);
        audio.play('result');

        if (out.prizeId) {
          audio.play('jackpot');
          audio.play('win');
          audio.play('applause');
          [0, 450, 900, 1350].forEach(delay => {
            setTimeout(() => {
              void confetti({
                particleCount: 90,
                spread: 120,
                startVelocity: 45,
                origin: { x: Math.random(), y: Math.random() * 0.6 },
                zIndex: 100,
              });
            }, delay);
          });
          return;
        }

        audio.play('lose');
      },
    });
  };

  const advancePlayer = (state: State): State => {
    if (!state.players.length) return state;
    const currentIndex = state.players.findIndex(p => p.id === state.current);
    const order = [
      ...state.players.slice(currentIndex + 1),
      ...state.players.slice(0, currentIndex + 1),
    ];
    const nextPlayer = order.find(p => used(state, p.id) < turnLimit(state, p.id)) ?? order[0];
    return { ...state, current: nextPlayer.id };
  };

  const next = () => {
    if (spinning || result || !s.players.length) return;
    setS(advancePlayer);
  };

  const confirmResult = () => {
    setS(x => advancePlayer({ ...x, pending: null }));
    audio.stop('win', 'jackpot', 'applause', 'result', 'lose');
    audio.duck(1);
  };

  const setAudio = (v: Partial<Audio>) => setS(x => ({ ...x, audio: { ...x.audio, ...v } }));
  const fullscreen = useCallback(() => {
    void (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen());
  }, []);
  const start = () => {
    setStarted(true);
    audio.startMusic();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement
        && target.closest('input,select,textarea,[contenteditable="true"]')
      ) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        spin();
      } else if (k === 'enter' && result) {
        e.preventDefault();
        spin();
      } else if (k === 'n' && !admin) {
        next();
      } else if (k === 'm') {
        setAudio({ music: !s.audio.music });
      } else if (k === 'f') {
        fullscreen();
      }
    };

    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const add = () => {
    const playerName = name.trim();
    if (!playerName) return;

    const id = createId();
    setS(current => ({
      ...current,
      players: [...current.players, { id, name: playerName, turnsUsed: 0, turnsLimit: TURNS }],
      current: current.current || id,
    }));
    setName('');
  };
  return (
    <main className="mx-auto max-w-[1900px] p-4">
      <header className="relative flex flex-wrap items-center gap-3 pb-7">
        <h1 className="mr-auto text-2xl font-black text-[#0878D1] xl:text-3xl">Vòng Quay May Mắn Tổng Kết Cuối Năm 2026</h1>
        <span className="text-xl text-[#123B65]">{s.players.length} người tham gia</span>
        {!started && <button className="btn gold" onClick={start}>BẮT ĐẦU</button>}
        <button className="btn" aria-label="Bật/tắt nhạc" onClick={() => setAudio({ music: !s.audio.music })}>{s.audio.music ? <Music /> : <VolumeX />}</button>
        <button className="btn" aria-label="Toàn màn hình" onClick={fullscreen}><Maximize /></button>
        <button className="btn flex gap-2" disabled={spinning || !!result} onClick={() => setAdmin(!admin)}>{admin ? 'Quay lại' : <Settings />}</button>
      </header>
      {saveError && <p role="alert" className="box text-yellow-300">Không lưu được dữ liệu vào trình duyệt. Hãy sao lưu trong Admin.</p>}
      <div className="relative mt-4">
        {admin ? <Admin s={s} set={setS} audio={{ play: audio.play, stopAll: audio.stopAll, missing: audio.missing }} /> : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)_minmax(0,320px)]">
            <aside className="box min-w-0 space-y-2">
              <div className="flex gap-2">
                <input className="min-w-0 flex-1" placeholder="Tên người chơi" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
                <button className="btn" onClick={add}>Thêm</button>
              </div>
              <div className="max-h-[55vh] space-y-1 overflow-auto">{s.players.map(p => <button key={p.id} disabled={spinning} className={`btn flex w-full justify-between ${p.id === s.current ? 'gold' : ''}`} onClick={() => setS({ ...s, current: p.id })}><span>{p.name}</span><span>{Math.max(0, turnLimit(shown, p.id) - used(shown, p.id))}/{turnLimit(shown, p.id)}</span></button>)}</div>
              <button className="btn w-full" disabled={spinning} onClick={next}>Người tiếp theo</button>
            </aside>
            <section className="min-w-0 text-center">
              <div className="pb-6">
                <Wheel segments={segments} rotate={rotate} pointer={pointer} />
              </div>
              <button className="btn gold relative z-10 mt-8 px-6 py-3 text-2xl font-bold sm:px-16 sm:text-4xl" disabled={!canSpin} onClick={spin} aria-live="polite">
                {spinning ? 'ĐANG QUAY...' : !player ? 'THÊM NGƯỜI CHƠI' : turnsLeft <= 0 ? 'HẾT LƯỢT' : 'THỬ VẬN MAY'}
              </button>
            </section>
            <aside className="min-w-0 space-y-3">
              <div className="box">
                <h2 className="text-xl font-black text-[#123B65] mb-1">Giải thưởng</h2>
                {s.prizes.map(p => { const w = shown.history.filter(h => h.prizeId === p.id).map(h => h.playerName); return <p key={p.id} className="flex items-center gap-3 py-1 text-[#123B65]"><EntryIcon icon={p.icon} className="h-16 w-16 flex items-center justify-center shrink-0 object-contain" /><span>{p.name}: còn {left(shown, p.id)}{w.length > 0 && <b className="text-[#F5C542]"> 🏆 {w.join(', ')}</b>}</span></p>; })}
              </div>
              <div className="box">
                <h2 className="text-xl font-black text-[#123B65] mb-2">{player ? `Lượt gần đây của ${player.name}` : 'Lịch sử'}</h2>
                {shown.history.filter(h => !player || h.playerId === player.id).slice(-5).reverse().map(h => <p className='text-[#123B65]' key={h.id}>Lượt {h.turn}: {h.label}</p>)}
              </div>
            </aside>
          </div>)}
      </div>
      {result && !admin && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" role="dialog" aria-modal="true">
          <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} className={`relative w-full max-w-4xl rounded-3xl border-3 border-[#F5C542] p-10 text-center ${result.prizeId ? 'gold' : 'bg-[#E84141]'}`}>
            <button type="button" className="btn absolute right-4 top-4 p-2" aria-label="Đóng kết quả" onClick={confirmResult}>
              <X aria-hidden="true" />
            </button>
            <p className="text-4xl font-semibold">{result.playerName}</p>
            {result.prizeId && <p className="mt-2 text-3xl font-black">CHÚC MỪNG, BẠN TRÚNG THƯỞNG!</p>}
            <div className="my-8 flex flex-col items-center gap-4">
              <EntryIcon icon={segments.find(x => x.id === result.itemId)?.icon ?? ''} className={`object-contain ${result.prizeId ? 'h-48 w-48 md:h-64 md:w-64' : 'h-16 w-16'}`} />
              <p className="text-4xl font-black md:text-6xl">{result.label}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button className="btn gold px-8 py-3 text-2xl text-white" onClick={confirmResult}>Chuyển lượt quay</button>
              {canSpin && (
                <button className="btn px-10 py-3 text-2xl" onClick={spin}>Quay tiếp</button>
              )}
            </div>
          </motion.div>
        </div>)}
    </main>
  );
}
