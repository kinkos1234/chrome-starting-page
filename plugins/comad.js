// plugins/comad.js — Comad-specific API routes (Neo4j brain + Ear digest)
//
// This file is optional. server.js will load it with try/catch and skip silently
// if it does not exist or if any required service is unavailable.
//
// Environment variables:
//   NEO4J_PASSWORD — Neo4j password (default: 'knowledge2026')

const http = require('http');
const fs = require('fs');
const path = require('path');

const NEO4J_HTTP_PORT = 7475;
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || 'knowledge2026';
const NEO4J_AUTH = 'Basic ' + Buffer.from('neo4j:' + NEO4J_PASSWORD).toString('base64');

function neo4jRequest(options, body, onSuccess, onOffline) {
    const req = http.request({
        hostname: '127.0.0.1',
        port: NEO4J_HTTP_PORT,
        path: '/db/neo4j/tx/commit',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': NEO4J_AUTH
        },
        timeout: 2000
    }, (neo4jRes) => {
        let data = '';
        neo4jRes.on('data', chunk => data += chunk);
        neo4jRes.on('end', () => {
            try {
                onSuccess(JSON.parse(data));
            } catch (e) {
                onOffline();
            }
        });
    });
    req.on('error', onOffline);
    req.on('timeout', () => { req.destroy(); onOffline(); });
    req.write(JSON.stringify(body));
    req.end();
}

function registerComadRoutes(req, res) {
    // /api/comad/brain/stats — Neo4j node/relationship counts + recent nodes
    if (req.url === '/api/comad/brain/stats' && req.method === 'GET') {
        neo4jRequest(
            {},
            {
                statements: [
                    { statement: "MATCH (n) WITH count(n) AS nodes MATCH ()-[r]->() RETURN nodes, count(r)" },
                    { statement: "MATCH (n) WHERE n.name IS NOT NULL RETURN n.name ORDER BY n.created_at DESC LIMIT 5" }
                ]
            },
            (result) => {
                const row = result.results?.[0]?.data?.[0]?.row || [];
                const recentResult = result.results?.[1]?.data || [];
                const recent = recentResult.map(d => d.row?.[0]).filter(Boolean);
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                res.end(JSON.stringify({
                    nodes: row[0] || 0,
                    relationships: row[1] || 0,
                    recent
                }));
            },
            () => {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'offline' }));
            }
        );
        return true;
    }

    // /api/comad/brain/search?q=... — Full-text search over Neo4j nodes
    if (req.url?.startsWith('/api/comad/brain/search') && req.method === 'GET') {
        const urlObj = new URL(req.url, 'http://localhost');
        const query = urlObj.searchParams.get('q') || '';
        if (!query) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ results: [] }));
            return true;
        }

        neo4jRequest(
            {},
            {
                statements: [{
                    statement: `MATCH (n) WHERE n.name IS NOT NULL AND toLower(n.name) CONTAINS toLower($q) RETURN n.name, labels(n)[0], n.url LIMIT 10`,
                    parameters: { q: query }
                }]
            },
            (result) => {
                const data = result.results?.[0]?.data || [];
                const results = data.map(d => ({
                    name: d.row?.[0],
                    type: d.row?.[1],
                    url: d.row?.[2] || null
                }));
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                res.end(JSON.stringify({ results }));
            },
            () => {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'offline' }));
            }
        );
        return true;
    }

    // /api/comad/ear/digest — Latest Ear digest items from comad-world
    if (req.url === '/api/comad/ear/digest' && req.method === 'GET') {
        const digestDir = path.join(__dirname, '..', '..', 'comad-world', 'ear', 'digests');
        fs.readdir(digestDir, (err, files) => {
            if (err) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'offline' }));
                return;
            }
            const htmlFiles = files.filter(f => f.endsWith('.html')).sort().reverse();
            if (htmlFiles.length === 0) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ items: [], date: 'No digests' }));
                return;
            }
            const latest = htmlFiles[0];
            const dateMatch = latest.match(/(\d{4}-\d{2}-\d{2})/);
            const date = dateMatch ? dateMatch[1] : latest;

            fs.readFile(path.join(digestDir, latest), 'utf8', (err2, html) => {
                if (err2) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ status: 'offline' }));
                    return;
                }
                const items = [];
                const titleRegex = /<(?:h[23]|a[^>]*href="([^"]*)"[^>]*)>([^<]+)<\//g;
                let match;
                while ((match = titleRegex.exec(html)) !== null && items.length < 5) {
                    const title = match[2].trim();
                    const url = match[1] || '#';
                    if (title.length > 5 && !title.includes('Digest') && !title.includes('digest')) {
                        items.push({ title, url });
                    }
                }
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                res.end(JSON.stringify({ items, date }));
            });
        });
        return true;
    }

    // Route not handled by this plugin
    return false;
}

module.exports = { registerComadRoutes };
