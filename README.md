# 推し並べ

好きなものを段ごとに並べ、選んだカードにひとこと添えて、完成したティア表を画像で書き出せるサイトです。

## 環境構築

DockerとDocker Compose v2が必要です。OpenSSLを使い、リポジトリのルートで初回だけ次のコマンドを実行して `.env` にMySQLのパスワードを作成します。既存の `.env` があれば、そのファイルへ `MYSQL_PASSWORD` と `MYSQL_ROOT_PASSWORD` を設定します。

```sh
(
  umask 077
  set -C
  printf 'MYSQL_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
)
```

### Dockerで起動

```sh
docker compose up --build
```

ブラウザで [http://127.0.0.1:5173](http://127.0.0.1:5173) を開きます。ポートを変更する場合は `OSHINARABE_PORT` を指定します。終了には `Ctrl+C` と `docker compose down` を使います。MySQLのデータは名前付きボリューム `mysql-data` に保持されます。

### Node.jsで起動

Node.js 22.12以降の22系、またはNode.js 24以降とnpmが必要です。MySQLだけをDockerで起動し、アプリは手元のNode.jsで実行します。

```sh
docker compose up -d --wait db
npm ci
npm run dev
```

ターミナルに表示されたURLをブラウザで開きます。アプリは既定で `127.0.0.1:3307` のMySQLに接続します。MySQLの公開ポートが使用中なら、`.env` で `MYSQL_PORT` を変更します。
