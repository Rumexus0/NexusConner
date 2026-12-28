import rawData from './commandsData.json';

export interface CommandSubcommand {
  name: string;
  description: string;
}

export interface CommandItem {
  id: string;
  name: string;
  description: string;
  aliases: string[];
  usage: string;
  cooldown: number | null;
  permissions: string[];
  subcommands: CommandSubcommand[];
  type: 'prefix' | 'slash';
  source: 'NexusConner' | 'NexusMusic';
  folder: string;
  categoryKey: string;
}

export interface CommandCategory {
  key: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  count: number;
}

export interface CommandsDataset {
  prefix: string;
  updatedAt: string;
  total: number;
  prefixCount: number;
  slashCount: number;
  musicCount: number;
  categories: CommandCategory[];
  commands: CommandItem[];
}

export function getCommandsData(): CommandsDataset {
  return rawData as CommandsDataset;
}

export const CATEGORY_STYLES: Record<
  string,
  {
    borderHover: string;
    cardBorder: string;
    iconBg: string;
    iconText: string;
    pillActive: string;
    badge: string;
  }
> = {
  emerald: {
    borderHover: 'hover:border-emerald-400/50',
    cardBorder: 'border-emerald-500/25',
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-300',
    pillActive: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20',
  },
  rose: {
    borderHover: 'hover:border-rose-400/50',
    cardBorder: 'border-rose-500/25',
    iconBg: 'bg-rose-500/15',
    iconText: 'text-rose-300',
    pillActive: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
    badge: 'bg-rose-500/10 text-rose-300 border-rose-400/20',
  },
  slate: {
    borderHover: 'hover:border-slate-300/40',
    cardBorder: 'border-slate-400/20',
    iconBg: 'bg-slate-400/15',
    iconText: 'text-slate-200',
    pillActive: 'bg-slate-400/20 border-slate-300/50 text-white',
    badge: 'bg-slate-400/10 text-slate-200 border-slate-300/20',
  },
  cyan: {
    borderHover: 'hover:border-cyan-400/50',
    cardBorder: 'border-cyan-500/25',
    iconBg: 'bg-cyan-500/15',
    iconText: 'text-cyan-300',
    pillActive: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200',
    badge: 'bg-cyan-500/10 text-cyan-300 border-cyan-400/20',
  },
  teal: {
    borderHover: 'hover:border-teal-400/50',
    cardBorder: 'border-teal-500/25',
    iconBg: 'bg-teal-500/15',
    iconText: 'text-teal-300',
    pillActive: 'bg-teal-500/20 border-teal-400/50 text-teal-200',
    badge: 'bg-teal-500/10 text-teal-300 border-teal-400/20',
  },
  indigo: {
    borderHover: 'hover:border-indigo-400/50',
    cardBorder: 'border-indigo-500/25',
    iconBg: 'bg-indigo-500/15',
    iconText: 'text-indigo-300',
    pillActive: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200',
    badge: 'bg-indigo-500/10 text-indigo-300 border-indigo-400/20',
  },
  amber: {
    borderHover: 'hover:border-amber-400/50',
    cardBorder: 'border-amber-500/25',
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-300',
    pillActive: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-400/20',
  },
  orange: {
    borderHover: 'hover:border-orange-400/50',
    cardBorder: 'border-orange-500/25',
    iconBg: 'bg-orange-500/15',
    iconText: 'text-orange-300',
    pillActive: 'bg-orange-500/20 border-orange-400/50 text-orange-200',
    badge: 'bg-orange-500/10 text-orange-300 border-orange-400/20',
  },
  yellow: {
    borderHover: 'hover:border-yellow-400/50',
    cardBorder: 'border-yellow-500/25',
    iconBg: 'bg-yellow-500/15',
    iconText: 'text-yellow-300',
    pillActive: 'bg-yellow-500/20 border-yellow-400/50 text-yellow-200',
    badge: 'bg-yellow-500/10 text-yellow-300 border-yellow-400/20',
  },
  violet: {
    borderHover: 'hover:border-violet-400/50',
    cardBorder: 'border-violet-500/25',
    iconBg: 'bg-violet-500/15',
    iconText: 'text-violet-300',
    pillActive: 'bg-violet-500/20 border-violet-400/50 text-violet-200',
    badge: 'bg-violet-500/10 text-violet-300 border-violet-400/20',
  },
  sky: {
    borderHover: 'hover:border-sky-400/50',
    cardBorder: 'border-sky-500/25',
    iconBg: 'bg-sky-500/15',
    iconText: 'text-sky-300',
    pillActive: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
    badge: 'bg-sky-500/10 text-sky-300 border-sky-400/20',
  },
  green: {
    borderHover: 'hover:border-green-400/50',
    cardBorder: 'border-green-500/25',
    iconBg: 'bg-green-500/15',
    iconText: 'text-green-300',
    pillActive: 'bg-green-500/20 border-green-400/50 text-green-200',
    badge: 'bg-green-500/10 text-green-300 border-green-400/20',
  },
  blue: {
    borderHover: 'hover:border-blue-400/50',
    cardBorder: 'border-blue-500/25',
    iconBg: 'bg-blue-500/15',
    iconText: 'text-blue-300',
    pillActive: 'bg-blue-500/20 border-blue-400/50 text-blue-200',
    badge: 'bg-blue-500/10 text-blue-300 border-blue-400/20',
  },
  red: {
    borderHover: 'hover:border-red-400/50',
    cardBorder: 'border-red-500/25',
    iconBg: 'bg-red-500/15',
    iconText: 'text-red-300',
    pillActive: 'bg-red-500/20 border-red-400/50 text-red-200',
    badge: 'bg-red-500/10 text-red-300 border-red-400/20',
  },
};

export const PERMISSION_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Yönetici',
  Administrator: 'Yönetici',
  BAN_MEMBERS: 'Üyeleri Yasakla',
  BanMembers: 'Üyeleri Yasakla',
  KICK_MEMBERS: 'Üyeleri At',
  KickMembers: 'Üyeleri At',
  MANAGE_MESSAGES: 'Mesajları Yönet',
  ManageMessages: 'Mesajları Yönet',
  MANAGE_CHANNELS: 'Kanalları Yönet',
  ManageChannels: 'Kanalları Yönet',
  MANAGE_ROLES: 'Rolleri Yönet',
  ManageRoles: 'Rolleri Yönet',
  MANAGE_GUILD: 'Sunucuyu Yönet',
  ManageGuild: 'Sunucuyu Yönet',
  MANAGE_EMOJIS_AND_STICKERS: 'Emoji Yönet',
  MANAGE_NICKNAMES: 'Takma Adları Yönet',
  MODERATE_MEMBERS: 'Üyelere Zaman Aşımı',
  ModerateMembers: 'Üyelere Zaman Aşımı',
  MOVE_MEMBERS: 'Üyeleri Taşı',
  MoveMembers: 'Üyeleri Taşı',
  OWNER: 'Bot Sahibi',
};
