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

### 手元のMacで https://oshinarabe.jp/ を開く

Docker Desktopを起動し、Google Chromeとmkcertをインストールします。Homebrewを使っている場合、mkcertは `brew install mkcert` で入れられます。MySQLの初回セットアップが済んでいれば、リポジトリのルートで次を実行します。

```sh
sh scripts/start-local-https.sh
```

スクリプトが開発用証明書を準備してDockerを起動し、HTTPSの応答を確認してから開発用Chromeで [https://oshinarabe.jp/](https://oshinarabe.jp/) を開きます。このChromeだけが手元のDockerに接続します。Dockerは既定で5443番を使います。使用中なら、`OSHINARABE_PORT=5444 sh scripts/start-local-https.sh` のように変更できます。ブラウザで開くURLは同じです。

終了するには `docker compose -f compose.yaml -f compose.https.yaml down` を実行します。
