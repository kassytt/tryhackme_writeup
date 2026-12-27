# Pickle Rick - TryHackMe Writeup

- **実施日**: 2026-12-27
- **難易度**: Easy
- **ジャンル**: Web / Privilege Escalation / Linux
- **対象環境**: Linux（Ubuntu / `Apache/2.4.41`）
- **使用ツール**: Web ブラウザ, curl（＋ Base64 デコード確認）

## 1. 概要・ターゲット情報
無料ルーム「Pickle Rick」の演習記録。
Web サイトの HTML ソースおよび `robots.txt` から認証情報の手がかりを収集して `login.php` へログインし、`portal.php` のコマンド実行フォームから 3 つのフラグ（秘密の材料）を取得した。

- **ターゲット IP**: `<TARGET_IP>`
- **確認したサービス**:
  - `80/tcp`: HTTP（`Apache/2.4.41 (Ubuntu)` / トップページは静的 HTML）
- **確認した主なパス**:
  - `/`（`index.html`）: トップページ
  - `/robots.txt`: クローラー向け設定ファイル（不審な文字列を記載）
  - `/login.php`: ログイン画面
  - `/portal.php`: Linux コマンドを入力できる管理パネル
  - `/denied.php`: アクセス拒否ページ（ファイル一覧より確認）

## 2. 攻略フロー（思考プロセスと手順）

### 偵察（Reconnaissance）
まずトップページ（`http://<TARGET_IP>/`）のレスポンスヘッダーを確認し、サーバー構成を把握した。

```bash
curl -i http://<TARGET_IP>/
```

`Server: Apache/2.4.41 (Ubuntu)`、`Content-Type: text/html` であり、トップページ自体は静的 HTML として配信されていることを確認した。

続いてページソースと定番パスを確認し、認証に関わる 2 つの手がかりを得た。

1. **HTML ソース（`/`）**: 末尾のコメントアウト内にユーザー名のメモ（`<REDACTED_USERNAME>`）を発見した。
2. **`robots.txt`**: クローラー向けのファイルに不自然な文字列（`<REDACTED_PASSWORD>`）が記載されていることを確認した。

### Web 画面の調査・ログイン（Initial Access）
トップページにはフォームやリンクがなかったため、別ページとして `login.php` を確認した。
収集したユーザー名と `robots.txt` の文字列を使ってログインしたところ、管理画面である `portal.php` へ遷移した。

- **ソースコード上のミスリード（おとり）**:
  - `portal.php` の HTML ソースには複数回 Base64 エンコードされた文字列（`<REDACTED_BASE64>`）が残されていた。
  - 7 回デコードして確認したところ、おとり（rabbit hole）であることを示すメッセージだったため、深追いはせず本体の機能調査へ切り替えた。

### コマンドパネルによる調査・フラグ 1 / 2 の取得（Enumeration）
`portal.php` の `Commands` フォームでは、Web サーバー実行ユーザー（`www-data`）として Linux コマンドを実行できることを確認した。

1. **Web ルートディレクトリの確認（1 つ目のフラグ）**
   ```bash
   ls
   ```
   出力されたファイル一覧:
   ```text
   Sup3rS3cretPickl3Ingred.txt
   assets
   clue.txt
   denied.php
   index.html
   login.php
   portal.php
   robots.txt
   ```
   このうち `Sup3rS3cretPickl3Ingred.txt` から **1 つ目のフラグ**（`********`）を確認した。

2. **ホームディレクトリの確認（2 つ目のフラグ）**
   ```bash
   ls /home
   ```
   `rick` と `ubuntu` の 2 ユーザーディレクトリが存在することを確認したため、`/home/rick` の中身を一覧表示した。

   ```bash
   ls -la /home/rick
   ```
   ```text
   total 12
   drwxrwxrwx 2 root root 4096 Feb 10  2019 .
   drwxr-xr-x 4 root root 4096 Feb 10  2019 ..
   -rwxrwxrwx 1 root root   13 Feb 10  2019 second ingredients
   ```
   `second ingredients`（ファイル名にスペースを含む）から **2 つ目のフラグ**（`********`）を確認した。

### 権限確認・フラグ 3 の取得（Privilege Escalation）
3 つ目のフラグは一般権限では参照できない場所（`/root/` など）にある可能性を考え、`sudo -l` で現在のユーザー（`www-data`）の権限を確認した。

```bash
sudo -l
```

出力（環境固有のホスト名はマスク済み）:
```text
Matching Defaults entries for www-data on <TARGET_HOSTNAME>:
    env_reset, mail_badpass, secure_path=/usr/local/sbin\:/usr/local/bin\:/usr/sbin\:/usr/bin\:/sbin\:/bin\:/snap/bin

User www-data may run the following commands on <TARGET_HOSTNAME>:
    (ALL) NOPASSWD: ALL
```

`www-data` がパスワードなしで任意のコマンドを `root` 権限として実行できる設定（`(ALL) NOPASSWD: ALL`）になっていることを確認した。

これを用いて `/root/` ディレクトリの一覧を確認した。

```bash
sudo ls -la /root/
```

`/root/` 配下に `3rd.txt` が存在することを確認し、その内容から **3 つ目のフラグ**（`********`）を取得した。

## 3. まとめ・学び
- **初期偵察の基本確認の重要性**: ページ内の HTML コメント、`robots.txt`、レスポンスヘッダーといった基本箇所を順に確認することで、追加の探索なしでも認証情報の手がかりにたどり着ける。
- **おとり（rabbit hole）への対処**: エンコードされた文字列などの手がかりを見つけても、一度確認して無関係と分かったら切り替えて本質的な機能調査（`Commands` フォームなど）に戻る判断が有効。
- **ファイル名の空白への注意**: Linux でファイル名に空白を含むファイル（例: `second ingredients`）を扱う際は、クォートやエスケープが必要になる点に留意する。
- **防御側の観点**:
  - 認証情報やヒントを HTML コメントや `robots.txt` に残さないこと。
  - Web 経由で OS コマンドを実行できる管理機能を公開しないこと。
  - 最小権限の原則に従い、`www-data` のような Web サービス実行ユーザーに `(ALL) NOPASSWD: ALL` のような過剰な `sudo` 権限を付与しないこと。
- **gobusterのオプション**
  - -x オプション(拡張子指定)を付けること。login、admin のような単語に対して login.php、admin.php のような形も試せる。
  - php 以外にも txt、html、bak あたりを一緒に指定しておくと、思わぬファイルが見つかることがあります。
