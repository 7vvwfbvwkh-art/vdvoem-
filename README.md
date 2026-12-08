# Вдвоём: Telegram-бот и Mini App на Cloudflare

Бот работает на вебхуке в Cloudflare Workers, приложение отдаётся статикой, режимы чатов хранятся в KV.

## Первая настройка (один раз)
1. Создайте репозиторий на GitHub и залейте туда эти файлы.
2. Создайте хранилище: `npx wrangler kv namespace create SETTINGS`. Вставьте полученный `id` в `wrangler.jsonc` вместо `REPLACE_WITH_KV_ID`, закоммитьте.
   (Или в панели Cloudflare: Storage & Databases, KV, Create, и скопируйте id оттуда.)
3. Cloudflare, Workers & Pages, Create, Import a repository, выберите репозиторий. Имя Worker должно совпадать с `name` в `wrangler.jsonc` (`vdvoem-bot`). Команды по умолчанию подходят (deploy: `npx wrangler deploy`).
4. В Worker откройте Settings, Variables and Secrets и добавьте секреты:
   - `BOT_TOKEN`: токен от @BotFather
   - `WEBHOOK_SECRET`: любая случайная строка из латинских букв, цифр, `_` и `-`
5. Откройте в браузере `https://<ваш-worker>.workers.dev/setup?key=<WEBHOOK_SECRET>`. Страница ответит «Готово»: вебхук, команды и кнопка «Играть» настроены.
6. Напишите боту `/start`.

## Дальше
Любая правка: коммит и push в `main`, Cloudflare выкатит сам. Вопросы и задания лежат в `public/content.json`.
Если подключили свой домен, откройте `/setup` ещё раз уже на нём.
