# API Proxy とは

## 概要

**API Proxy（APIプロキシ）** は、クライアントとバックエンドAPIサーバーの間に位置する中間サーバーです。クライアントからのリクエストを受け取り、実際のAPIサーバーに転送し、そのレスポンスをクライアントに返す役割を果たします。

```
[クライアント] ←→ [API Proxy] ←→ [実際のAPIサーバー]
```

## API Proxyが行うこと

### 1. **リクエストの転送（Forwarding）**
- クライアントからのHTTPリクエストを受け取る
- そのリクエストを実際のAPIサーバーに転送する
- APIサーバーからのレスポンスをクライアントに返す

### 2. **セキュリティ機能**
- **APIキーの隠蔽**: クライアント側のコードにAPIキーを露出させない
- **認証・認可**: プロキシ層で認証を行い、不正なアクセスをブロック
- **レート制限**: 過度なリクエストを制限してサーバーを保護
- **IPフィルタリング**: 特定のIPアドレスからのアクセスのみ許可

### 3. **データの加工**
- **リクエスト変換**: クライアントからのリクエストを変換してAPIに送信
- **レスポンス変換**: APIからのレスポンスを加工してクライアントに返す
- **データフィルタリング**: 必要なデータのみを抽出して返す
- **複数APIの集約**: 複数のAPIを呼び出して結果をまとめる

### 4. **パフォーマンス最適化**
- **キャッシング**: よく使われるレスポンスをキャッシュして高速化
- **圧縮**: レスポンスを圧縮して転送量を削減
- **負荷分散**: 複数のAPIサーバーにリクエストを振り分ける

### 5. **監視とログ**
- **アクセスログ**: すべてのリクエストを記録
- **エラー追跡**: エラーの発生状況を監視
- **分析**: API使用状況の統計情報を収集

## 具体的な使用例

### 例1: APIキーの保護

フロントエンドのJavaScriptからサードパーティAPIを直接呼び出すと、APIキーがブラウザで見えてしまいます。

**❌ 悪い例（直接呼び出し）:**
```javascript
// クライアント側のコード - APIキーが露出！
fetch('https://api.example.com/data?apiKey=SECRET_KEY_12345')
```

**✅ 良い例（Proxyを使用）:**
```javascript
// クライアント側 - APIキーは隠されている
fetch('http://localhost:3000/api/data')

// Proxy側（Node.js）- APIキーは環境変数で管理
const apiKey = process.env.API_KEY;
fetch(`https://api.example.com/data?apiKey=${apiKey}`)
```

### 例2: CORS問題の解決

ブラウザのセキュリティ制限（CORS）により、異なるドメインのAPIに直接アクセスできない場合があります。Proxyを使うことでこの問題を回避できます。

```javascript
// ブラウザから直接アクセス → CORSエラー
fetch('https://external-api.example.com/data')

// 自分のProxyサーバー経由 → 成功
fetch('http://localhost:3000/proxy/data')
```

### 例3: レスポンスの加工

APIのレスポンスが複雑すぎる場合、Proxyで必要なデータだけを抽出できます。

```javascript
// 元のAPI レスポンス（複雑）
{
  "data": {
    "user": {
      "profile": {
        "name": "田中太郎",
        "age": 30,
        "address": {...}
      },
      "settings": {...},
      "metadata": {...}
    }
  }
}

// Proxyで加工後（シンプル）
{
  "name": "田中太郎",
  "age": 30
}
```

## API Proxyのメリット

### 🔒 セキュリティ
- 機密情報（APIキー、トークンなど）をクライアントから隠せる
- 認証・認可の一元管理

### 🚀 パフォーマンス
- キャッシングによる高速化
- 複数APIの並列呼び出しと集約

### 🛠️ 柔軟性
- 複数の異なるAPIを統一されたインターフェースで提供
- バックエンドAPIの変更をクライアントに影響させない

### 📊 監視・分析
- すべてのAPI呼び出しを一箇所で監視
- 使用状況の把握と最適化

### 🌐 互換性
- CORS問題の解決
- レガシーAPIの現代化

## Node.jsでの基本的な実装例

```javascript
const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = 3000;

// CORSの設定
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Proxyエンドポイント
app.get('/api/weather', async (req, res) => {
  try {
    // 実際のAPIを呼び出し（APIキーは環境変数から取得）
    const response = await axios.get('https://api.weather.com/data', {
      params: {
        apiKey: process.env.WEATHER_API_KEY,
        city: req.query.city
      }
    });
    
    // レスポンスをクライアントに返す
    res.json(response.data);
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ error: 'API呼び出しに失敗しました' });
  }
});

app.listen(PORT, () => {
  console.log(`Proxy server running on http://localhost:${PORT}`);
});
```

## よくある使用シナリオ

1. **サードパーティAPIの統合**: 外部APIのキーを隠して安全に使用
2. **マイクロサービスアーキテクチャ**: 複数のサービスへの単一エントリーポイント
3. **レガシーシステムの近代化**: 古いAPIを新しいRESTfulインターフェースでラップ
4. **開発環境**: 本番APIのモックやテスト用のプロキシ
5. **モバイルアプリ**: バッテリーとデータ使用量を最適化するためのデータ圧縮

## まとめ

API Proxyは、クライアントと実際のAPIサーバーの間に立って、セキュリティ、パフォーマンス、柔軟性を向上させる重要な役割を果たします。特にフロントエンドアプリケーション開発では、APIキーの保護やCORS問題の解決のために、ほぼ必須の技術となっています。

Node.jsとExpressを使えば、簡単にAPI Proxyを構築できます。プロジェクトの要件に応じて、認証、キャッシング、レート制限などの機能を追加していくことができます。
