import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { createStudentStore } from './students.mjs';

const cookieName = 'kia_session';
const digest = value => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));

export function createAuthMiddleware(env) {
  const loadStudents = createStudentStore(env);
  const secret = env.JWT_SECRET;
  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;
  const minutes = Number(env.JWT_EXPIRE_MINUTES || 60);
  const ttl = (Number.isFinite(minutes) && minutes > 0 ? minutes : 60) * 60;
  const attempts = new Map();
  const sign = payload => createHmac('sha256', secret).update(payload).digest('base64url');
  function session(req) {
    if (!secret) return null;
    const token = (req.headers.cookie || '').split(';').map(x => x.trim())
      .find(x => x.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    if (!token) return null;
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra || !equal(signature, sign(payload))) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return ['admin', 'student'].includes(data.role) && data.exp > Date.now() ? data : null;
    } catch { return null; }
  }
  return async (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    if (!['/api/login', '/api/logout', '/api/session', '/api/students', '/api/student'].includes(path)) return next();
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const cookie = (value, age) => {
      const secure = env.COOKIE_SECURE === 'true' ? '; Secure' : '';
      res.setHeader('Set-Cookie', cookieName + '=' + value + '; Path=/; HttpOnly; SameSite=Strict' + secure
        + (age === undefined ? '' : '; Max-Age=' + age));
    };
    if (path === '/api/students' || path === '/api/student') {
      if (req.method !== 'GET') return send(405, { error: 'Method not allowed.' });
      const role = session(req)?.role;
      if (!role) return send(401, { error: 'Please log in again.' });
      if ((path === '/api/students' && role !== 'admin') || (path === '/api/student' && role !== 'student')) {
        return send(403, { error: 'Access denied.' });
      }
      if (role === 'student' && !env.STUDENT_ID) {
        return send(404, { error: 'This student account has no linked student ID. Set STUDENT_ID on the server.' });
      }
      try {
        const students = await loadStudents();
        if (role === 'admin') return send(200, { students });
        const student = students.find(item => item.id === env.STUDENT_ID);
        return student ? send(200, { student }) : send(404, { error: 'Linked student ID was not found.' });
      } catch (error) {
        console.error('Student workbook load failed:', error.message);
        return send(503, { error: 'Unable to read the student workbook. Check the server logs and workbook path.' });
      }
    }
    if (path === '/api/session' && req.method === 'GET') {
      return send(200, { role: session(req)?.role || null });
    }
    if (req.method !== 'POST' || path === '/api/session') return send(405, { error: 'Method not allowed.' });
    const origin = req.headers.origin;
    if (origin) {
      try { if (new URL(origin).host !== req.headers.host) return send(403, { error: 'Invalid origin.' }); }
      catch { return send(403, { error: 'Invalid origin.' }); }
    }
    if (path === '/api/logout') {
      cookie('', 0);
      return send(200, { ok: true });
    }
    if (!secret || !adminEmail || !adminPassword) return send(503, { error: 'Admin login is not configured on the server.' });
    const ip = req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    for (const [key, item] of attempts) if (item.until <= now) attempts.delete(key);
    const entry = attempts.get(ip);
    if (entry && entry.count >= 10) return send(429, { error: 'Too many attempts. Try again in a minute.' });
    let body;
    try {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return send(413, { error: 'Request too large.' });
      }
      body = JSON.parse(raw);
    } catch { return send(400, { error: 'Invalid request.' }); }
    const id = typeof body?.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const studentEmail = env.STUDENT_EMAIL?.trim().toLowerCase() || '';
    const studentPassword = env.STUDENT_PASSWORD || '';
    let role = null;
    if (equal(id, adminEmail) && equal(password, adminPassword)) role = 'admin';
    else if (studentEmail && studentPassword && equal(id, studentEmail) && equal(password, studentPassword)) role = 'student';
    if (!role) {
      attempts.set(ip, { count: (entry?.count || 0) + 1, until: entry?.until || now + 60000 });
      return send(401, { error: 'Invalid email/username or password. Please try again.' });
    }
    attempts.delete(ip);
    const payload = Buffer.from(JSON.stringify({ role, exp: now + ttl * 1000 })).toString('base64url');
    cookie(payload + '.' + sign(payload), body.remember === true ? Math.floor(ttl) : undefined);
    return send(200, { role });
  };
}
