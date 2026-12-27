import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('komut-ayarla')
        .setDescription('Komutları sunucunuza özel olarak yapılandırın')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub =>
            sub.setName('aktif')
                .setDescription('Bir komutu aktif veya pasif yap')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addBooleanOption(opt => opt.setName('durum').setDescription('true: aktif, false: pasif').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('izinli-rol')
                .setDescription('Komutu kullanabilecek rol ekle (whitelist)')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addRoleOption(opt => opt.setName('rol').setDescription('İzin verilecek rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('yasakli-rol')
                .setDescription('Komutu kullanamayacak rol ekle (blacklist)')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addRoleOption(opt => opt.setName('rol').setDescription('Yasaklanacak rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('izinli-kanal')
                .setDescription('Komutun çalışabileceği kanal ekle (whitelist)')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addChannelOption(opt => opt.setName('kanal').setDescription('İzin verilecek kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('yasakli-kanal')
                .setDescription('Komutun çalışamayacağı kanal ekle (blacklist)')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addChannelOption(opt => opt.setName('kanal').setDescription('Yasaklanacak kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('izinli-rol-cikar')
                .setDescription('İzinli roller listesinden rol çıkar')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addRoleOption(opt => opt.setName('rol').setDescription('Çıkarılacak rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('yasakli-rol-cikar')
                .setDescription('Yasaklı roller listesinden rol çıkar')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addRoleOption(opt => opt.setName('rol').setDescription('Çıkarılacak rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('izinli-kanal-cikar')
                .setDescription('İzinli kanallar listesinden kanal çıkar')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addChannelOption(opt => opt.setName('kanal').setDescription('Çıkarılacak kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('yasakli-kanal-cikar')
                .setDescription('Yasaklı kanallar listesinden kanal çıkar')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addChannelOption(opt => opt.setName('kanal').setDescription('Çıkarılacak kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('cooldown')
                .setDescription('Komuta özel bekleme süresi ayarla')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
                .addIntegerOption(opt => opt.setName('sure').setDescription('Bekleme süresi (saniye, 0 = kaldır)').setRequired(true).setMinValue(0).setMaxValue(3600))
        )
        .addSubcommand(sub =>
            sub.setName('reset')
                .setDescription('Bir komutun tüm ayarlarını sıfırla')
                .addStringOption(opt => opt.setName('komut').setDescription('Komut adı').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Tüm komut ayarlarını listele')
        )
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('İnteraktif komut ayar panelini aç')
        ),

    async execute(interaction: any) {
        const sub = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        switch (sub) {
            case 'aktif': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const enabled = interaction.options.getBoolean('durum');
                db.upsertCommandSetting(guildId, commandName, { enabled, updated_by: interaction.user.id });
                const embed = new EmbedBuilder()
                    .setColor(enabled ? 0x2ECC71 : 0xE74C3C)
                    .setTitle(`${enabled ? '✅' : '❌'} Komut ${enabled ? 'Aktif' : 'Pasif'}`)
                    .setDescription(`\`${commandName}\` komutu ${enabled ? '**aktif edildi**' : '**devre dışı bırakıldı**'}.`)
                    .setTimestamp();
                return interaction.reply({ embeds: [embed], flags: 64 });
            }

            case 'izinli-rol': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const role = interaction.options.getRole('rol');
                const existing = db.getCommandSetting(guildId, commandName);
                const allowedRoles = existing?.allowed_roles || [];
                if (allowedRoles.includes(role.id)) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${role} zaten izinli roller listesinde.`, flags: 64 });
                }
                allowedRoles.push(role.id);
                db.upsertCommandSetting(guildId, commandName, { allowed_roles: allowedRoles, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${role} rolü \`${commandName}\` komutunun izinli roller listesine eklendi.`, flags: 64 });
            }

            case 'yasakli-rol': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const role = interaction.options.getRole('rol');
                const existing = db.getCommandSetting(guildId, commandName);
                const deniedRoles = existing?.denied_roles || [];
                if (deniedRoles.includes(role.id)) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${role} zaten yasaklı roller listesinde.`, flags: 64 });
                }
                deniedRoles.push(role.id);
                db.upsertCommandSetting(guildId, commandName, { denied_roles: deniedRoles, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${role} rolü \`${commandName}\` komutunun yasaklı roller listesine eklendi.`, flags: 64 });
            }

            case 'izinli-kanal': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const channel = interaction.options.getChannel('kanal');
                const existing = db.getCommandSetting(guildId, commandName);
                const allowedChannels = existing?.allowed_channels || [];
                if (allowedChannels.includes(channel.id)) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${channel} zaten izinli kanallar listesinde.`, flags: 64 });
                }
                allowedChannels.push(channel.id);
                db.upsertCommandSetting(guildId, commandName, { allowed_channels: allowedChannels, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${channel} kanalı \`${commandName}\` komutunun izinli kanallar listesine eklendi.`, flags: 64 });
            }

            case 'yasakli-kanal': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const channel = interaction.options.getChannel('kanal');
                const existing = db.getCommandSetting(guildId, commandName);
                const deniedChannels = existing?.denied_channels || [];
                if (deniedChannels.includes(channel.id)) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${channel} zaten yasaklı kanallar listesinde.`, flags: 64 });
                }
                deniedChannels.push(channel.id);
                db.upsertCommandSetting(guildId, commandName, { denied_channels: deniedChannels, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${channel} kanalı \`${commandName}\` komutunun yasaklı kanallar listesine eklendi.`, flags: 64 });
            }

            case 'izinli-rol-cikar': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const role = interaction.options.getRole('rol');
                const existing = db.getCommandSetting(guildId, commandName);
                const allowedRoles = existing?.allowed_roles || [];
                const idx = allowedRoles.indexOf(role.id);
                if (idx === -1) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${role} izinli roller listesinde bulunamadı.`, flags: 64 });
                }
                allowedRoles.splice(idx, 1);
                db.upsertCommandSetting(guildId, commandName, { allowed_roles: allowedRoles, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${role} rolü \`${commandName}\` komutunun izinli roller listesinden çıkarıldı.`, flags: 64 });
            }

            case 'yasakli-rol-cikar': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const role = interaction.options.getRole('rol');
                const existing = db.getCommandSetting(guildId, commandName);
                const deniedRoles = existing?.denied_roles || [];
                const idx = deniedRoles.indexOf(role.id);
                if (idx === -1) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${role} yasaklı roller listesinde bulunamadı.`, flags: 64 });
                }
                deniedRoles.splice(idx, 1);
                db.upsertCommandSetting(guildId, commandName, { denied_roles: deniedRoles, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${role} rolü \`${commandName}\` komutunun yasaklı roller listesinden çıkarıldı.`, flags: 64 });
            }

            case 'izinli-kanal-cikar': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const channel = interaction.options.getChannel('kanal');
                const existing = db.getCommandSetting(guildId, commandName);
                const allowedChannels = existing?.allowed_channels || [];
                const idx = allowedChannels.indexOf(channel.id);
                if (idx === -1) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${channel} izinli kanallar listesinde bulunamadı.`, flags: 64 });
                }
                allowedChannels.splice(idx, 1);
                db.upsertCommandSetting(guildId, commandName, { allowed_channels: allowedChannels, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${channel} kanalı \`${commandName}\` komutunun izinli kanallar listesinden çıkarıldı.`, flags: 64 });
            }

            case 'yasakli-kanal-cikar': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const channel = interaction.options.getChannel('kanal');
                const existing = db.getCommandSetting(guildId, commandName);
                const deniedChannels = existing?.denied_channels || [];
                const idx = deniedChannels.indexOf(channel.id);
                if (idx === -1) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} ${channel} yasaklı kanallar listesinde bulunamadı.`, flags: 64 });
                }
                deniedChannels.splice(idx, 1);
                db.upsertCommandSetting(guildId, commandName, { denied_channels: deniedChannels, updated_by: interaction.user.id });
                return interaction.reply({ content: `${EMOJIS.SUCCESS} ${channel} kanalı \`${commandName}\` komutunun yasaklı kanallar listesinden çıkarıldı.`, flags: 64 });
            }

            case 'cooldown': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                const sure = interaction.options.getInteger('sure');
                const cooldownMs = sure > 0 ? sure * 1000 : null;
                db.upsertCommandSetting(guildId, commandName, { cooldown_ms: cooldownMs, updated_by: interaction.user.id });
                if (cooldownMs) {
                    return interaction.reply({ content: `${EMOJIS.SUCCESS} \`${commandName}\` komutu için bekleme süresi **${sure} saniye** olarak ayarlandı.`, flags: 64 });
                }
                return interaction.reply({ content: `${EMOJIS.SUCCESS} \`${commandName}\` komutu için bekleme süresi kaldırıldı.`, flags: 64 });
            }

            case 'reset': {
                const commandName = interaction.options.getString('komut').toLowerCase();
                db.resetCommandSetting(guildId, commandName);
                return interaction.reply({ content: `${EMOJIS.SUCCESS} \`${commandName}\` komutunun tüm ayarları sıfırlandı.`, flags: 64 });
            }

            case 'liste': {
                const settings = db.getAllCommandSettings(guildId);
                if (settings.length === 0) {
                    return interaction.reply({ content: `${EMOJIS.LIST} Bu sunucuda özelleştirilmiş komut ayarı bulunmuyor.`, flags: 64 });
                }

                const perPage = 8;
                const pages = Math.ceil(settings.length / perPage);
                const page = 0;

                const embed = buildSettingsListEmbed(settings, page, perPage, interaction.guild.name);
                const components = [];

                if (pages > 1) {
                    components.push(new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`cmdset_list_prev_0_${interaction.user.id}`).setLabel('◀ Önceki').setStyle(ButtonStyle.Secondary).setDisabled(true),
                        new ButtonBuilder().setCustomId(`cmdset_list_next_0_${interaction.user.id}`).setLabel('Sonraki ▶').setStyle(ButtonStyle.Secondary).setDisabled(pages <= 1)
                    ));
                }

                return interaction.reply({ embeds: [embed], components, flags: 64 });
            }

            case 'panel': {
                // Slash ve prefix komutlarını topla
                const slashCmds = Array.from(interaction.client.slashCommands.keys());
                const msgCmds = [...new Set((Array.from(interaction.client.messageCommands.values()) as any[]).map((c: any) => c.name))];
                const allCmds = [...new Set([...slashCmds, ...msgCmds])].sort().slice(0, 25);

                if (allCmds.length === 0) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} Yüklenmiş komut bulunamadı.`, flags: 64 });
                }

                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId(`cmdset_panel_select_${interaction.user.id}`)
                    .setPlaceholder('Yapılandırmak istediğiniz komutu seçin...')
                    .addOptions(allCmds.map(cmd => ({
                        label: cmd,
                        value: cmd,
                        description: `${cmd} komutunu yapılandır`
                    })));

                const embed = new EmbedBuilder()
                    .setColor(0x3498DB)
                    .setTitle('⚙️ Komut Ayar Paneli')
                    .setDescription('Aşağıdaki menüden yapılandırmak istediğiniz komutu seçin.\nSeçim yaptıktan sonra ayar seçenekleri gösterilecektir.')
                    .setTimestamp();

                const row = new ActionRowBuilder().addComponents(selectMenu);
                return interaction.reply({ embeds: [embed], components: [row], flags: 64 });
            }
        }
    }
};

function buildSettingsListEmbed(settings: any, page: any, perPage: any, guildName: any) {
    const start = page * perPage;
    const pageSettings = settings.slice(start, start + perPage);
    const totalPages = Math.ceil(settings.length / perPage);

    const embed = new EmbedBuilder()
        .setColor(0x3498DB)
        .setTitle('📋 Komut Ayarları Listesi')
        .setFooter({ text: `${guildName} • Sayfa ${page + 1}/${totalPages} • Toplam ${settings.length} ayar` })
        .setTimestamp();

    const lines = pageSettings.map((s: any) => {
        const status = s.enabled ? '<:nc_success:1586389522743164950>' : '<:nc_error:1586389445400076321>';
        const parts = [`${status} **\`${s.command_name}\`**`];
        if (s.allowed_roles.length) parts.push(`${EMOJIS.USERS} İzinli: ${s.allowed_roles.length} rol`);
        if (s.denied_roles.length) parts.push(`${EMOJIS.BAN} Yasaklı: ${s.denied_roles.length} rol`);
        if (s.allowed_channels.length) parts.push(`${EMOJIS.EDIT} İzinli: ${s.allowed_channels.length} kanal`);
        if (s.denied_channels.length) parts.push(`${EMOJIS.MUTE} Yasaklı: ${s.denied_channels.length} kanal`);
        if (s.cooldown_ms) parts.push(`${EMOJIS.CLOCK} Cooldown: ${s.cooldown_ms / 1000}s`);
        return parts.join(' | ');
    });

    embed.setDescription(lines.join('\n') || 'Ayar bulunamadı.');
    return embed;
}
