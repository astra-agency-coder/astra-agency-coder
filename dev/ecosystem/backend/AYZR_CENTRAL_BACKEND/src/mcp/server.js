'use strict';
/**
 * AYZR MCP Server — أمر التنفيذ قسم 16: بروتوكول فعلي (JSON-RPC 2.0) لا جداول Tokens فقط.
 * النمطان: stdio (معيار MCP) + HTTP POST (token auth + rate limit).
 * الأدوات: golddata.price · golddata.candles · golddata.levels · golddata.context — بيانات حقيقية.
 * لا يكشف للمستخدم النهائي تفاصيل المزودين (يظهر source عام فقط).
 * التشغيل: node src/mcp/server.js --stdio   |   --http 8960  (AYZR_MCP_TOKEN مطلوب في HTTP)
 */
'use strict';

const golddata = require('../modules/golddata/service');

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'ayzr-gold-mcp', version: '1.0.0' };

const TOOLS = [
  {
    name: 'golddata_price',
    description: 'Current real XAUUSD spot price with data freshness (no seeded/mocked prices).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'golddata_candles',
    description: 'Real XAUUSD daily candles (last N days, max 90).',
    inputSchema: { type: 'object', properties: { days: { type: 'number', minimum: 5, maximum: 90, default: 30 } }, additionalProperties: false },
  },
  {
    name: 'golddata_levels',
    description: 'Technical levels computed from real candles (SMA20/50, 14d support/resistance).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'golddata_context',
    description: 'Market context bundle for analysis (spot + indicators + freshness). Honest unavailable state.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

async function callTool(name, args) {
  switch (name) {
    case 'golddata_price': {
      const d = await golddata.getRealData({});
      if (!d.spot) return { content: [{ type: 'text', text: JSON.stringify({ available: false, errors: d.errors }) }] };
      return { content: [{ type: 'text', text: JSON.stringify({ available: true, symbol: 'XAUUSD', price: d.spot.price, change: d.spot.change, freshness: d.spot.freshness, source: 'market_feed' }) }] };
    }
    case 'golddata_candles': {
      const days = Math.max(5, Math.min(90, parseInt(args?.days, 10) || 30));
      const d = await golddata.getRealData({ candlesDays: days });
      return { content: [{ type: 'text', text: JSON.stringify({ available: d.candles.length > 0, count: d.candles.length, candles: d.candles.slice(-days), freshness: d.candleFreshness || null }) }] };
    }
    case 'golddata_levels': {
      const d = await golddata.getRealData({});
      return { content: [{ type: 'text', text: JSON.stringify({ available: d.candles.length > 0, indicators: d.indicators }) }] };
    }
    case 'golddata_context': {
      const c = await golddata.getAnalysisContext();
      if (!c.available) return { content: [{ type: 'text', text: JSON.stringify({ available: false, reason: c.reason }) }] };
      return { content: [{ type: 'text', text: JSON.stringify({ available: true, spot: c.spot, indicators: c.indicators, dataFreshness: c.dataFreshness, quality: c.quality }) }] };
    }
    default:
      throw new Error('unknown_tool: ' + name);
  }
}

/** معالجة رسالة JSON-RPC واحدة — يعيد نص الاستجابة أو null (للإشعارات). */
async function handleMessage(msg) {
  let req;
  try { req = JSON.parse(msg); } catch {
    return JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  const id = req.id ?? null;
  try {
    if (req.method === 'initialize') {
      return JSON.stringify({ jsonrpc: '2.0', id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO } });
    }
    if (req.method === 'ping') return JSON.stringify({ jsonrpc: '2.0', id, result: {} });
    if (req.method === 'tools/list') {
      return JSON.stringify({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    }
    if (req.method === 'tools/call') {
      const name = req.params?.name;
      if (!TOOLS.some(t => t.name === name)) {
        return JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool: ' + name } });
      }
      const result = await callTool(name, req.params?.arguments || {});
      return JSON.stringify({ jsonrpc: '2.0', id, result });
    }
    return JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + req.method } });
  } catch (e) {
    return JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Server error: ' + e.message } });
  }
}

async function main() {
  const mode = process.argv.includes('--http') ? 'http' : 'stdio';
  golddata.bind(null, null);
  if (mode === 'stdio') {
    process.stdin.setEncoding('utf8');
    let buf = '';
    process.stdin.on('data', async (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line) continue;
        const out = await handleMessage(line);
        if (out) process.stdout.write(out + '\n');
      }
    });
    process.stderr.write('[ayzr-mcp] stdio server ready — tools: ' + TOOLS.map(t => t.name).join(', ') + '\n');
  } else {
    const http = require('http');
    const port = parseInt(process.argv[process.argv.indexOf('--http') + 1], 10) || 8960;
    const token = process.env.AYZR_MCP_TOKEN;
    const hits = new Map();
    const server = http.createServer(async (req, res) => {
      if (req.url !== '/mcp' || req.method !== 'POST') { res.writeHead(404); return res.end(); }
      if (!token) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'AYZR_MCP_TOKEN not configured' })); }
      if (req.headers['x-mcp-token'] !== token) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'invalid_token' })); }
      const ip = req.socket.remoteAddress || '?';
      const n = (hits.get(ip) || 0) + 1;
      hits.set(ip, n);
      if (n > 120) { res.writeHead(429, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'rate_limited' })); }
      let body = '';
      req.on('data', c => (body += c));
      req.on('end', async () => {
        const out = await handleMessage(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(out);
      });
    });
    server.listen(port, () => process.stderr.write(`[ayzr-mcp] http server on :${port}/mcp (token auth + rate limit)\n`));
  }
}

if (require.main === module) main();
module.exports = { handleMessage, TOOLS, SERVER_INFO };
