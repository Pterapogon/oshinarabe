#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if [ ! -x "$chrome" ]; then
  printf '%s\n' 'Google ChromeをmacOSの「アプリケーション」フォルダにインストールしてください。' >&2
  exit 1
fi

if ! command -v mkcert >/dev/null 2>&1; then
  printf '%s\n' 'HTTPSを設定するにはmkcertをインストールしてください。Homebrewの場合: brew install mkcert' >&2
  exit 1
fi

for path in .env .mysql-tls/server-cert.pem .mysql-tls/server-key.pem; do
  if [ ! -f "$path" ] || [ ! -s "$path" ]; then
    printf 'MySQLの設定ファイル %s を読み込めません。初めて起動する場合は make init を実行してください。\n' "$path" >&2
    exit 1
  fi
done

printf '%s\n' '開発用証明書を確認しています…'
mkcert -install
ca_cert="$(mkcert -CAROOT)/rootCA.pem"
mkdir -p .web-tls
chmod 700 .web-tls
cert=.web-tls/oshinarabe.jp.pem
key=.web-tls/oshinarabe.jp-key.pem
for path in "$cert" "$key"; do
  # Older Compose bind mounts could create an empty directory at a missing file path.
  if [ -d "$path" ] && ! rmdir "$path" 2>/dev/null; then
    printf '証明書ファイルの場所 %s にフォルダがあります。内容を確認して移動してください。\n' "$path" >&2
    exit 1
  fi
done
if [ ! -f "$cert" ] || [ ! -s "$cert" ] || [ ! -f "$key" ] || [ ! -s "$key" ]; then
  mkcert -cert-file "$cert" -key-file "$key" oshinarabe.jp
fi
chmod 644 "$key"

export OSHINARABE_PORT="${OSHINARABE_PORT:-5443}"

compose() {
  docker compose -f compose.yaml -f compose.https.yaml "$@"
}

show_web_status() {
  compose ps -a web >&2 || true
  compose logs --tail=20 web >&2 || true
}

printf '%s\n' 'Dockerでアプリを起動しています…'
if ! compose up -d --build --wait; then
  printf '%s\n' 'Dockerの起動に失敗しました。' >&2
  show_web_status
  exit 1
fi

check_https() {
  curl --noproxy '*' --fail --silent --show-error --max-time 3 \
    --cacert "$ca_cert" \
    --connect-to "oshinarabe.jp:443:127.0.0.1:$OSHINARABE_PORT" https://oshinarabe.jp/ >/dev/null
}

printf '%s\n' 'https://oshinarabe.jp/ の接続を確認しています…'
attempt=1
while ! connection_error=$(check_https 2>&1); do
  web_running=$(compose ps --status running --quiet web 2>/dev/null || true)
  if [ -z "$web_running" ] || [ "$attempt" -ge 10 ]; then
    printf 'ローカルのHTTPS接続に失敗しました。\n%s\n' "$connection_error" >&2
    show_web_status
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 1
done

mkdir -p .chrome-local
nohup "$chrome" --no-first-run --user-data-dir="$PWD/.chrome-local/https-$OSHINARABE_PORT" \
  "--host-resolver-rules=MAP oshinarabe.jp 127.0.0.1:$OSHINARABE_PORT" \
  'https://oshinarabe.jp/' >/dev/null 2>&1 &
printf '%s\n' '開発用Chromeを起動しました。URLは https://oshinarabe.jp/ です。'
