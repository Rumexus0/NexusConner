import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('kayit-ayarla')
        .setDescription('Kayıt sistemi ayarlarını düzenler.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub => sub
            .setName('kayitsiz-rol')
            .setDescription('Kayıtsız üyelere verilecek rolü ayarlar.')
            .addRoleOption(opt => opt.setName('rol').setDescription('Kayıtsız rolü').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('kayitli-rol')
            .setDescription('Kayıt edilen üyelere verilecek rolü ayarlar.')
            .addRoleOption(opt => opt.setName('rol').setDescription('Kayıtlı rolü').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('kayit-kanal')
            .setDescription('Kayıt komutunun kullanılacağı kanalı ayarlar.')
            .addChannelOption(opt => opt.setName('kanal').setDescription('Kayıt kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('log-kanal')
            .setDescription('Kayıt loglarının gönderileceği kanalı ayarlar.')
            .addChannelOption(opt => opt.setName('kanal').setDescription('Log kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('yetkili-rol')
            .setDescription('Kayıt yapabilecek yetkili rolünü ayarlar.')
            .addRoleOption(opt => opt.setName('rol').setDescription('Yetkili rolü').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('isim-tagi')
            .setDescription('Kayıt edilen üyelerin isim başına eklenecek tag. (örn: ✦)')
            .addStringOption(opt => opt.setName('tag').setDescription('İsim tagı (boş bırakmak için "yok" yazın)').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('durum')
            .setDescription('Mevcut kayıt sistemi ayarlarını gösterir.')
        )
        .addSubcommand(sub => sub
            .setName('sifirla')
            .setDescription('Tüm kayıt ayarlarını sıfırlar.')
        ),

    async execute(interaction: any) {
        const guildId = interaction.guild.id;
        const sub = interaction.options.getSubcommand();

        if (sub === 'durum') {
            const ayar = db.getKayitAyar(guildId);
            if (!ayar) return interaction.reply({ content: `${EMOJIS.ERROR} Kayıt sistemi henüz ayarlanmamış.`, flags: 64 });

            const embed = new EmbedBuilder()
                .setColor(0x2F3136)
                .setTitle('📋 Kayıt Sistemi Ayarları')
                .addFields(
                    { name: 'Kayıtsız Rol', value: ayar.kayitsiz_rol ? `<@&${ayar.kayitsiz_rol}>` : '`Ayarlanmamış`', inline: true },
                    { name: 'Kayıtlı Rol', value: ayar.kayitli_rol ? `<@&${ayar.kayitli_rol}>` : '`Ayarlanmamış`', inline: true },
                    { name: 'Kayıt Kanalı', value: ayar.kayit_kanal ? `<#${ayar.kayit_kanal}>` : '`Ayarlanmamış`', inline: true },
                    { name: 'Log Kanalı', value: ayar.log_kanal ? `<#${ayar.log_kanal}>` : '`Ayarlanmamış`', inline: true },
                    { name: 'Yetkili Rol', value: ayar.kayit_yetkili_rol ? `<@&${ayar.kayit_yetkili_rol}>` : '`Ayarlanmamış`', inline: true },
                    { name: 'İsim Tagı', value: ayar.isim_tagi ? `\`${ayar.isim_tagi}\`` : '`Yok`', inline: true },
                )
                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        if (sub === 'sifirla') {
            const fields = ['kayitsiz_rol', 'kayitli_rol', 'kayit_kanal', 'log_kanal', 'kayit_yetkili_rol', 'isim_tagi'];
            for (const f of fields) db.setKayitAyar(guildId, f, '');
            return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xE74C3C).setDescription(`${EMOJIS.TRASH} Tüm kayıt ayarları sıfırlandı.`)] });
        }

        const fieldMap: Record<string, string> = {
            'kayitsiz-rol': 'kayitsiz_rol',
            'kayitli-rol': 'kayitli_rol',
            'kayit-kanal': 'kayit_kanal',
            'log-kanal': 'log_kanal',
            'yetkili-rol': 'kayit_yetkili_rol',
            'isim-tagi': 'isim_tagi',
        };

        const dbField = fieldMap[sub];
        let value;
        let displayValue;

        if (sub === 'isim-tagi') {
            const tag = interaction.options.getString('tag');
            value = tag.toLowerCase() === 'yok' ? '' : tag;
            displayValue = value ? `\`${value}\`` : '`Kaldırıldı`';
        } else if (['kayit-kanal', 'log-kanal'].includes(sub)) {
            const ch = interaction.options.getChannel('kanal');
            value = ch.id;
            displayValue = `${ch}`;
        } else {
            const role = interaction.options.getRole('rol');
            value = role.id;
            displayValue = `${role}`;
        }

        db.setKayitAyar(guildId, dbField, value);

        const nameMap = {
            'kayitsiz-rol': 'Kayıtsız Rolü',
            'kayitli-rol': 'Kayıtlı Rolü',
            'kayit-kanal': 'Kayıt Kanalı',
            'log-kanal': 'Log Kanalı',
            'yetkili-rol': 'Yetkili Rolü',
            'isim-tagi': 'İsim Tagı',
        };

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setDescription(`${EMOJIS.SUCCESS} **${(nameMap as Record<string, string>)[sub]}** başarıyla ${displayValue} olarak ayarlandı.`)
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }
};
