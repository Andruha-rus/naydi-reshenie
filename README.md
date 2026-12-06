# Найди решение — агрегатор коротких практических видео

## Продукт
Мобильное приложение для поиска коротких видео по принципу «одна проблема — одно решение». Основные источники — VK Видео и RUTUBE; YouTube подключается дополнительно.

## Источники поиска
- VK Видео — через VK API, нужен пользовательский токен с разрешением `video.search` (`VK_ACCESS_TOKEN`).
- RUTUBE — через публичный поисковый endpoint сайта. Он не является стабильным документированным API и может меняться или ограничивать запросы.
- YouTube — необязательный источник через `YOUTUBE_API_KEY`.

Сбой одного источника не должен останавливать остальные. Токены и ключи нельзя коммитить в репозиторий или отправлять в чат.

## Развёртывание backend и приложения через Cloudflare Pages
Проект подготовлен для Cloudflare Pages:
- Build command: `npm run build`
- Build output directory: `www`
- Root directory: `/`
- Pages Functions расположены в `functions/api/`.
- Поиск: `/api/search`
- Проверка сервера: `/api/health`

Подключите GitHub-репозиторий `Andruha-rus/naydi-reshenie` в Cloudflare Pages. После первого deploy добавьте в настройках Pages → Settings → Variables and Secrets:
- `VK_ACCESS_TOKEN` — пользовательский VK access token с правом вызова `video.search`.
- `YOUTUBE_API_KEY` — необязательный ключ YouTube Data API.

Для VK нужен пользовательский токен; сервисный токен не подходит. Не передавайте токены в переписке.

RUTUBE использует текущий публичный endpoint сайта и может менять формат ответа или ограничивать автоматические запросы.

## Android
GitHub Actions собирает отладочный APK через Capacitor 9. После развёртывания Cloudflare Pages добавьте в GitHub → Settings → Secrets and variables → Actions → Variables:
- `APP_API_BASE` — полный адрес Pages-проекта, например `https://your-project.pages.dev`.
- `APP_SEARCH_PATH` — необязательно, по умолчанию `/api/search`.

Затем запустите workflow **Actions → Build Android APK → Run workflow**. APK появится в Artifacts завершённого запуска. Это тестовая сборка, не публикация в Google Play.

## iOS
Capacitor iOS scaffold dependency включена, но полноценная сборка и подпись iOS требуют отдельной настройки Apple Developer и сертификатов.

## Текущие ограничения MVP
- Нет пользовательских аккаунтов и собственной базы видео.
- Пользовательские видео и предложения пока не сохраняются на сервере.
- Перед выпуском нужно проверить работу поиска на реальном развёрнутом backend и протестировать встроенное воспроизведение на iOS/Android.
