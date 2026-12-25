import {
  BicepsFlexed,
  Handshake,
  MicVocal,
  Send,
  UsersRound,
  ThumbsUp,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  beer: BicepsFlexed,
  handshake: Handshake,
  mic: MicVocal,
  skip: Send,
  users: UsersRound,
  wine: ThumbsUp,
};

export function getLucideIcon(icon: string) {
  return ICONS[icon];
}

export function getImageSrc(path: string) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

export default function EntryIcon({ icon, className = '' }: { icon: string; className?: string }) {
  if (icon.startsWith('/images/')) {
    return <img src={getImageSrc(icon)} alt="" className={className} />;
  }
  const Icon = getLucideIcon(icon);
  if (Icon) return <Icon className={className} aria-hidden="true" />;
  return <span className={className}>{icon}</span>;
}
