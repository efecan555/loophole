# Ajan Kuralları (Anayasa)
- Koyu mor/lacivert arka plan ve parlayan yıldız (✨) gibi klişe "AI slop" arayüzler yasaktır; sade, yüksek kontrastlı, gerçek bir araç gibi görünen tasarım yap.
- Ana ekranda kullanıcının kayıt olmadan tek tıkla test edebileceği "Try Instant Demo" butonu zorunludur.
- Hiçbir gizli API anahtarı NEXT_PUBLIC_ önekiyle yazılamaz; tüm API çağrıları sadece sunucu tarafında (src/app/api/) yapılır.
- .env dosyası kesinlikle .gitignore içinde kalır.
- Tüm API giriş ve çıkışları Zod ile doğrulanır; hiçbir dosya 250 satırı geçmez.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
