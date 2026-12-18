#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=8099
echo "Iniciando NEO TOKYO 2099 (Offline) em http://127.0.0.1:$PORT ..."
if command -v node >/dev/null 2>&1; then
  node "$DIR/server.mjs" &
elif command -v python3 >/dev/null 2>&1; then
  (cd "$DIR" && python3 -m http.server "$PORT" --bind 127.0.0.1) &
else
  echo "Instale Node.js ou Python 3 para iniciar o servidor offline local."
  exit 1
fi
PID=$!
sleep 1
(xdg-open "http://127.0.0.1:$PORT" || open "http://127.0.0.1:$PORT") 2>/dev/null || true
wait $PID
