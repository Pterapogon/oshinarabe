# 推し並べ

好きなものを段ごとに並べ、選んだカードにひとこと添えて、完成したティア表を画像で書き出せるサイトです。

## 環境構築

### Dockerで起動

DockerとDocker Compose v2が必要です。

```sh
docker compose up --build
```

起動したらブラウザでポート `5173` を開きます。ポートを変更する場合は、起動時に `OSHINARABE_PORT` を指定します。終了するときは `Ctrl+C` を押し、`docker compose down` を実行します。

### Node.jsで起動

Node.js 22.13 以降の 22 系、または Node.js 24 以降と npm が必要です。

```sh
npm ci
npm run dev
```

ターミナルに表示されたURLをブラウザで開きます。SQLiteのデータファイルは初回起動時に作成されます。Dockerでは名前付きボリュームに保存されます。
