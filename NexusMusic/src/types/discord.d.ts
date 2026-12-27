import type { Collection } from 'discord.js';

declare module 'discord.js' {
  interface Client {
    slashCommands: Collection<string, any>;
    messageCommands: Collection<string, any>;
    config: any;
    musicHandler?: any;
  }
}

export {};
