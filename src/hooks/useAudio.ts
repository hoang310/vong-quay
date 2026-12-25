import { useEffect, useMemo, useRef, useState } from 'react';
import { Howl, Howler } from 'howler';
import type { Audio } from '../types';
export const SOUNDS = ['background','spin','suspense','tick','result','win','jackpot','applause','lose'] as const;
export type Sound = typeof SOUNDS[number];
export function useAudio(cfg: Audio) {
  const [missing, setMissing] = useState<string[]>([]);
  const musicRequested = useRef(false);
  const musicVol = cfg.music ? cfg.musicVol : 0;
  const musicVolume = useRef(musicVol);
  musicVolume.current = musicVol;
  const bank = useMemo(() => {
    const sounds = Object.fromEntries(SOUNDS.map(n => [n, new Howl({
      src: [`./audio/${n}.mp3`], loop: ['background','spin','suspense'].includes(n),
      onloaderror: () => setMissing(m => m.includes(n) ? m : [...m, n]),
    })])) as Record<Sound, Howl>;
    const background = sounds.background;
    background.once('load', () => {
      if (musicRequested.current && !background.playing()) {
        background.volume(0);
        background.play();
        background.fade(0, musicVolume.current, 1200);
      }
    });
    return sounds;
  }, []);
  useEffect(() => { bank.background.volume(musicVol); SOUNDS.slice(1).forEach(n => bank[n].volume(cfg.fx ? cfg.fxVol : 0)); }, [bank, musicVol, cfg.fx, cfg.fxVol]);
  useEffect(() => () => { Howler.stop(); }, []);
  const api = useMemo(() => ({
    play: (n: Sound) => { if (bank[n].state() === 'loaded') { bank[n].stop(); bank[n].play(); } },
    stop: (...n: Sound[]) => n.forEach(x => bank[x].stop()),
    stopAll: () => { Howler.stop(); },
  }), [bank]);
  const duck = (ratio: number) => { const b = bank.background; b.fade(b.volume(), musicVol * ratio, 600); };
  const startMusic = () => {
    musicRequested.current = true;
    const b = bank.background;
    if (b.state() === 'loaded' && !b.playing()) { b.volume(0); b.play(); b.fade(0, musicVolume.current, 1200); }
  };
  return { ...api, duck, startMusic, missing };
}
