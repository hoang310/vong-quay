import { motion, type MotionValue } from 'framer-motion';
import { getImageSrc, getLucideIcon } from './EntryIcon';
const COLORS = [
  '#0878D1', // Xanh dương
  '#E84141', // Vàng kim
  '#123B65', // Xanh navy
  '#FFFFFF', // Trắng
  '#29C5E8', // Xanh cyan
  '#FFE58A', // Vàng sáng
];
const pt = (deg: number, r: number) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];
export interface Segment { id: string; name: string; icon: string; off?: boolean }
export default function Wheel({ segments, rotate, pointer }: { segments: Segment[]; rotate: MotionValue<number>; pointer: MotionValue<number> }) {
  const a = 360 / segments.length;
  return (
    <div className="relative mx-auto aspect-square w-full min-w-0 max-w-[min(100%,65vh)]">
      <motion.svg viewBox="-210 -210 420 420" className="h-full w-full" style={{ rotate }}>
        {segments.map((s, i) => {
          const [x1, y1] = pt(i * a, 200), [x2, y2] = pt((i + 1) * a, 200);
          const c = i === segments.length - 1 && i % COLORS.length === 0 ? 3 : i % COLORS.length;
          const ink = c === 1 || c === 3 ? '#F5C542' : '#fff';
          return (
            <g key={s.id} opacity={s.off ? 0.3 : 1}>
              <path d={`M0 0L${x1} ${y1}A200 200 0 0 1 ${x2} ${y2}Z`} fill={COLORS[c]} stroke="#FFE58A" strokeWidth="1.5" />
              <g transform={`rotate(${(i + .5) * a - 90})`} fill={ink}>
                {s.icon.startsWith('/images/') ? (
                  <image href={getImageSrc(s.icon)} x="148" y="-23" width="46" height="46" preserveAspectRatio="xMidYMid meet" />
                ) : (() => {
                  const Icon = getLucideIcon(s.icon);
                  return Icon
                    ? <Icon x="166" y="-11" width="24" height="24" color={ink} strokeWidth="2" />
                    : <text x="178" dy="7" textAnchor="middle" fontSize="20">{s.icon}</text>;
                })()}
                <text x="140" dy="4" textAnchor="end" fontSize="12" fontWeight="800" {...(s.name.length > 15 ? { textLength: 112, lengthAdjust: 'spacingAndGlyphs' } : {})}>{s.name}</text>
              </g>
            </g>
          );
        })}
        <circle r="203" fill="none" stroke="#F5C542" strokeWidth="9" />
        {Array.from({ length: 24 }, (_, i) => { const [x, y] = pt(i * 15, 203); return <circle key={i} cx={x} cy={y} r="3" fill="#fff" />; })}
        <circle r="34" fill="#EAF6FF" stroke="#29C5E8" strokeWidth="4" />
        <image href={getImageSrc('/images/logo.webp')} x="-28" y="-28" width="56" height="56" preserveAspectRatio="xMidYMid meet" />
      </motion.svg>
      <motion.div style={{ rotate: pointer, originY: 0.2 }} className="absolute -top-3 left-1/2 -ml-6 h-0 w-0 border-x-[24px] border-t-[52px] border-x-transparent border-t-[#E84141] drop-shadow-[0_2px_2px_black]" />
    </div>
  );
}
