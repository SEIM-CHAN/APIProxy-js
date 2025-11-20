# APIProxy-js

Node.jsの標準ライブラリのみを使用したAPI Proxyサーバーの実装

## 特徴

✨ **フレームワーク不要** - Express等を使わずNode.js標準モジュールのみで実装  
🔒 **セキュア** - APIキーをクライアントから隠蔽  
🌐 **CORS対応** - クロスオリジンリクエストに対応  
⚡ **軽量** - 外部依存関係なし  

## 必要要件

- Node.js 14.0.0 以上

## インストール

```bash
# リポジトリをクローン
git clone <your-repo-url>
cd APIProxy-js

# 依存関係のインストールは不要（標準ライブラリのみ使用）
```

## 使い方

### 1. サーバーを起動

```bash
node server.js
```

または

```bash
npm start
```

### 2. APIをテスト

別のターミナルで以下を実行：

```bash
# ユーザー一覧を取得
curl http://localhost:3000/api/users

# 特定のユーザーを取得
curl http://localhost:3000/api/users/1

# 投稿一覧を取得
curl http://localhost:3000/api/posts

# 特定の投稿を取得
curl http://localhost:3000/api/posts/1
```

### 3. ブラウザからアクセス

ブラウザで以下のURLにアクセス：

- http://localhost:3000/ - API情報
- http://localhost:3000/api/users - ユーザー一覧
- http://localhost:3000/api/posts - 投稿一覧

## 設定のカスタマイズ

`server.js`の以下の部分を編集して、接続先のAPIを変更できます：

```javascript
// 設定
const PORT = process.env.PORT || 3000;
const TARGET_API_HOST = 'jsonplaceholder.typicode.com'; // ← ここを変更
```

### 環境変数を使う場合

1. `.env.example`を`.env`にコピー
2. `.env`を編集して設定を変更
3. `server.js`で環境変数を読み込むコードを追加

## プロジェクト構成

```
APIProxy-js/
├── server.js          # メインサーバーファイル
├── package.json       # プロジェクト設定
├── .env.example       # 環境変数の例
├── .gitignore        # Git除外設定
├── proxy.md          # API Proxyの詳細解説
└── README.md         # このファイル
```

## 実装の詳細

### 使用しているNode.js標準モジュール

- `http` - HTTPサーバーの作成
- `https` - HTTPS リクエストの送信
- `url` - URLのパース

### 主な機能

- ✅ HTTPサーバーの作成
- ✅ HTTPS APIへのプロキシ転送
- ✅ GET/POSTメソッド対応
- ✅ CORS対応
- ✅ エラーハンドリング
- ✅ ログ出力
- ✅ グレースフルシャットダウン

## カスタマイズ例

### APIキーを使う場合

`server.js`の`fetchFromAPI`関数を以下のように変更：

```javascript
function fetchFromAPI(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: TARGET_API_HOST,
      path: path,
      method: 'GET',
      headers: {
        'User-Agent': 'Node.js-API-Proxy',
        'Accept': 'application/json',
        'Authorization': `Bearer ${process.env.API_KEY}` // APIキーを追加
      }
    };
    // ...
  });
}
```

### キャッシュを追加する場合

```javascript
const cache = new Map();

function fetchFromAPI(path) {
  // キャッシュをチェック
  if (cache.has(path)) {
    const cached = cache.get(path);
    if (Date.now() - cached.timestamp < 60000) { // 60秒
      return Promise.resolve(cached.data);
    }
  }
  
  // APIを呼び出してキャッシュに保存
  return new Promise((resolve, reject) => {
    // ... APIリクエスト
    res.on('end', () => {
      const result = { /* ... */ };
      cache.set(path, { data: result, timestamp: Date.now() });
      resolve(result);
    });
  });
}
```

## トラブルシューティング

### ポートが既に使用されている

エラー: `EADDRINUSE`

別のポート番号を指定して起動：

```bash
PORT=4000 node server.js
```

### CORSエラーが発生する

`server.js`の`setCORSHeaders`関数で許可するオリジンを設定：

```javascript
function setCORSHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://your-domain.com');
  // ...
}
```

## 詳細資料

API Proxyの概念やメリットについては [proxy.md](proxy.md) をご覧ください。

## ライセンス

MIT
