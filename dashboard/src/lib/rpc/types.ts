export type RpcActivityType =
  | 'playing'
  | 'listening'
  | 'watching'
  | 'competing'
  | 'streaming'
  | 'custom';

export type RpcTimerMode = 'none' | 'elapsed' | 'custom_elapsed' | 'countdown';

export type RpcPresetCategory =
  | 'Gaming'
  | 'Music'
  | 'Anime'
  | 'Movies'
  | 'Programming'
  | 'Development'
  | 'Streaming'
  | 'Custom';

export interface RpcButton {
  label: string;
  url: string;
}

export interface RpcTimestamps {
  mode: RpcTimerMode;
  customHours: number;
  customMinutes: number;
  customSeconds: number;
  countdownMinutes: number;
  startAt?: number | null;
  endAt?: number | null;
}

export interface RpcParty {
  enabled: boolean;
  size: number;
  max: number;
}

export interface RpcProfileInput {
  name: string;
  activityType: RpcActivityType;
  applicationId: string;
  details: string;
  state: string;
  largeImage: string;
  largeImageText: string;
  smallImage: string;
  smallImageText: string;
  buttons: RpcButton[];
  timestamps: RpcTimestamps;
  party: RpcParty;
}

export interface RpcProfile extends RpcProfileInput {
  id: number;
  userId: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RpcPresetConfig {
  activityType: RpcActivityType;
  applicationId: string;
  details: string;
  state: string;
  largeImage: string;
  largeImageText: string;
  smallImage: string;
  smallImageText: string;
  buttons: RpcButton[];
  timestamps: RpcTimestamps;
  party: RpcParty;
}

export interface RpcSystemPreset {
  id: string;
  name: string;
  category: RpcPresetCategory;
  description: string;
  config: RpcPresetConfig;
  isSystem: true;
}

export interface RpcUserPreset {
  id: number;
  userId: string;
  name: string;
  category: RpcPresetCategory;
  config: RpcPresetConfig;
  createdAt: number;
  updatedAt: number;
  isSystem: false;
}

export interface RpcStatusResponse {
  authenticated: boolean;
  activeProfileId: number | null;
  activeProfileName: string | null;
  directWebPublishingSupported: false;
  reason: string;
  supportedTransports: string[];
  officialDocsUrl: string;
  serverTime: number;
}

export interface RpcActivityTypeMeta {
  value: RpcActivityType;
  label: string;
  headerTr: string;
  discordSupportedViaIpc: boolean;
  note?: string;
}

export const RPC_ACTIVITY_TYPES: readonly RpcActivityTypeMeta[] = [
  {
    value: 'playing',
    label: 'Oynuyor',
    headerTr: 'Oynuyor',
    discordSupportedViaIpc: true,
  },
  {
    value: 'listening',
    label: 'Dinliyor',
    headerTr: 'Dinliyor',
    discordSupportedViaIpc: true,
  },
  {
    value: 'watching',
    label: 'İzliyor',
    headerTr: 'İzliyor',
    discordSupportedViaIpc: true,
  },
  {
    value: 'competing',
    label: 'Yarışıyor',
    headerTr: 'Yarışıyor',
    discordSupportedViaIpc: true,
  },
  {
    value: 'streaming',
    label: 'Yayında',
    headerTr: 'Yayında',
    discordSupportedViaIpc: true,
    note: 'Discord yalnızca geçerli Twitch/YouTube yayın URL’si ile gösterir.',
  },
  {
    value: 'custom',
    label: 'Özel Etkinlik',
    headerTr: 'Özel Durum',
    discordSupportedViaIpc: false,
    note: 'Discord, harici RPC uygulamalarının Custom Status (type 4) yayınlamasına izin vermez; yalnızca önizleme amaçlıdır.',
  },
];

export const RPC_PRESET_CATEGORIES: readonly RpcPresetCategory[] = [
  'Gaming',
  'Music',
  'Anime',
  'Movies',
  'Programming',
  'Development',
  'Streaming',
  'Custom',
];

export const DEFAULT_RPC_TIMESTAMPS: RpcTimestamps = {
  mode: 'elapsed',
  customHours: 0,
  customMinutes: 0,
  customSeconds: 0,
  countdownMinutes: 30,
  startAt: null,
  endAt: null,
};

export const DEFAULT_RPC_PARTY: RpcParty = {
  enabled: false,
  size: 1,
  max: 5,
};

export const DEFAULT_RPC_PROFILE_INPUT: RpcProfileInput = {
  name: 'Nexus Studio',
  activityType: 'playing',
  applicationId: '',
  details: 'Web panelinden düzenleniyor',
  state: 'Hazır',
  largeImage: '',
  largeImageText: '',
  smallImage: '',
  smallImageText: '',
  buttons: [],
  timestamps: { ...DEFAULT_RPC_TIMESTAMPS },
  party: { ...DEFAULT_RPC_PARTY },
};

export function getActivityHeaderLabel(type: RpcActivityType): string {
  return RPC_ACTIVITY_TYPES.find((item) => item.value === type)?.headerTr ?? 'Oynuyor';
}
