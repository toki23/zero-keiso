# OpenTelemetry zero-code + Winston trace correlation

HTTP リクエスト中の Winston ログへ `trace_id` が自動付与されることを確認する最小サンプルです。
`app.js` は OpenTelemetry を import していません。計装は Node.js 起動時の `--require` と環境変数だけで行います。

## 実行

Node.js 20 以上で次を実行します。

```sh
npm install
npm run verify
```

成功時は、Winston の JSON ログと次の検証結果が表示されます。

```text
{"level":"info","message":"request received","method":"GET","path":"/test","span_id":"...","trace_flags":"01","trace_id":"..."}
VERIFIED trace_id=... span_id=...
```

Docker を使う場合は次の 1 コマンドです。

```sh
docker build -t otel-winston-zero-code . && docker run --rm otel-winston-zero-code
```

## 手動確認

ターミナル 1:

```sh
OTEL_SERVICE_NAME=otel-winston-sample \
OTEL_TRACES_EXPORTER=console \
OTEL_METRICS_EXPORTER=none \
OTEL_LOGS_EXPORTER=none \
OTEL_NODE_ENABLED_INSTRUMENTATIONS=http,winston \
npm start
```

ターミナル 2:

```sh
curl http://127.0.0.1:3000/test
```

`server ready` は HTTP span の外側なので `trace_id` が付きません。`request received` は自動生成された HTTP server span の内側なので `trace_id`、`span_id`、`trace_flags` が付きます。この差も相関が active span に依存することの確認になります。

なお、ここで確認しているのは既存の Winston 出力へのコンテキスト注入です。OpenTelemetry Logs として Collector へログを送信する設定とは別です。
