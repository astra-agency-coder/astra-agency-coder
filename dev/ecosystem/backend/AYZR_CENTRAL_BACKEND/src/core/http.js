'use strict';
/**
 * HTTP core: توجيه، جسم، رؤوس أمان، CORS مقيّد، استجابات موحدة، ترقيم من الخادم، CSV.
 * كل البوابات (user/analyst/staff/admin) تعبر من هنا — سياسات موحدة.
 */
'use strict';

const cfg = require('../config');

const SECURITY_HEADERS = (res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cache-Control', 'no-store');
};

function json(res, status, body, extraHeaders) {
  const buf = Buffer.from(JSON.stringify(body));
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, ...(extraHeaders || {}) };
  res.writeHead(status, headers);
  res.end(buf);
  return true;
}
const ok = (res, body) => json(res, 200, body);
const fail = (res, status, message, extra) => json(res, status, { message, ...(extra || {}) });

function readBody(req, maxLen = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let data = ''; let size = 0;
    req.on('data', c => { size += c.length; if (size > maxLen) { reject(new Error('body_too_large')); req.destroy(); } else data += c; });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
    req.on('error', reject);
  });
}
function readRawBody(req, maxLen = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > maxLen) { reject(new Error('body_too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {}; const h = req.headers.cookie || '';
  for (const part of h.split(';')) { const i = part.indexOf('='); if (i >= 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}

function clientIp(req) { return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || ''; }

function paginate(list, q, defaultSize = 20, max = 100) {
  const page = Math.max(1, parseInt(q.get('page') || '1', 10));
  const pageSize = Math.min(max, Math.max(1, parseInt(q.get('page_size') || q.get('pageSize') || String(defaultSize), 10)));
  return { items: list.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: list.length, totalPages: Math.max(1, Math.ceil(list.length / pageSize)) };
}

function csvResponse(res, filename, headers, rows) {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const body = '\uFEFF' + [headers.join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"` });
  res.end(body);
}

// CORS: أصول مسموحة فقط (إعدادات) — لا wildcard مع credentials
function cors(req, res) {
  const origin = req.headers.origin || '';
  const allow = String(process.env.CORS_ORIGINS || cfg.ADMIN_DOMAIN_LIST || '').split(',').map(s => s.trim()).filter(Boolean);
  if (origin && allow.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Request-Id,X-Device-Id',
      'Access-Control-Max-Age': '600',
    });
    res.end();
    return true;
  }
  return false;
}

module.exports = { SECURITY_HEADERS, json, ok, fail, readBody, readRawBody, parseCookies, clientIp, paginate, csvResponse, cors };
