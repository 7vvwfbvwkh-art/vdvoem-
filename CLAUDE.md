# Заметки для Claude Code

Telegram-бот и Mini App «Вдвоём» на Cloudflare Workers. Деплой автоматический: push в `main` выкатывается через Cloudflare Workers Builds.

- `public/index.html`: Mini App (один файл)
- `public/content.json`: все вопросы и задания для бота и приложения. Ключ `x` означает контент 18+, для режима «пара»
- `src/worker.js`: бот (grammY, вебхук) и маршруты `/webhook`, `/setup`
- Настройки чатов в бота хранятся в KV (`SETTINGS`)
- После правок: коммит и push в `main`, ничего вручную запускать не нужно

## Игра с двух телефонов
- `public/room.html`: страница онлайн-комнаты (создание по коду, приглашение через Telegram)
- `Room` в `src/worker.js`: Durable Object, одна комната = один объект. Хранит общее состояние, скрывает ответы до тех пор, пока не ответят оба
- Приглашение: ссылка `t.me/<бот>?start=r_КОД`, бот открывает `/room?r=КОД`
