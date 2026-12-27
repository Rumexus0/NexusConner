export interface BotConfig {
  bot: {
    prefix: string;
    owners: string[];
    token?: string;
    [key: string]: unknown;
  };
  settings: {
    useSlashCommands: boolean;
    useMessageCommands: boolean;
    autoDeploySlash?: boolean;
    autoJoinVoice?: boolean;
    voiceChannelId?: string | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
