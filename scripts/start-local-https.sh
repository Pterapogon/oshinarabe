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

if [ ! -s .env ] || [ ! -s .mysql-tls/server-cert.pem ] || [ ! -s .mysql-tls/server-key.pem ]; then
  printf '%s\n' 'READMEの「初回セットアップ」でMySQLの設定ファイルを作成してください。' >&2
  exit 1
fi

printf '%s\n' '開発用証明書を確認しています…'
mkcert -install
ca_cert="$(mkcert -CAROOT)/rootCA.pem"
mkdir -p .web-tls
chmod 700 .web-tls
if [ ! -s .web-tls/oshinarabe.jp.pem ] || [ ! -s .web-tls/oshinarabe.jp-key.pem ]; then
  mkcert -cert-file .web-tls/oshinarabe.jp.pem -key-file .web-tls/oshinarabe.jp-key.pem oshinarabe.jp
fi
chmod 644 .web-tls/oshinarabe.jp-key.pem

export OSHINARABE_PORT="${OSHINARABE_PORT:-5443}"
printf '%s\n' 'Dockerでアプリを起動しています…'
if ! docker compose -f compose.yaml -f compose.https.yaml up -d --build --wait; then
  printf '%s\n' 'Dockerの起動に失敗しました。上のエラーを確認してください。' >&2
  exit 1
fi

printf '%s\n' 'https://oshinarabe.jp/ の接続を確認しています…'
if ! curl --noproxy '*' --fail --silent --show-error --max-time 5 \
  --retry 8 --retry-connrefused --cacert "$ca_cert" \
  --connect-to "oshinarabe.jp:443:127.0.0.1:$OSHINARABE_PORT" https://oshinarabe.jp/api/session >/dev/null; then
  printf '%s\n' 'ローカルのHTTPS接続に失敗しました。上のcurlエラーを確認してください。' >&2
  exit 1
fi

mkdir -p .chrome-local
nohup "$chrome" --no-first-run --user-data-dir="$PWD/.chrome-local/https-$OSHINARABE_PORT" \
  "--host-resolver-rules=MAP oshinarabe.jp 127.0.0.1:$OSHINARABE_PORT" \
  'https://oshinarabe.jp/' >/dev/null 2>&1 &
printf '%s\n' '開発用Chromeを起動しました。URLは https://oshinarabe.jp/ です。'
