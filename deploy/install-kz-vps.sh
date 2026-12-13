#!/usr/bin/env bash
# ==============================================================================
# Kostanay BIL — Автоустановка на Ubuntu / Debian VPS в Казахстане
# Использование:
#   chmod +x deploy/install-kz-vps.sh
#   sudo ./deploy/install-kz-vps.sh
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_NAME="kostanay-bil"
APP_USER="${SUDO_USER:-www-data}"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Запустите скрипт с правами root: sudo ./deploy/install-kz-vps.sh"
  exit 1
fi

echo "==> [1/6] Проверка Node.js (требуется Node 20 LTS+)..."
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/^v//' | cut -d. -f1)" -lt 20 ]]; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
echo "    Node.js: $(node -v), npm: $(npm -v)"

echo "==> [2/6] Установка production-зависимостей в ${APP_DIR}..."
cd "${APP_DIR}"
if [[ -f package-lock.json ]]; then
  npm ci --omit=dev
else
  npm install --omit=dev
fi

echo "==> [3/6] Подготовка файла окружения .env..."
if [[ ! -f "${APP_DIR}/.env" ]]; then
  cp "${APP_DIR}/.env.example" "${APP_DIR}/.env"
  chmod 600 "${APP_DIR}/.env"
  echo "    Создан ${APP_DIR}/.env (при необходимости отредактируйте PORT / TURNSTILE_*)."
else
  echo "    Найден существующий ${APP_DIR}/.env — оставлен без изменений."
fi

echo "==> [4/6] Проверка доступа с этого сервера к BilimClass и bil.org.kz..."
node "${APP_DIR}/scripts/check-kz.js" || true

echo "==> [5/6] Создание systemd-сервиса ${SERVICE_NAME}..."
if ! id -u "${APP_USER}" >/dev/null 2>&1; then
  APP_USER="www-data"
fi

chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}"

cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=Kostanay BIL Student Portal & Official BilimClass Proxy
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
EnvironmentFile=-${APP_DIR}/.env
ExecStart=/usr/bin/node ${APP_DIR}/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadOnlyPaths=${APP_DIR}

[Install]
WantedBy=multi-user.target
EOF

echo "==> [6/6] Запуск сервиса ${SERVICE_NAME}..."
systemctl daemon-reload
systemctl enable "${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"
sleep 1
systemctl --no-pager --full status "${SERVICE_NAME}" | head -n 15

echo ""
echo "======================================================================"
echo " Готово! Сайт слушает http://127.0.0.1:3000"
echo " Дальше настройте Nginx + HTTPS (чтобы работало на телефонах):"
echo "   sudo apt install -y nginx certbot python3-certbot-nginx"
echo "   sudo cp ${APP_DIR}/deploy/nginx.conf.example /etc/nginx/sites-available/${SERVICE_NAME}"
echo "   sudo nano /etc/nginx/sites-available/${SERVICE_NAME}   # впишите ваш домен"
echo "   sudo ln -sf /etc/nginx/sites-available/${SERVICE_NAME} /etc/nginx/sites-enabled/"
echo "   sudo nginx -t && sudo systemctl reload nginx"
echo "   sudo certbot --nginx -d your-domain.kz"
echo "======================================================================"
