'use strict';

const { spawn } = require('node:child_process');
const http = require('node:http');

const cwd = __dirname;
const register = require.resolve(
  '@opentelemetry/auto-instrumentations-node/register',
);

const child = spawn(process.execPath, ['--require', register, 'app.js'], {
  cwd,
  env: {
    ...process.env,
    PORT: '0',
    TEST_AUTO_EXIT: '1',
    OTEL_SERVICE_NAME: 'otel-winston-sample',
    OTEL_TRACES_EXPORTER: 'console',
    OTEL_METRICS_EXPORTER: 'none',
    OTEL_LOGS_EXPORTER: 'none',
    OTEL_NODE_ENABLED_INSTRUMENTATIONS: 'http,winston',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let output = '';
let requestSent = false;

child.stdout.setEncoding('utf8');
child.stderr.setEncoding('utf8');
child.stdout.on('data', inspectOutput);
child.stderr.on('data', (chunk) => {
  output += chunk;
  process.stderr.write(chunk);
});

function inspectOutput(chunk) {
  output += chunk;
  process.stdout.write(chunk);

  if (requestSent) return;

  for (const line of output.split(/\r?\n/)) {
    try {
      const record = JSON.parse(line);
      if (record.message === 'server ready') {
        requestSent = true;
        sendRequest(record.port);
        return;
      }
    } catch {
      // ConsoleSpanExporter の複数行出力など、JSON 以外は検証対象外。
    }
  }
}

function sendRequest(port) {
  http.get({ hostname: '127.0.0.1', port, path: '/test' }, (response) => {
    response.resume();
  }).on('error', fail);
}

child.on('error', fail);
child.on('exit', (code) => {
  if (code !== 0) {
    reportFailure(new Error(`sample exited with code ${code}`));
    return;
  }

  const record = output
    .split(/\r?\n/)
    .map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    })
    .find((item) => item?.message === 'request received');

  if (!record) {
    reportFailure(new Error('request log was not found'));
    return;
  }
  if (!/^[0-9a-f]{32}$/.test(record.trace_id || '')) {
    reportFailure(new Error(`invalid trace_id: ${record.trace_id}`));
    return;
  }
  if (!/^[0-9a-f]{16}$/.test(record.span_id || '')) {
    reportFailure(new Error(`invalid span_id: ${record.span_id}`));
    return;
  }

  console.log(`VERIFIED trace_id=${record.trace_id} span_id=${record.span_id}`);
});

function fail(error) {
  child.kill();
  reportFailure(error);
}

function reportFailure(error) {
  console.error(error.message);
  process.exitCode = 1;
}
