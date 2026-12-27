/**
 * /begenilen — Alias komutu: /begenilenler komutuna yönlendirir.
 * 
 * Bu dosya, kullanıcıların hem /begenilen hem de /begenilenler ile
 * Beğenilen Şarkılar özelliğine erişmesini sağlar.
 */
import begenilenler = require('./begenilenler');

export = {
    data: (() => {
        // begenilenler komutunun verilerini klonla ve adını değiştir
        const base = begenilenler.data.toJSON();
        const { SlashCommandBuilder } = require('discord.js');
        const builder = new SlashCommandBuilder()
            .setIntegrationTypes([0, 1])
            .setContexts([0, 1, 2])
            .setName('begenilen')
            .setDescription('Spotify benzeri Beğenilen Şarkılar koleksiyonunuzu yönetin ve dinleyin.');

        // Tüm alt komutları aynı şekilde ekle
        builder.addSubcommand((sub: any) =>
            sub.setName('liste')
               .setDescription('Beğendiğiniz tüm şarkıları ve dinlenme sürenizi görüntüler.')
        );
        builder.addSubcommand((sub: any) =>
            sub.setName('cal')
               .setDescription('Beğenilen Şarkılarınızı ses kanalında oynatır.')
               .addBooleanOption((opt: any) => opt.setName('karisik').setDescription('Şarkıları karışık sırada mı çalsın?').setRequired(false))
        );
        builder.addSubcommand((sub: any) =>
            sub.setName('ekle')
               .setDescription('Beğenilen Şarkılar listenize yeni bir şarkı ekler.')
               .addStringOption((opt: any) => opt.setName('sarki').setDescription('Şarkı adı veya YouTube / Spotify linki').setRequired(true))
        );
        builder.addSubcommand((sub: any) =>
            sub.setName('cikar')
               .setDescription('Beğenilen Şarkılar listenizden bir şarkıyı çıkarır.')
               .addIntegerOption((opt: any) => opt.setName('sarki_no').setDescription('Çıkarılacak şarkı sıra numarası').setMinValue(1).setRequired(true))
        );
        builder.addSubcommand((sub: any) =>
            sub.setName('temizle')
               .setDescription('Beğenilen tüm şarkılarınızı listenizden temizler.')
        );

        return builder;
    })(),

    // Aynı execute fonksiyonunu kullan
    async execute(interaction: any) {
        return begenilenler.execute(interaction);
    }
};
