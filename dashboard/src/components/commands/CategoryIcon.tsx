'use client';

import {
  Shield,
  AlertTriangle,
  Settings,
  ScrollText,
  UserCheck,
  Tags,
  Coins,
  Gamepad2,
  Sparkles,
  TrendingUp,
  BarChart3,
  Music,
  Globe,
  Terminal,
  LayoutGrid,
} from 'lucide-react';

interface CategoryIconProps {
  categoryKey: string;
  className?: string;
}

export function CategoryIcon({ categoryKey, className = 'h-4 w-4' }: CategoryIconProps) {
  switch (categoryKey) {
    case 'moderasyon':
      return <Shield className={className} />;
    case 'ceza':
      return <AlertTriangle className={className} />;
    case 'sistemler':
      return <Settings className={className} />;
    case 'log':
      return <ScrollText className={className} />;
    case 'kayit':
      return <UserCheck className={className} />;
    case 'rol':
      return <Tags className={className} />;
    case 'ekonomi':
      return <Coins className={className} />;
    case 'oyun':
      return <Gamepad2 className={className} />;
    case 'eglence':
      return <Sparkles className={className} />;
    case 'level':
      return <TrendingUp className={className} />;
    case 'istatistik':
      return <BarChart3 className={className} />;
    case 'muzik':
      return <Music className={className} />;
    case 'genel':
      return <Globe className={className} />;
    case 'gelistirici':
      return <Terminal className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}
