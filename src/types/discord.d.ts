import type { Collection } from 'discord.js';
import type { BotConfig } from './config';
import type { MessageCommand, SlashCommand } from './commands';

export interface SnipeEntry {
  content: string;
  author: string;
  authorId: string;
  avatar: string;
  timestamp: number;
  attachments: string[];
  channelId: string;
  guildId: string;
  messageId: string;
}

declare module 'discord.js' {
  interface Client {
    slashCommands: Collection<string, SlashCommand>;
    messageCommands: Collection<string, MessageCommand>;
    snipes: Map<string, SnipeEntry[]>;
    config: BotConfig;
    muteManager: any;
    webhookHandler?: any;
    protectionHandler?: any;
    giveawayManager?: any;
    hungerGamesManager?: any;
    freeGamesHandler?: any;
    chatAI?: any;
    levelHandler?: any;
    statsHandler?: any;
    ozelOdaHandler?: any;
    settingsCache?: any;
  }
}

export {};
