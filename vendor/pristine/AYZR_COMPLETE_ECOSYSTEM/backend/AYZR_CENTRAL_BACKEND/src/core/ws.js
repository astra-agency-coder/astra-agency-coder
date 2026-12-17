'use strict';
/**
 * قناة حية WebSocket (RFC-6455) — تنفيذ أصلي بلا اعتماديات.
 * بروتوكول الرسائل: JSON {event, payload} — نفس أسماء أحداث تطبيقَي User/Analyst:
 * recommendation:new | recommendation:update | chat:vip:message | chat:ticket:message | market:session | news:upcoming | stats:platform | notification:new
 * الغرف: 'traders' (الكل)، 'vip' (مشتركو VIP)، 'user:<id>'، 'analyst:<id>'، 'staff'.
 */
'use strict';

const crypto = require('crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const clients = new Set(); // {socket, accountId, role, rooms:Set}

function acceptKey(key) { return crypto.createHash('sha1').update(key + GUID).digest('base64'); }

function handshake(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return false; }
  socket.write('HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  socket.setNoDelay(true);
  const client = { socket, accountId: null, role: null, rooms: new Set(['traders']) };
  clients.add(client);
  let buf = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      const frame = decodeFrame(buf);
      if (!frame) break;
      buf = buf.slice(frame.total);
      if (frame.opcode === 0x8) { socket.end(); break; }          // close
      if (frame.opcode === 0x9) { socket.write(encodeFrame(frame.payload, 0xA)); continue; } // ping → pong
      if (frame.opcode === 0x1) handleClientMessage(client, frame.payload.toString('utf8'));
    }
  });
  const kill = () => clients.delete(client);
  socket.on('close', kill); socket.on('error', kill);
  return true;
}

function handleClientMessage(client, text) {
  try {
    const msg = JSON.parse(text);
    if (msg.type === 'join' && typeof msg.room === 'string') {
      const room = msg.room;
      // غرف حساسة تتطلب صلاحية فعلية
      if (room === 'vip' && !['analyst', 'owner', 'staff'].includes(client.role) && !(client.accountId && client.isVip)) return;
      if (room.startsWith('analyst:') && client.role !== 'analyst' && client.role !== 'owner') return;
      if (room === 'staff' && !['staff', 'owner'].includes(client.role)) return;
      if (room.startsWith('user:')) {
        const id = room.slice(5);
        if (client.accountId !== id && !['staff', 'owner'].includes(client.role)) return;
      }
      client.rooms.add(room);
    } else if (msg.type === 'auth' && typeof msg.token === 'string') {
      // توثيق اختياري بعد الاتصال (Access Token) لتفتح غرف VIP/الشخصية
      const { verifyAccessToken } = require('./crypto');
      const p = verifyAccessToken(msg.token);
      if (p) { client.accountId = p.sub; client.role = p.role; client.rooms.add(`user:${p.sub}`); }
    }
  } catch { }
}

function decodeFrame(buf) {
  if (buf.length < 2) return null;
  const fin = (buf[0] & 0x80) !== 0;
  const opcode = buf[0] & 0x0f;
  const masked = (buf[1] & 0x80) !== 0;
  let len = buf[1] & 0x7f, offset = 2;
  if (len === 126) { if (buf.length < 4) return null; len = buf.readUInt16BE(2); offset = 4; }
  else if (len === 127) { if (buf.length < 10) return null; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
  const maskLen = masked ? 4 : 0;
  if (buf.length < offset + maskLen + len) return null;
  let payload = buf.slice(offset + maskLen, offset + maskLen + len);
  if (masked) {
    const mask = buf.slice(offset, offset + 4);
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
  }
  return { opcode, fin, payload, total: offset + maskLen + len };
}

function encodeFrame(payload, opcode = 0x1) {
  const len = payload.length;
  let header;
  if (len < 126) header = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([header, payload]);
}

function sendTo(client, event, payload) {
  try { client.socket.write(encodeFrame(Buffer.from(JSON.stringify({ event, payload })))); } catch { }
}

// لغة كل اتصال: تُحل من لغة الحساب بعد التوثيق (المصدر: users.language) — الافتراضي عربي
let languageResolver = null;
function setLanguageResolver(fn) { languageResolver = fn; }
function clientLang(client) {
  const l = client.accountId && languageResolver ? languageResolver(client.accountId) : null;
  return ['ar', 'en', 'tr'].includes(l) ? l : 'ar';
}

/**
 * بث حدث محلي: buildPayload(lang, client) يبني حمولة اللغة المطلوبة — كل مستقبل يصله بلغة حسابه
 * (المواصفة: المستخدم يستلم المحتوى بلغته حتى عبر WebSocket). fallback للاتصالات غير الموثقة: عربي + خريطة i18n.
 */
function broadcastLocalized(event, buildPayload, { room = 'traders', filterFn, includeI18nMap = false } = {}) {
  for (const c of clients) {
    if (!c.rooms.has(room)) continue;
    if (filterFn && !filterFn(c)) continue;
    const lang = clientLang(c);
    const payload = buildPayload(lang, c);
    if (includeI18nMap && buildPayload.i18n) payload.i18n = buildPayload.i18n;
    sendTo(c, event, payload);
  }
}
/** إرسال محلي لمستخدم محدد بلغة حسابه (رسائل VIP). */
function sendToUserLocalized(accountId, event, buildPayload, { room = null } = {}) {
  for (const c of clients) {
    if (c.accountId !== accountId) continue;
    if (room && !c.rooms.has(room)) continue;
    sendTo(c, event, buildPayload(clientLang(c), c));
  }
}

/** بث حدث لغرفة/غرف مع فلتر اختياري على الحساب. */
function broadcast(event, payload, { room = 'traders', filterFn } = {}) {
  for (const c of clients) {
    if (!c.rooms.has(room)) continue;
    if (filterFn && !filterFn(c)) continue;
    sendTo(c, event, payload);
  }
}
function attachIdentity(clientRef, accountId, role, isVip) { if (clientRef) { clientRef.accountId = accountId; clientRef.role = role; clientRef.isVip = !!isVip; } }
function stats() { return { connected: clients.size }; }

module.exports = { handshake, broadcast, sendTo, attachIdentity, stats, clients, setLanguageResolver, broadcastLocalized, sendToUserLocalized, clientLang };
