# Запуск Kostanay BIL на сервере в Казахстане

Чтобы ученики с телефонов и компьютеров могли входить по своему настоящему **логину и паролю BilimClass**, сервер сайта должен работать с **казахстанского IP-адреса** (VPS в Казахстане или компьютер/сервер в сети лицея).

> **Почему это нужно:** `api.bilimclass.kz` защищён Cloudflare WAF и блокирует зарубежные облачные сервера (HTTP 403). С казахстанского IP этот же сервер напрямую общается с `api.bilimclass.kz` и `api.bil.org.kz:8443` без отдельных баз данных и без хранения паролей.

---

## Быстрая проверка сервера

На любом сервере или ПК выполните:

```bash
npm run check:kz
```

Скрипт покажет:
1. Внешний IP и страну сервера (должна быть `KZ`).
2. Пропускает ли Cloudflare запросы к `api.bilimclass.kz`.
3. Доступен ли `api.bil.org.kz:8443`.

Если в итоге написано **`ИТОГ: Сервер ГОТОВ`** — прямой вход учеников по логину и паролю BilimClass работает.

---

## Вариант 1: VPS в Казахстане (Ubuntu / Debian) — рекомендуется для телефонов

Подходит любой недорогой VPS с IP Казахстана (PS.kz, Hoster.kz, Cloud.kz и др., достаточно 512 МБ – 1 ГБ RAM).

### 1. Скопируйте проект на сервер и запустите автоустановку

```bash
chmod +x deploy/install-kz-vps.sh
sudo ./deploy/install-kz-vps.sh
```

Скрипт сам установит Node.js 20 LTS, пакеты, проверит доступ к BilimClass и запустит сайт как системный сервис `kostanay-bil` (автозапуск после перезагрузки сервера).

### 2. Подключите домен и HTTPS (Nginx + Let's Encrypt)

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/kostanay-bil
sudo nano /etc/nginx/sites-available/kostanay-bil
# Замените portal.kostanay-bil.kz на ваш домен

sudo ln -sf /etc/nginx/sites-available/kostanay-bil /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ваш-домен.kz
```

После этого откройте `https://ваш-домен.kz` с телефона и войдите через BilimClass или `bil.org.kz`.

---

## Вариант 2: Docker (1 команда)

Если на сервере уже установлен Docker:

```bash
cp .env.example .env
docker compose up -d --build
```

Проверка диагностики внутри контейнера:

```bash
docker compose exec kostanay-bil npm run check:kz
```

---

## Вариант 3: Сервер или ПК лицея на Windows

1. Установите **Node.js 20 LTS** с `nodejs.org`.
2. Дважды нажмите на **`START_SITE.bat`** в папке проекта.
3. Скрипт сам установит пакеты (если нужно), проверит подключение к BilimClass из Казахстана и запустит сайт на порту `3000`.
4. Чтобы ученики заходили с телефонов по школьному Wi-Fi, откройте в брандмауэре Windows порт `3000` и дайте адрес `http://<IP-сервера-в-сети>:3000`.

---

## Настройки `.env` (необязательные)

По умолчанию файл `.env` можно оставить пустым — все стандартные адреса уже настроены.

| Переменная | Назначение |
|---|---|
| `PORT` | Порт сервера (по умолчанию `3000`). |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Если подключите собственный виджет Cloudflare Turnstile на домене. |
| `BILIMCLASS_PROXY_URL` / `BILIMCLASS_PROXY_SECRET` | Если сайт размещён на зарубежном хостинге, а отдельный маленький сервер в Казахстане используется как relay. |
| `BILIMCLASS_INCOMING_SECRET` | Секретный заголовок `x-kbil-relay-secret`, если этот сервер сам выступает KZ-relay для другого сайта. |

---

## Как обеспечивается безопасность

- Сервер **не хранит** пароли, оценки и логины учеников — база данных не используется, сессия передаётся напрямую между браузером и официальными API `bilimclass.kz` / `bil.org.kz`.
- Все API-ответы отправляются с `Cache-Control: no-store`, чтобы браузеры и прокси не кэшировали личные данные.
- Встроен лимит запросов с одного IP (защита от перебора), таймаут 14 секунд на внешний запрос и запрет обращений к внутренним адресам сети.
