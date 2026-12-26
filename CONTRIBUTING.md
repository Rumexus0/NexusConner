# Katkıda Bulunma Rehberi

NexusConner'a katkıda bulunmayı düşündüğünüz için teşekkürler!

## Nasıl Katkı Sağlanır?

1. Repoyu **fork** edin.
2. Yeni bir branch oluşturun:
   ```bash
   git checkout -b feat/yeni-ozellik
   ```
3. Değişikliklerinizi yapın ve sözdizimi/çalışma kontrollerini gerçekleştirin:
   ```bash
   node --check degistirilen-dosya.js
   ```
4. Anlamlı bir commit mesajı ile commit edin ([Conventional Commits](https://www.conventionalcommits.org/) önerilir):
   ```bash
   git commit -m "feat: kısa ve net açıklama"
   ```
5. Branch'inizi pushlayın ve bir **Pull Request** açın.

## Kurallar

- Gizli anahtar, token, `.env` veya `*.db` dosyalarını commit etmeyin.
- Yeni bot çıktılarında mevcut **Components V2** ve özel emoji yardımcılarını (`src/utils/emojis.js`, `NexusMusic/src/utils/emojis.js`) kullanın.
- Dashboard değişikliklerinde `cd dashboard && npm run build` komutunun hatasız tamamlandığından emin olun.
