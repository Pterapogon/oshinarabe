# oshinarabe

文字や画像のカードをS〜Cの段に並べて、自分のティア表を作れるサイトです。ログインすると、SSS・SS・Dや好きな名前のランクを追加でき、ティア表を1アカウントにつき最大10件保存できます。

## 環境構築

Docker、Docker Compose v2、OpenSSLが必要です。リポジトリのルートで次を実行すると、MySQLの開発用パスワードとTLS証明書が生成されます。既存の `.env` を使う場合は、`MYSQL_PASSWORD` と `MYSQL_ROOT_PASSWORD` を設定してください。

```sh
sh scripts/mysql-dev-setup.sh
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

### DockerでHTTPS起動

`mkcert` を使って開発用の証明書を作ります。通常のDocker起動が動いている場合は、先に `docker compose down` で停止します。

```sh
mkcert -install
mkdir -p .web-tls
chmod 700 .web-tls
mkcert -cert-file .web-tls/oshinarabe.localhost.pem -key-file .web-tls/oshinarabe.localhost-key.pem oshinarabe.localhost
chmod 644 .web-tls/oshinarabe.localhost-key.pem
OSHINARABE_PORT=5443 docker compose -f compose.yaml -f compose.https.yaml up --build
```

ブラウザで [https://oshinarabe.localhost:5443](https://oshinarabe.localhost:5443) を開きます。ポート5443が使用中なら、`OSHINARABE_PORT` とURLのポートを揃えて変更します。

以前の手順で `hosts` に `127.0.0.1 oshinarabe.jp` を追加していた場合は、その行を削除できます。終了するには `Ctrl+C` を押してから `docker compose -f compose.yaml -f compose.https.yaml down` を実行します。
