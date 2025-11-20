// =============================================================================
// API Proxy Server - Node.js標準モジュールのみで実装
// =============================================================================
// このファイルは、Express等のフレームワークを使わずに、Node.jsの標準ライブラリ
// のみを使用してAPI Proxyサーバーを実装しています。

// -----------------------------------------------------------------------------
// 1. 標準モジュールのインポート
// -----------------------------------------------------------------------------

// http: HTTPサーバーを作成するための標準モジュール
// createServer()でサーバーインスタンスを作成できる
const http = require('http');

// https: HTTPS通信を行うための標準モジュール
// 外部APIへのリクエスト送信に使用（httpsモジュールは暗号化された通信を行う）
const https = require('https');

// url: URLを解析（パース）するための標準モジュール
// リクエストURLからパスやクエリパラメータを取得できる
const url = require('url');

// -----------------------------------------------------------------------------
// 2. 設定値の定義
// -----------------------------------------------------------------------------

// サーバーが待ち受けるポート番号
// process.env.PORTは環境変数から取得。なければデフォルト3000を使用
const PORT = process.env.PORT || 3000;

// プロキシ先のターゲットAPI（ホスト名のみ、プロトコルやパスは含まない）
// ここではJSONPlaceholder（無料のテスト用REST API）を使用
const TARGET_API_HOST = 'jsonplaceholder.typicode.com';

// -----------------------------------------------------------------------------
// 3. 外部APIへHTTPS GETリクエストを送信する関数
// -----------------------------------------------------------------------------

/**
 * 外部APIへHTTPS GETリクエストを送信
 * 
 * Node.jsのhttpsモジュールを使って、外部APIにGETリクエストを送信し、
 * レスポンスを取得します。非同期処理なのでPromiseでラップしています。
 * 
 * @param {string} path - APIのパス（例: '/users' や '/users/1'）
 * @returns {Promise<Object>} レスポンスデータ（statusCode, headers, dataを含む）
 */
function fetchFromAPI(path) {
    // Promiseを返すことで、この関数をasync/awaitで使えるようにする
    return new Promise((resolve, reject) => {

        // HTTPSリクエストのオプション設定
        const options = {
            hostname: TARGET_API_HOST,  // 接続先のホスト名
            path: path,                  // リクエストパス（例: /users/1）
            method: 'GET',               // HTTPメソッド
            headers: {
                // User-Agent: サーバーに送信するクライアント情報
                'User-Agent': 'Node.js-API-Proxy',
                // Accept: 受け取りたいデータ形式を指定（JSON形式を要求）
                'Accept': 'application/json'
            }
        };

        // https.request()でHTTPSリクエストを作成
        // 第2引数のコールバックはレスポンスを受け取ったときに実行される
        const req = https.request(options, (res) => {
            // レスポンスデータを格納する変数（初期値は空文字列）
            let data = '';

            // 'data'イベント: データチャンク（断片）を受信したときに発火
            // HTTPレスポンスは複数のチャンクに分割されて送られてくる
            res.on('data', (chunk) => {
                // 受信したチャンクを文字列として連結していく
                data += chunk;
            });

            // 'end'イベント: すべてのデータを受信し終わったときに発火
            res.on('end', () => {
                try {
                    // 受信した文字列データをJSONオブジェクトに変換
                    const jsonData = JSON.parse(data);

                    // Promiseを成功として解決し、結果を返す
                    resolve({
                        statusCode: res.statusCode,  // HTTPステータスコード（200, 404など）
                        headers: res.headers,        // レスポンスヘッダー
                        data: jsonData               // パースされたJSONデータ
                    });
                } catch (error) {
                    // JSONパースに失敗した場合はエラーとして返す
                    reject(new Error('JSONパースエラー: ' + error.message));
                }
            });
        });

        // 'error'イベント: リクエスト中にエラーが発生したときに発火
        // ネットワークエラーや接続失敗などが該当
        req.on('error', (error) => {
            reject(error);
        });

        // リクエストを実際に送信
        // end()を呼ばないとリクエストは送信されない
        req.end();
    });
}

