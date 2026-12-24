const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const streams = new Map();
const streamIds = new Map();
let server;
let startPromise;

function parseRange(value, size) {
    if (!value) return null;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
    if (!match || size === 0) return false;

    let start;
    let end;
    if (match[1] === '') {
        const suffixLength = Number(match[2]);
        if (!suffixLength) return false;
        start = Math.max(0, size - suffixLength);
        end = size - 1;
    } else {
        start = Number(match[1]);
        end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
    }

    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return false;
    return { start, end };
}

function createServer() {
    return http.createServer((request, response) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            response.writeHead(405, { Allow: 'GET, HEAD' }).end();
            return;
        }

        let id;
        try {
            id = new URL(request.url, 'http://127.0.0.1').pathname.slice(1);
        } catch {
            response.writeHead(400).end();
            return;
        }
        const filePath = streams.get(id);
        if (!filePath) {
            response.writeHead(404).end();
            return;
        }

        fs.stat(filePath, (error, stat) => {
            if (error || !stat.isFile()) {
                response.writeHead(404).end();
                return;
            }

            const range = parseRange(request.headers.range, stat.size);
            if (range === false) {
                response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end();
                return;
            }

            const start = range ? range.start : 0;
            const end = range ? range.end : stat.size - 1;
            const headers = {
                'Accept-Ranges': 'bytes',
                'Content-Length': Math.max(0, end - start + 1),
                'Content-Type': 'application/octet-stream'
            };
            if (range) headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
            response.writeHead(range ? 206 : 200, headers);
            if (request.method === 'HEAD') {
                response.end();
                return;
            }

            const fileStream = fs.createReadStream(filePath, { start, end });
            fileStream.on('error', streamError => {
                if (!response.headersSent) response.writeHead(500);
                response.destroy(streamError);
            });
            fileStream.pipe(response);
        });
    });
}

async function ensureServer() {
    if (server?.listening) return server.address().port;
    if (startPromise) return startPromise;

    server = createServer();
    startPromise = new Promise((resolve, reject) => {
        const onError = error => {
            server.off('listening', onListening);
            startPromise = null;
            reject(error);
        };
        const onListening = () => {
            server.off('error', onError);
            server.unref();
            resolve(server.address().port);
        };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(0, '127.0.0.1');
    });
    return startPromise;
}

async function createFileStreamUrl(filePath) {
    const absolutePath = path.resolve(filePath);
    let id = streamIds.get(absolutePath);
    if (!id) {
        id = randomUUID();
        streamIds.set(absolutePath, id);
        streams.set(id, absolutePath);
    }

    const port = await ensureServer();
    return `http://127.0.0.1:${port}/${id}`;
}

module.exports = { createFileStreamUrl };
