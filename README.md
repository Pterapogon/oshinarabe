# oshinarabe

文字や画像のカードをS〜Cの段に並べて、自分のTier表を作れるサイトです。完成した表はPNGに書き出し、#oshinarabe を添えて共有できます。ログインすると、SSS・SS・Dや好きな名前のランクを追加でき、Tier表を1アカウントにつき最大10件保存できます。

## 環境構築

### 手元のMacで https://oshinarabe.jp/ を開く

Docker Desktopを起動します。Google Chromeとmkcertが必要です。Homebrewを使っている場合は `brew install mkcert` でインストールできます。

**MySQLの初回セットアップが済んでいる場合**は、リポジトリのルートで次の２行を実行します。初めて起動する場合は、下の「初回セットアップ」を先に実行します。

```sh
git pull --ff-only origin main
sh scripts/start-local-https.sh
```

スクリプトがDockerのビルドと起動を行い、接続を確認してから専用のChromeで [https://oshinarabe.jp/](https://oshinarabe.jp/) を開きます。使い終わったら、[コンテナを停止する](#コンテナを停止する) のコマンドを実行します。

Dockerは既定で5443番を使います。使用中なら、２行目を `OSHINARABE_PORT=5444 sh scripts/start-local-https.sh` に置き換えます。ブラウザで開くURLは同じです。

#### 起動後にページが開けない場合

1. スクリプトで起動したChromeのアドレス欄に `chrome://version` と入力します。
2. 「コマンドライン」欄に `--host-resolver-rules=MAP oshinarabe.jp` があるか確認します。
3. 表示がなければ、起動スクリプトで開いたChromeのウィンドウに切り替えます。表示があれば、そのウィンドウで [https://oshinarabe.jp/](https://oshinarabe.jp/) を開きます。

それでも開けない場合は、Chromeに出た `ERR_` で始まるコードを確認します。スクリプトがChromeを開く前に止まった場合は、ターミナルの最後のエラーを確認します。

### 初回セットアップ

リポジトリのルートで一度だけ実行します。MySQLの開発用パスワードとTLS証明書が生成されます。

```sh
OSHINARABE_UID="$(id -u)" OSHINARABE_GID="$(id -g)" docker compose -f compose.setup.yaml run --build --rm mysql-setup
```

完了したら `sh scripts/start-local-https.sh` を実行します。

### ログインの動作確認

ログイン画面の「新規登録」から、開発用のアカウントを作成できます。

パスワードを忘れた場合は、ログイン画面の「パスワード再設定」で登録時のメールアドレスを入力します。同じ画面の「開発用受信箱を開く」から [Mailpit](http://127.0.0.1:8025/) に進み、再設定メールを開き、リンク先で新しいパスワードを設定してください。`https://oshinarabe.jp/` を使っている場合は、起動スクリプトが開いたChromeでリンクを開きます。

メールは開発用受信箱に届きます。リンクは30分間有効で、1回使用できます。ポート8025が使用中なら、起動時に `OSHINARABE_MAIL_PORT=8026 sh scripts/start-local-https.sh` のように指定し、受信箱もそのポートで開きます。

### コンテナを停止する

Chromeを閉じたあともDockerのコンテナは動き続けます。アプリ、MySQL、Mailpitをまとめて停止するには、リポジトリのルートで次を実行します。

```sh
docker compose -f compose.yaml -f compose.https.yaml down
```

MySQLのデータは名前付きボリューム `mysql-data` に保持されます。