// -----------------------------------------------------------------------------
// 4. 外部APIへHTTPS POSTリクエストを送信する関数
// -----------------------------------------------------------------------------

/**
 * 外部APIへHTTPS POSTリクエストを送信
 * 
 * GETと違い、POSTはリクエストボディにデータを含めて送信します。
 * 
 * @param {string} path - APIのパス
 * @param {Object} body - POSTするデータ（JavaScriptオブジェクト）
 * @returns {Promise<Object>} レスポンスデータ
 */
function postToAPI(path, body) {
    return new Promise((resolve, reject) => {
        // JavaScriptオブジェクトをJSON文字列に変換
        // HTTPで送信するにはテキスト形式にする必要がある
        const postData = JSON.stringify(body);

        const options = {
            hostname: TARGET_API_HOST,
            path: path,
            method: 'POST',  // POSTメソッドを指定
            headers: {
                'User-Agent': 'Node.js-API-Proxy',
                // Content-Type: 送信するデータの形式を指定
                'Content-Type': 'application/json',
                // Content-Length: 送信するデータのバイト数
                // Buffer.byteLength()で正確なバイト数を取得（文字列の長さ≠バイト数）
                'Content-Length': Buffer.byteLength(postData)
            }
        };

        const req = https.request(options, (res) => {
            let data = '';

            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    const jsonData = JSON.parse(data);
                    resolve({
                        statusCode: res.statusCode,
                        headers: res.headers,
                        data: jsonData
                    });
                } catch (error) {
                    reject(new Error('JSONパースエラー: ' + error.message));
                }
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        // POSTの場合、req.write()でリクエストボディのデータを書き込む
        req.write(postData);

        // リクエストを送信
        req.end();
    });
}

// -----------------------------------------------------------------------------
// 5. CORSヘッダーを設定する関数
// -----------------------------------------------------------------------------

/**
 * CORSヘッダーを設定
 * 
 * CORS（Cross-Origin Resource Sharing）は、ブラウザのセキュリティ機能。
 * 異なるドメインからのリクエストを許可するために、特定のヘッダーを設定する必要がある。
 * 
 * @param {http.ServerResponse} res - レスポンスオブジェクト
 */
function setCORSHeaders(res) {
    // Access-Control-Allow-Origin: どのドメインからのアクセスを許可するか
    // '*'は全てのドメインを許可（本番環境では特定のドメインを指定すべき）
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Access-Control-Allow-Methods: 許可するHTTPメソッド
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

    // Access-Control-Allow-Headers: 許可するリクエストヘッダー
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

// -----------------------------------------------------------------------------
// 6. JSONレスポンスを返すヘルパー関数
// -----------------------------------------------------------------------------

/**
 * JSONレスポンスを返す
 * 
 * HTTPレスポンスとしてJSON形式のデータを送信する共通処理。
 * 何度も同じコードを書かないようにヘルパー関数として定義。
 * 
 * @param {http.ServerResponse} res - レスポンスオブジェクト
 * @param {number} statusCode - HTTPステータスコード（200, 404, 500など）
 * @param {Object} data - 送信するデータ（JavaScriptオブジェクト）
 */
function sendJSON(res, statusCode, data) {
    // writeHead()でHTTPステータスコードとヘッダーを設定
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });

    // JSON.stringify()でオブジェクトをJSON文字列に変換
    // 第2引数: null（置換関数なし）
    // 第3引数: 2（インデント2スペースで整形）
    res.end(JSON.stringify(data, null, 2));
}

// -----------------------------------------------------------------------------
// 7. リクエストボディを取得する関数
// -----------------------------------------------------------------------------

/**
 * リクエストボディを取得
 * 
 * POSTリクエストで送信されたボディデータを取得してパースします。
 * リクエストボディはストリームとして送られてくるため、
 * チャンクごとに受信して最後に結合する必要があります。
 * 
 * @param {http.IncomingMessage} req - リクエストオブジェクト
 * @returns {Promise<Object>} パースされたJSONデータ
 */
