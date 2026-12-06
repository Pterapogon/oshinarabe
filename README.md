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

### 手元で https://oshinarabe.jp を使う

通常のMySQLセットアップに加え、`mkcert` が必要です。PCの `hosts` ファイルに次の１行を追加します。macOSとLinuxでは `/etc/hosts`、Windowsでは `C:\Windows\System32\drivers\etc\hosts` を管理者権限で編集します。

```text
127.0.0.1 oshinarabe.jp
```

リポジトリのルートで、ローカル証明書を作成します。通常のDocker起動がすでに動いている場合は、先に `docker compose down` で停止します。

```sh
mkcert -install
mkdir -p .web-tls
chmod 700 .web-tls
mkcert -cert-file .web-tls/cert.pem -key-file .web-tls/key.pem oshinarabe.jp
chmod 644 .web-tls/key.pem
OSHINARABE_PORT=443 docker compose -f compose.yaml -f compose.https.yaml up --build
```

ブラウザで [https://oshinarabe.jp](https://oshinarabe.jp) を開きます。PCのポート443が空いている必要があります。終了するには `Ctrl+C` を押してから `docker compose -f compose.yaml -f compose.https.yaml down` を実行します。公開サイトへアクセスする必要がある場合は `hosts` に追加した行を外します。
