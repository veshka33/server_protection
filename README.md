# NetWar Online

## Запуск на Vercel
1. Загрузите в репозиторий GitHub всё содержимое папки (index.html, package.json, api/game.js).
2. Vercel: Add New → Project → выберите репозиторий, Framework Preset: Other → Deploy.
3. В проекте откройте Storage, добавьте Upstash Redis и подключите к проекту.
4. Проверьте в Settings → Environment Variables, что есть KV_REST_API_URL и KV_REST_API_TOKEN
   (или UPSTASH_REDIS_REST_URL и UPSTASH_REDIS_REST_TOKEN).
5. Сделайте Redeploy и отправьте ссылку друзьям.