function getRequestBody(req) {
    return new Promise((resolve, reject) => {
        // ボディデータを格納する変数
        let body = '';

        // 'data'イベント: リクエストボディのチャンクを受信
        req.on('data', (chunk) => {
            // chunk.toString()でBufferを文字列に変換して連結
            body += chunk.toString();
        });

        // 'end'イベント: ボディデータの受信が完了
        req.on('end', () => {
            try {
                if (body) {
                    // ボディが存在する場合、JSON文字列をオブジェクトに変換
                    resolve(JSON.parse(body));
                } else {
                    // ボディが空の場合、空オブジェクトを返す
                    resolve({});
                }
            } catch (error) {
                // JSONパースに失敗した場合はエラー
                reject(new Error('リクエストボディのパースに失敗しました'));
            }
        });

        // 'error'イベント: リクエスト受信中のエラー
        req.on('error', (error) => {
            reject(error);
        });
    });
}

// -----------------------------------------------------------------------------
// 8. HTTPサーバーの作成とリクエストハンドラー
// -----------------------------------------------------------------------------

// http.createServer()でHTTPサーバーを作成
// コールバック関数は、リクエストを受け取るたびに実行される
// req: リクエストオブジェクト（クライアントからの情報）
// res: レスポンスオブジェクト（クライアントへの返信）
const server = http.createServer(async (req, res) => {

    // すべてのレスポンスにCORSヘッダーを追加
    setCORSHeaders(res);

    // OPTIONSリクエスト（プリフライトリクエスト）への対応
    // ブラウザは実際のリクエストの前に、OPTIONSリクエストを送信して
    // CORSが許可されているか確認する
    if (req.method === 'OPTIONS') {
        // 204 No Content: 成功したが返すコンテンツがない
        res.writeHead(204);
        res.end();
        return;  // ここで処理を終了
    }

    // URLをパース（解析）
    // url.parse()の第2引数をtrueにすると、クエリパラメータもパースされる
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;  // パス部分を取得（例: '/api/users'）

    // アクセスログをコンソールに出力
    // new Date().toISOString(): ISO 8601形式のタイムスタンプ
    console.log(`[${new Date().toISOString()}] ${req.method} ${pathname}`);

    // try-catchでエラーをキャッチ
    // async/awaitを使っているので、エラーはcatchブロックで捕捉される
    try {
        // -------------------------------------------------------------------------
        // ルーティング: パスに応じて異なる処理を実行
        // -------------------------------------------------------------------------

        if (pathname === '/') {
            // ルートパス '/' へのアクセス
            // API情報を返す（エンドポイント一覧）
            sendJSON(res, 200, {
                message: 'API Proxy Server',
                version: '1.0.0',
                endpoints: {
                    '/api/users': 'ユーザー一覧を取得',
                    '/api/users/:id': '特定のユーザーを取得',
                    '/api/posts': '投稿一覧を取得',
                    '/api/posts/:id': '特定の投稿を取得'
                }
            });
        }
        else if (pathname.startsWith('/api/')) {
            // '/api/'で始まるパス → プロキシとして動作

            // '/api'を取り除いて実際のAPIパスを取得
            // 例: '/api/users' → '/users'
            const apiPath = pathname.replace('/api', '');

            if (req.method === 'GET') {
                // GETリクエストの場合
                // awaitでfetchFromAPI()の完了を待つ
                const result = await fetchFromAPI(apiPath);

                // 外部APIから取得したデータをそのままクライアントに返す
                sendJSON(res, result.statusCode, result.data);
            }
            else if (req.method === 'POST') {
                // POSTリクエストの場合
                // まずリクエストボディを取得
                const body = await getRequestBody(req);

                // ボディデータと共に外部APIへPOSTリクエスト
                const result = await postToAPI(apiPath, body);

                // レスポンスをクライアントに返す
                sendJSON(res, result.statusCode, result.data);
            }
            else {
                // GET, POST以外のメソッドは未対応
                // 405 Method Not Allowed: メソッドが許可されていない
                sendJSON(res, 405, {
                    error: 'Method Not Allowed',
                    message: `${req.method}メソッドは対応していません`
                });
            }
        }
        else {
            // どのルートにもマッチしない場合
            // 404 Not Found: リソースが見つからない
            sendJSON(res, 404, {
                error: 'Not Found',
                message: `パス ${pathname} は見つかりませんでした`
            });
        }
    } catch (error) {
        // エラーが発生した場合の処理
        // 外部API呼び出しの失敗、JSONパースエラーなど

        // エラーログをコンソールに出力
        console.error('エラー:', error.message);

        // 500 Internal Server Error: サーバー内部エラー
        sendJSON(res, 500, {
            error: 'Internal Server Error',
            message: error.message
        });
    }
});

