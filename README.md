# Найди решение — агрегатор коротких видео

## Источники поиска
- **VK Видео — основной источник.** Поиск через VK Video API при наличии `VK_ACCESS_TOKEN`.
- **RUTUBE — основной источник.** Поиск через публичный веб-эндпоинт RUTUBE; отдельный API-ключ не требуется. Этот интерфейс не является стабильным документированным API и может меняться или ограничивать серверные запросы.
- **YouTube — дополнительный источник.** Подключается только при наличии `YOUTUBE_API_KEY`; отсутствие ключа не мешает поиску по VK и RUTUBE.

В общей выдаче сначала показываются VK Видео и RUTUBE, YouTube — после них. Если один источник временно не отвечает, остальные продолжают работать. Для каждого результата есть переход на исходную площадку; для RUTUBE используется официальный embed-плеер, если он доступен.

## Переменные окружения Netlify
В Site configuration → Environment variables:
- `VK_ACCESS_TOKEN` — токен VK API с доступом к `video.search` (для поиска VK).
- `YOUTUBE_API_KEY` — ключ YouTube Data API v3 (необязательно).

Ключи храните только в переменных окружения Netlify. Не добавляйте их в HTML и не отправляйте в чат или публичный репозиторий. После изменения переменных запустите новый deploy.

RUTUBE-поиск не требует ключа, но использует внутренний веб-эндпоинт сайта. Это практическая интеграция для MVP, а не гарантия стабильности публичного API: при изменении RUTUBE её потребуется адаптировать.

## Публикация
Netlify настроен через `netlify.toml`: publish directory — корень репозитория, functions — `netlify/functions`.

## Ограничения текущего MVP
- Нет аккаунтов, собственной базы видео и пользовательского хранилища.
- Оценки, предложения проблем и пользовательские видео пока не сохраняются на сервере.
- Форма «Сообщить об ошибке» требует проверки после публикации в Netlify Forms.
- Поиск VK зависит от токена и прав приложения; RUTUBE может ограничивать неофициальные запросы.


## Мобильное приложение

Репозиторий подготовлен к сборке нативной оболочки через Capacitor 9:
- Android APK автоматически собирается GitHub Actions при изменениях в приложении или вручную через **Actions → Build Android APK → Run workflow**.
- Готовый APK появляется в разделе Artifacts завершённого запуска workflow. Это отладочная сборка для установки и тестирования, не публикация в Google Play.
- Для сборки используется Node.js 24 и Java 21.
- В GitHub Repository Variables можно задать `APP_API_BASE` — базовый HTTPS-адрес сервиса, на котором опубликована функция `/.netlify/functions/search`. Без него экран приложения откроется, но серверный агрегированный поиск в нативной сборке не будет подключён.
- iOS-проект и публикационная подпись Apple требуют отдельной настройки Apple Developer и сертификатов; они не считаются готовыми этим Android workflow.

Исходный интерфейс остаётся общим для веб-версии и мобильных сборок. Папки `www/`, `android/` и `ios/` генерируются при сборке и не хранятся в репозитории.


## Backend deployment for the native app

The repository includes a Vercel Node.js function at `/api/search` and a readiness endpoint at `/api/health`. Vercel is used as the app's API host; the Android/iOS binaries remain native app deliverables.

Configure these Vercel environment variables:
- `VK_ACCESS_TOKEN` — user access token authorized for the VK `video.search` method. A service token is not sufficient for this method.
- `YOUTUBE_API_KEY` — optional YouTube Data API key.

RUTUBE search uses its current public website endpoint and can change or rate-limit requests. The app keeps direct VK and RUTUBE search links available if the API is temporarily unavailable.

After the Vercel project is deployed, set the GitHub Actions repository variable `APP_API_BASE` to the Vercel deployment origin (for example, `https://your-project.vercel.app`). `APP_SEARCH_PATH` defaults to `/api/search`. The Android workflow intentionally refuses to publish a new APK if `APP_API_BASE` is missing, to avoid producing a build whose in-app search cannot connect.

Never commit access tokens or API keys to this repository. Add them only in the hosting provider's encrypted environment-variable settings.
