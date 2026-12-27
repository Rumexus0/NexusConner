import { getBaseEmbed } from '../../../utils/embedHelper';

export = {
    name: 'site',
    description: 'Botun yönetim paneli websayfası linkini atar.',
    category: 'Bilgi',
    aliases: ['website', 'panel', 'dashboard'],
    usage: 'site',
    cooldown: 5,

    async execute(message: any, args: any) {
        const dashboardUrl = (process.env.DASHBOARD_URL || 'https://nexusconner.vercel.app').replace(/\/+$/, '');

        const embed = getBaseEmbed(message.guild.id)
            .setTitle('🌐 Nexus Bot Yönetim Paneli')
            .setDescription(`Botunuzu daha kolay yönetmek için web panelimizi kullanabilirsiniz!\n\n**[Panele Gitmek İçin Tıklayın](${dashboardUrl})**`)
            .setThumbnail(message.client.user.displayAvatarURL());

        await message.reply({ embeds: [embed] });
    }
};