// -----------------------------------------------------------------------------
// 9. サーバーの起動
// -----------------------------------------------------------------------------

// server.listen()でサーバーを起動
// 第1引数: ポート番号
// 第2引数: 起動完了時のコールバック関数
server.listen(PORT, () => {
    // サーバー起動時のメッセージを表示
    console.log(`
╔═══════════════════════════════════════════╗
║     API Proxy Server Started! 🚀         ║
╚═══════════════════════════════════════════╝

サーバー: http://localhost:${PORT}
ターゲットAPI: ${TARGET_API_HOST}

使用例:
  curl http://localhost:${PORT}/api/users
  curl http://localhost:${PORT}/api/posts/1

サーバーを停止: Ctrl + C
  `);
});

// -----------------------------------------------------------------------------
// 10. サーバーエラーハンドリング
// -----------------------------------------------------------------------------

// server.on('error')でサーバー起動時のエラーをキャッチ
server.on('error', (error) => {
    // EADDRINUSE: ポートが既に使用されているエラー
    if (error.code === 'EADDRINUSE') {
        console.error(`エラー: ポート ${PORT} は既に使用されています`);
    } else {
        console.error('サーバーエラー:', error);
    }
    // process.exit(1)でプロセスを終了（1はエラーを示す）
    process.exit(1);
});

// -----------------------------------------------------------------------------
// 11. グレースフルシャットダウン（優雅な終了処理）
// -----------------------------------------------------------------------------

// SIGTERMシグナル: プロセス終了リクエスト
// Docker、Kubernetes、プロセスマネージャーなどから送信される
process.on('SIGTERM', () => {
    console.log('\nSIGTERM受信 - サーバーをシャットダウンしています...');

    // server.close()で新しい接続を受け付けなくし、
    // 既存の接続が終了したらサーバーを停止
    server.close(() => {
        console.log('サーバーを停止しました');
        process.exit(0);  // 0は正常終了を示す
    });
});

// SIGINTシグナル: キーボードからの中断（Ctrl+C）
// ユーザーがターミナルでCtrl+Cを押したときに発火
process.on('SIGINT', () => {
    console.log('\n\nサーバーをシャットダウンしています...');
    server.close(() => {
        console.log('サーバーを停止しました');
        process.exit(0);
    });
});

// =============================================================================
// コードリーディングのポイント
// =============================================================================
//
// 1. Node.jsのイベント駆動アーキテクチャ
//    - on('data'), on('end'), on('error')などのイベントリスナー
//    - ストリームベースのデータ処理
//
// 2. 非同期処理
//    - Promiseでコールバックをラップ
//    - async/awaitで非同期処理を同期的に記述
//
// 3. HTTPの基本
//    - リクエスト/レスポンスのライフサイクル
//    - ヘッダー、ボディ、ステータスコード
//    - HTTPメソッド（GET, POST, OPTIONS）
//
// 4. プロキシの仕組み
//    - クライアント → Proxyサーバー → 外部API
//    - リクエストの転送とレスポンスの中継
//
// 5. エラーハンドリング
//    - try-catchでの例外処理
//    - イベントベースのエラー処理（on('error')）
//    - 適切なHTTPステータスコードの返却
//
// =============================================================================
