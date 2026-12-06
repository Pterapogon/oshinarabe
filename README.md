# oshinarabe

文字や画像のカードをS〜Cの段に並べて、自分のティア表を作れるサイトです。完成した表はPNGに書き出し、#oshinarabe を添えて共有できます。ログインすると、SSS・SS・Dや好きな名前のランクを追加でき、ティア表を1アカウントにつき最大10件保存できます。

## 環境構築

DockerとDocker Compose v2が必要です。アプリとMySQLはコンテナで起動します。依存パッケージのインストールもDockerのビルド内で行います。

### 初回セットアップ

リポジトリのルートで実行します。セットアップ用のコンテナがMySQLの開発用パスワードとTLS証明書を生成します。既存の `.env` と証明書は再利用されます。

```sh
OSHINARABE_UID="$(id -u)" OSHINARABE_GID="$(id -g)" docker compose -f compose.setup.yaml run --build --rm mysql-setup
```

### Dockerで起動

```sh
docker compose up --build
```

ブラウザで [http://127.0.0.1:5173](http://127.0.0.1:5173) を開きます。ポートを変更する場合は `OSHINARABE_PORT` を指定します。終了には `Ctrl+C` と `docker compose down` を使います。MySQLのデータは名前付きボリューム `mysql-data` に保持されます。

### 手元のChromeで https://oshinarabe.jp/ を開く

`mkcert` で開発用証明書を作ります。通常のDocker起動が動いている場合は、先に `docker compose down` で停止します。HTTPS起動にはPCのポート443が必要です。

```sh
mkcert -install
mkdir -p .web-tls
chmod 700 .web-tls
mkcert -cert-file .web-tls/oshinarabe.jp.pem -key-file .web-tls/oshinarabe.jp-key.pem oshinarabe.jp
chmod 644 .web-tls/oshinarabe.jp-key.pem
OSHINARABE_PORT=443 docker compose -f compose.yaml -f compose.https.yaml up --build
```

macOSでは、別のターミナルでリポジトリのルートに移動し、次を実行します。開発用のChromeで [https://oshinarabe.jp/](https://oshinarabe.jp/) が開き、このChromeだけが `oshinarabe.jp` を手元のDockerに向けます。

```sh
open -na "Google Chrome" --args \
  --user-data-dir="$PWD/.chrome-local" \
  '--host-resolver-rules=MAP oshinarabe.jp 127.0.0.1' \
  'https://oshinarabe.jp/'
```

終了するには `Ctrl+C` を押してから `docker compose -f compose.yaml -f compose.https.yaml down` を実行します。
