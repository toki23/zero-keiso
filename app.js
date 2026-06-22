'use strict';

const http = require('node:http');
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

const port = Number(process.env.PORT || 3000);

const server = http.createServer((request, response) => {
  if (request.url !== '/test') {
    response.writeHead(404).end();
    return;
  }

  // OpenTelemetry のコードはない。Winston instrumentation が active span の
  // trace_id / span_id / trace_flags を、このログレコードへ自動注入する。
  logger.info('request received', {
    method: request.method,
    path: request.url,
  });

  if (process.env.TEST_AUTO_EXIT === '1') {
    response.once('finish', () => server.close());
  }

  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ ok: true }));
});

server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  logger.info('server ready', { port: address.port });
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
