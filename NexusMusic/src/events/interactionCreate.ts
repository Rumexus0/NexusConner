import { Events, MessageFlags } from 'discord.js';

export = {
    name: Events.InteractionCreate,
    async execute(interaction: any) {
        // 1. Slash Komutları (Chat Input Commands)
        if (interaction.isChatInputCommand()) {
            let sub = 'none';
            try { sub = interaction.options.getSubcommand(); } catch (e: any) {}
            console.log(`[Komut] ${interaction.user.username} (${interaction.user.id}) -> /${interaction.commandName} ${sub}`);

            const command = interaction.client.slashCommands.get(interaction.commandName);

            if (!command) {
                console.error(`❌ ${interaction.commandName} adlı komut bulunamadı.`);
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ 
                        content: '❌ Bu komut bulunamadı veya sistemde kayıtlı değil!', 
                        flags: MessageFlags.Ephemeral 
                    }).catch(() => {});
                }
                return;
            }

            try {
                await command.execute(interaction);
            } catch (error: any) {
                console.error(`❌ ${interaction.commandName} komutu çalıştırılırken hata:`, error);
                const errorMessage = '❌ Komut çalıştırılırken bir hata oluştu!';
                
                try {
                    if (interaction.deferred || interaction.replied) {
                        await interaction.editReply({ content: errorMessage });
                    } else {
                        await interaction.reply({ content: errorMessage, flags: MessageFlags.Ephemeral });
                    }
                } catch (replyErr: any) {
                    console.error('❌ Hata mesajı iletilirken ek hata:', replyErr.message);
                }
            }
            return;
        }

        // 2. Autocomplete (Otomatik Tamamlama)
        if (interaction.isAutocomplete()) {
            const command = interaction.client.slashCommands.get(interaction.commandName);
            if (command?.autocomplete) {
                try {
                    await command.autocomplete(interaction);
                } catch (err: any) {
                    console.error(`❌ Autocomplete hatası (${interaction.commandName}):`, err.message);
                }
            }
            return;
        }

        // 3. Buton veya Menü Etkileşimleri
        // Etkileşimler ilgili komut veya handler içerisindeki ComponentCollector'lar tarafından yönetilir.
        return;
    },
};

