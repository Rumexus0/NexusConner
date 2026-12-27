import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Client,
  ClientEvents,
  Message,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';

export type AnySlashCommandBuilder =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder
  | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;

export interface SlashCommand {
  data: AnySlashCommandBuilder;
  category?: string;
  cooldown?: number;
  execute: (interaction: ChatInputCommandInteraction, client?: Client) => Promise<unknown> | unknown;
  autocomplete?: (interaction: AutocompleteInteraction, client?: Client) => Promise<unknown> | unknown;
}

export interface MessageCommand {
  name: string;
  description?: string;
  category?: string;
  aliases?: string[];
  usage?: string;
  cooldown?: number;
  permissions?: unknown[];
  execute: (message: Message, args: string[], client?: Client) => Promise<unknown> | unknown;
}

export interface BotEvent<K extends keyof ClientEvents = keyof ClientEvents> {
  name: K;
  once?: boolean;
  execute: (...args: [...ClientEvents[K], Client]) => Promise<unknown> | unknown;
}
