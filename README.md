# oshinarabe

文字や画像のカードをS〜Cの段に並べて、自分のティア表を作れるサイトです。

## 環境構築

### Dockerで起動

DockerとDocker Compose v2が必要です。リポジトリのルートで実行します。

```sh
docker compose up --build
```

ブラウザで [http://127.0.0.1:5173](http://127.0.0.1:5173) を開きます。使用中のポートと重なる場合は、`OSHINARABE_PORT=5174 docker compose up --build` でポートを変更できます。

終了するには `Ctrl+C` を押してから `docker compose down` を実行します。SQLiteのデータは名前付きボリューム `oshinarabe-data` に保持されます。

### Node.jsで起動

Node.js 22.13以降の22系、またはNode.js 24以降とnpmが必要です。リポジトリのルートで実行します。

```sh
npm ci
npm run dev
```

ターミナルに表示されたURLをブラウザで開きます。SQLiteのデータファイルは初回起動時に `.data/oshinarabe.sqlite` に作成されます。
