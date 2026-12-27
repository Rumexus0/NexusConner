import { SlashCommandBuilder } from 'discord.js';

export = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('NexusMusic gecikme süresini gösterir'),
    async execute(interaction: any) {
        await interaction.deferReply();
        const ping = Date.now() - interaction.createdTimestamp;
        await interaction.editReply(`🏓 Pong! \n📡 NexusMusic Gecikmesi: ${ping}ms \n💓 API Gecikmesi: ${interaction.client.ws.ping}ms`);
    },
};
