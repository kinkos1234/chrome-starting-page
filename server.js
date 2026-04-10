const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 1111;
const MAX_BODY_SIZE = 1 * 1024 * 1024; // 1MB

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
    '.mjs': 'text/javascript'
};

function readBody(req, res, callback) {
    let body = '';
    let size = 0;
    req.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_BODY_SIZE) {
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Request body too large' }));
            req.destroy();
            return;
        }
        body += chunk.toString();
    });
    req.on('end', () => {
        if (!res.writableEnded) callback(body);
    });
}

const server = http.createServer((req, res) => {
    // API: Bookmarks
    const bookmarksPath = path.join(__dirname, 'data', 'bookmarks.json');
    const defaultBookmarksPath = path.join(__dirname, 'data', 'bookmarks.default.json');

    if (req.url === '/api/bookmarks' && req.method === 'GET') {
        fs.readFile(bookmarksPath, 'utf8', (err, data) => {
            if (err) {
                if (err.code === 'ENOENT') {
                    // Start from default config for new repositories
                    fs.readFile(defaultBookmarksPath, 'utf8', (defaultErr, defaultData) => {
                        if (defaultErr) {
                            console.error('Error reading default bookmarks:', defaultErr);
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: 'Failed to read default bookmarks' }));
                        } else {
                            // Copy default to personal bookmarks.json
                            fs.writeFile(bookmarksPath, defaultData, (writeErr) => {
                                if (writeErr) console.error("Failed to copy default bookmarks", writeErr);
                            });
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(defaultData);
                        }
                    });
                } else {
                    console.error('Error reading bookmarks:', err);
                    res.writeHead(500, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Failed to read bookmarks' }));
                }
            } else {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(data);
            }
        });
        return;
    }

    if (req.url === '/api/bookmarks' && req.method === 'POST') {
        readBody(req, res, (body) => {
            try {
                const parsed = JSON.parse(body);
                if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                    throw new Error('Invalid data format');
                }

                fs.writeFile(bookmarksPath, JSON.stringify(parsed, null, 4), (err) => {
                    if (err) {
                        console.error('Error saving bookmarks:', err);
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Failed to save bookmarks' }));
                    } else {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true }));
                    }
                });
            } catch (e) {
                console.error('Invalid JSON posted:', e);
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid JSON' }));
            }
        });
        return;
    }

    // API: Notes
    if (req.url === '/api/notes') {
        const notesPath = path.join(__dirname, 'data', 'notes.json');

        if (req.method === 'GET') {
            fs.readFile(notesPath, 'utf8', (err, data) => {
                if (err) {
                    if (err.code === 'ENOENT') {
                        // Return default empty notes if file missing
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ notes: ["", "", "", "", "", "", "", "", "", "", "", ""] }));
                    } else {
                        console.error('Error reading notes:', err);
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Failed to read notes' }));
                    }
                } else {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(data);
                }
            });
            return;
        }

        if (req.method === 'POST') {
            readBody(req, res, (body) => {
                try {
                    const parsed = JSON.parse(body);
                    if (!parsed || !Array.isArray(parsed.notes)) {
                         throw new Error('Invalid data format');
                    }
                    
                    fs.writeFile(notesPath, JSON.stringify(parsed, null, 2), (err) => {
                        if (err) {
                            console.error('Error saving notes:', err);
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: 'Failed to save notes' }));
                        } else {
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: true }));
                        }
                    });
                } catch (e) {
                    console.error('Invalid JSON posted:', e);
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
    }

    // API: Todos
    if (req.url === '/api/todos') {
        const todosPath = path.join(__dirname, 'data', 'todos.json');

        if (req.method === 'GET') {
            fs.readFile(todosPath, 'utf8', (err, data) => {
                if (err) {
                    if (err.code === 'ENOENT') {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ todos: {} })); 
                    } else {
                        console.error('Error reading todos:', err);
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Failed to read todos' }));
                    }
                } else {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(data);
                }
            });
            return;
        }

        if (req.method === 'POST') {
            readBody(req, res, (body) => {
                try {
                    const parsed = JSON.parse(body);
                    if (!parsed || typeof parsed.todos !== 'object') {
                         throw new Error('Invalid data format');
                    }
                    
                    fs.writeFile(todosPath, JSON.stringify(parsed, null, 2), (err) => {
                        if (err) {
                            console.error('Error saving todos:', err);
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: 'Failed to save todos' }));
                        } else {
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: true }));
                        }
                    });
                } catch (e) {
                    console.error('Invalid JSON posted:', e);
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
    }

    // API: Comad Brain Stats (Neo4j proxy)
    if (req.url === '/api/comad/brain/stats' && req.method === 'GET') {
        const net = require('net');
        const NEO4J_BOLT_PORT = 7688;
        const NEO4J_HTTP_PORT = 7475; // Neo4j HTTP API

        // Use Neo4j HTTP API for stats
        const http2 = require('http');
        const statsReq = http2.request({
            hostname: '127.0.0.1',
            port: NEO4J_HTTP_PORT,
            path: '/db/neo4j/tx/commit',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Basic ' + Buffer.from('neo4j:knowledge2026').toString('base64')
            },
            timeout: 2000
        }, (statsRes) => {
            let body = '';
            statsRes.on('data', chunk => body += chunk);
            statsRes.on('end', () => {
                try {
                    const result = JSON.parse(body);
                    const row = result.results?.[0]?.data?.[0]?.row || [];
                    const recentResult = result.results?.[1]?.data || [];
                    const recent = recentResult.map(d => d.row?.[0]).filter(Boolean);
                    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                    res.end(JSON.stringify({
                        nodes: row[0] || 0,
                        relationships: row[1] || 0,
                        recent: recent
                    }));
                } catch (e) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ status: 'offline' }));
                }
            });
        });
        statsReq.on('error', () => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'offline' }));
        });
        statsReq.on('timeout', () => {
            statsReq.destroy();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'offline' }));
        });
        statsReq.write(JSON.stringify({
            statements: [
                { statement: "MATCH (n) WITH count(n) AS nodes MATCH ()-[r]->() RETURN nodes, count(r)" },
                { statement: "MATCH (n) WHERE n.name IS NOT NULL RETURN n.name ORDER BY n.created_at DESC LIMIT 5" }
            ]
        }));
        statsReq.end();
        return;
    }

    // API: Comad Brain Search
    if (req.url?.startsWith('/api/comad/brain/search') && req.method === 'GET') {
        const urlObj = new URL(req.url, 'http://localhost');
        const query = urlObj.searchParams.get('q') || '';
        if (!query) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ results: [] }));
            return;
        }

        const http2 = require('http');
        const searchReq = http2.request({
            hostname: '127.0.0.1',
            port: 7475,
            path: '/db/neo4j/tx/commit',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Basic ' + Buffer.from('neo4j:knowledge2026').toString('base64')
            },
            timeout: 2000
        }, (searchRes) => {
            let body = '';
            searchRes.on('data', chunk => body += chunk);
            searchRes.on('end', () => {
                try {
                    const result = JSON.parse(body);
                    const data = result.results?.[0]?.data || [];
                    const results = data.map(d => ({
                        name: d.row?.[0],
                        type: d.row?.[1],
                        url: d.row?.[2] || null
                    }));
                    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                    res.end(JSON.stringify({ results }));
                } catch (e) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ status: 'offline' }));
                }
            });
        });
        searchReq.on('error', () => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'offline' }));
        });
        searchReq.on('timeout', () => {
            searchReq.destroy();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'offline' }));
        });
        const safeQuery = query.replace(/['"\\]/g, '');
        searchReq.write(JSON.stringify({
            statements: [{
                statement: `MATCH (n) WHERE n.name IS NOT NULL AND toLower(n.name) CONTAINS toLower($q) RETURN n.name, labels(n)[0], n.url LIMIT 10`,
                parameters: { q: safeQuery }
            }]
        }));
        searchReq.end();
        return;
    }

    // API: Comad Ear Digest
    if (req.url === '/api/comad/ear/digest' && req.method === 'GET') {
        const digestDir = path.join(__dirname, '..', 'comad-world', 'ear', 'digests');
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
                // Extract titles from digest HTML (look for h3/h2/a tags)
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
        return;
    }

    // Static File Serving
    let filePath = path.join(__dirname, req.url);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(__dirname)) {
        res.writeHead(403, { 'Content-Type': 'text/html' });
        res.end('<h1>403 Forbidden</h1>', 'utf-8');
        return;
    }

    if (resolved === __dirname || resolved === __dirname + path.sep) {
        filePath = path.join(__dirname, 'index.html');
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end('Sorry, check with the site admin for error: ' + error.code + ' ..\n');
            }
        } else {
            res.writeHead(200, {
                'Content-Type': contentType,
                'Cache-Control': 'no-cache, no-store, must-revalidate'
            });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}/`);
});
