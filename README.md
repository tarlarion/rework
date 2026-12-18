# Rework

Расширение для Chrome: выбрать элемент на странице, поправить его вид и отправить правки в код проекта.

## Скачать

```bash
git clone https://github.com/tarlarion/rework.git
cd rework
npm install
```

Архив без git: https://github.com/tarlarion/rework/archive/refs/heads/main.zip

## Расширение

1. Откройте `chrome://extensions`.
2. Включите режим разработчика.
3. «Загрузить распакованное» и выберите папку `extension`.
4. После обновления кода нажмите обновить у Rework и перезагрузите страницу.

## Мост

Кнопка Rework ходит в локальный мост:

```bash
npm run bridge
```

В панели укажите папку с кодом сайта. Чтобы агент сам правил файлы, создайте `bridge/.env`:

```
CURSOR_API_KEY=ключ
```

Без ключа правки сохраняются в `.cursor/rework-inbox.json` внутри папки проекта.
