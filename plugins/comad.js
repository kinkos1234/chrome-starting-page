// plugins/comad.js — Comad-specific API routes (Neo4j brain + Ear digest + cron status)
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

// Cron catalog — mirrors comad-world/docs/cron-catalog.md
const CRON_CATALOG_PATH = path.join(__dirname, '..', 'data', 'comad-crons.json');
const COMAD_WORLD_ROOT = path.join(__dirname, '..', '..', 'comad-world');
const LOG_TAIL_BYTES = 1024 * 200; // read last 200KB of log files for grep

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
                const titleRegex = /<a[^>]*href="([^"]*)"[^>]*class="article-title"[^>]*>([^<]+)<\//g;
                let match;
                while ((match = titleRegex.exec(html)) !== null && items.length < 5) {
                    items.push({ title: match[2].trim(), url: match[1] || '#' });
                }
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                res.end(JSON.stringify({ items, date }));
            });
        });
        return true;
    }

    // /api/comad/cron/status?date=YYYY-MM-DD — Per-cron execution status
    if (req.url?.startsWith('/api/comad/cron/status') && req.method === 'GET') {
        const urlObj = new URL(req.url, 'http://localhost');
        const dateStr = urlObj.searchParams.get('date') || todayStr();

        let catalog;
        try {
            catalog = JSON.parse(fs.readFileSync(CRON_CATALOG_PATH, 'utf8'));
        } catch (e) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'catalog_unreadable', detail: e.message }));
            return true;
        }

        const weekday = new Date(dateStr + 'T00:00:00').getDay(); // 0=Sun, 1=Mon, ...
        const now = new Date();
        const isToday = dateStr === todayStr();
        const isFuture = new Date(dateStr + 'T23:59:59') > now && !isToday;

        const results = [];
        let remaining = catalog.crons.length;
        if (remaining === 0) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ date: dateStr, weekday, crons: [] }));
            return true;
        }

        catalog.crons.forEach((cron, idx) => {
            const scheduled = cron.weekday === 'daily' || (cron.weekday === 'monday' && weekday === 1);
            if (!scheduled) {
                results[idx] = { ...cron, status: 'not_scheduled' };
                if (--remaining === 0) send();
                return;
            }
            if (isFuture) {
                results[idx] = { ...cron, status: 'future' };
                if (--remaining === 0) send();
                return;
            }
            // Today: if current time is before scheduled time → pending
            if (isToday) {
                const [h, m] = cron.time.split(':').map(Number);
                const scheduledAt = new Date();
                scheduledAt.setHours(h, m, 0, 0);
                if (now < scheduledAt) {
                    results[idx] = { ...cron, status: 'pending' };
                    if (--remaining === 0) send();
                    return;
                }
            }
            // Past scheduled time (or past date) — check evidence
            checkCronEvidence(cron, dateStr, (status) => {
                results[idx] = { ...cron, status };
                if (--remaining === 0) send();
            });
        });

        function send() {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify({ date: dateStr, weekday, crons: results }));
        }
        return true;
    }

    // /api/comad/projects — Project list from Claude memory (SoT: memory/project_*.md frontmatter)
    if (req.url === '/api/comad/projects' && req.method === 'GET') {
        fs.readdir(MEMORY_DIR, (err, files) => {
            if (err) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'offline' }));
                return;
            }
            const projects = files
                .filter(f => f.startsWith('project_') && f.endsWith('.md'))
                .map(f => parseProjectMemory(path.join(MEMORY_DIR, f), f))
                .filter(Boolean);
            const order = { live: 0, active: 1, ongoing: 2, paused: 3, done: 4 };
            projects.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || b.mtime - a.mtime);
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify({ projects }));
        });
        return true;
    }

    // Route not handled by this plugin
    return false;
}

// ── Project list helpers ──

const MEMORY_DIR = path.join(
    process.env.HOME || '',
    '.claude', 'projects', '-Users-jhkim--claude', 'memory'
);

function parseProjectMemory(fullPath, filename) {
    try {
        const text = fs.readFileSync(fullPath, 'utf8');
        const stat = fs.statSync(fullPath);
        const fm = text.match(/^---\n([\s\S]*?)\n---/);
        const head = fm ? fm[1] : '';
        const desc = head.match(/^description:\s*"?(.*?)"?\s*$/m);
        const status = head.match(/^\s*status:\s*(\S+)/m);
        const url = head.match(/^\s*url:\s*(\S+)/m);
        return {
            id: filename.replace(/^project_/, '').replace(/\.md$/, ''),
            description: desc ? desc[1] : '',
            status: status ? status[1] : 'unknown',
            url: url ? url[1] : null,
            mtime: stat.mtimeMs
        };
    } catch (e) {
        return null;
    }
}

// ── Cron status helpers ──

function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function prevDayStr(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function checkCronEvidence(cron, dateStr, callback) {
    const check = cron.check;

    if (check.type === 'file') {
        const filePath = path.join(COMAD_WORLD_ROOT, check.file.replace('{DATE}', dateStr));
        fs.stat(filePath, (err) => callback(err ? 'missing' : 'success'));
        return;
    }

    if (check.type === 'file_prev_day') {
        const filePath = path.join(COMAD_WORLD_ROOT, check.file.replace('{PREV}', prevDayStr(dateStr)));
        fs.stat(filePath, (err) => callback(err ? 'missing' : 'success'));
        return;
    }

    if (check.type === 'log_grep') {
        const logPath = path.join(COMAD_WORLD_ROOT, check.log);
        const pattern = check.pattern.replace('{DATE}', dateStr);
        grepLogTail(logPath, pattern, dateStr, callback);
        return;
    }

    if (check.type === 'file_mtime_on_date') {
        const filePath = path.join(COMAD_WORLD_ROOT, check.file);
        fs.stat(filePath, (err, stat) => {
            if (err) return callback('missing');
            const mtimeDate = stat.mtime.toISOString().slice(0, 10);
            const userTargetDate = new Date(dateStr + 'T00:00:00').toISOString().slice(0, 10);
            // Compare in local timezone instead to avoid TZ skew
            const localMtime = localDateStr(stat.mtime);
            callback(localMtime === dateStr ? 'success' : 'missing');
        });
        return;
    }

    callback('unknown');
}

function localDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

// Read last LOG_TAIL_BYTES of a log file and search for `pattern`.
// Status: success (pattern + no ERROR nearby), error (pattern + ERROR nearby), missing (no pattern).
function grepLogTail(logPath, pattern, dateStr, callback) {
    fs.stat(logPath, (statErr, stat) => {
        if (statErr) return callback('missing');
        const start = Math.max(0, stat.size - LOG_TAIL_BYTES);
        const stream = fs.createReadStream(logPath, { start, encoding: 'utf8' });
        let data = '';
        stream.on('data', (chunk) => { data += chunk; });
        stream.on('error', () => callback('missing'));
        stream.on('end', () => {
            const idx = data.indexOf(pattern);
            if (idx === -1) return callback('missing');
            const window = data.substring(idx, idx + 4000);
            // Note: ✗ (U+2717) is used by shell scripts for "no results" success path,
            // so it's not treated as an error.
            const hasError = /\bERROR\b|\bFATAL\b|\[ERR\]|Traceback/i.test(window);
            callback(hasError ? 'error' : 'success');
        });
    });
}

module.exports = { registerComadRoutes };
