import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// Security headers friendly to AI Studio iframe
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function isValidUsername(u: unknown): u is string {
  return typeof u === 'string' && /^[a-zA-Z0-9_]{3,32}$/.test(u.trim());
}

function isValidPassword(p: unknown): p is string {
  return typeof p === 'string' && p.length >= 6 && p.length <= 128;
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(24).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

function signSessionToken(payload: { playerId: string; usernameLower: string; displayUsername: string }): string {
  const data = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): { playerId: string; usernameLower: string; displayUsername: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    if (typeof parsed.playerId !== 'string' || typeof parsed.usernameLower !== 'string') return null;
    return {
      playerId: parsed.playerId,
      usernameLower: parsed.usernameLower,
      displayUsername: typeof parsed.displayUsername === 'string' ? parsed.displayUsername : parsed.usernameLower,
    };
  } catch {
    return null;
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Stateless password hashing for player registration (scrypt + random salt)
app.post('/api/auth/prepare-registration', (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (!isValidUsername(username)) {
    res.status(400).json({
      error: 'Tên đăng nhập gồm 3–32 ký tự, chỉ dùng chữ không dấu, số và dấu gạch dưới (_).',
    });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({
      error: 'Mật khẩu cần tối thiểu 6 ký tự và tối đa 128 ký tự.',
    });
    return;
  }
  const cleanDisplay = username.trim();
  const usernameLower = cleanDisplay.toLowerCase();
  const playerId = `pl_${crypto.randomBytes(18).toString('hex')}`;
  const { hash, salt } = hashPassword(password);
  const sessionToken = signSessionToken({
    playerId,
    usernameLower,
    displayUsername: cleanDisplay,
  });
  res.json({
    usernameLower,
    displayUsername: cleanDisplay,
    playerId,
    passwordHash: hash,
    passwordSalt: salt,
    sessionToken,
  });
});

// Constant-time password verification for player sign-in
app.post('/api/auth/verify-password', (req: Request, res: Response) => {
  const { username, password, storedHash, storedSalt, playerId, displayUsername } = req.body ?? {};
  if (!isValidUsername(username) || !isValidPassword(password)) {
    res.status(400).json({ error: 'Thông tin đăng nhập không hợp lệ.' });
    return;
  }
  if (
    typeof storedHash !== 'string' ||
    typeof storedSalt !== 'string' ||
    typeof playerId !== 'string' ||
    storedHash.length < 32 ||
    storedSalt.length < 16
  ) {
    res.status(400).json({ error: 'Không thể xác thực tài khoản.' });
    return;
  }
  const { hash: candidate } = hashPassword(password, storedSalt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    return;
  }
  const usernameLower = username.trim().toLowerCase();
  const sessionToken = signSessionToken({
    playerId,
    usernameLower,
    displayUsername: typeof displayUsername === 'string' ? displayUsername : username.trim(),
  });
  res.json({ verified: true, sessionToken });
});

// Verify HMAC session token in memory
app.post('/api/auth/verify-session', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ valid: false });
    return;
  }
  const parsed = verifySessionToken(token);
  if (!parsed) {
    res.status(401).json({ valid: false });
    return;
  }
  res.json({ valid: true, session: parsed });
});

// Cryptographically random artist stat roller helper (returns raw numbers; only Admin writes to Firestore)
app.post('/api/stats/preview-roll', (_req: Request, res: Response) => {
  const rollRange = (min: number, max: number) => min + crypto.randomInt(0, max - min + 1);
  const beauty = rollRange(45, 100);
  const vocal = rollRange(35, 100);
  const dance = rollRange(35, 100);
  const acting = rollRange(35, 100);
  const charisma = rollRange(40, 100);
  const initialPopularity = rollRange(10, 95);
  const luck = rollRange(20, 100);
  const resources = rollRange(20, 100);
  const totalScore = beauty + vocal + dance + acting + charisma + initialPopularity + luck + resources;
  const tier =
    totalScore >= 640 ? 'S' : totalScore >= 560 ? 'A' : totalScore >= 480 ? 'B' : totalScore >= 400 ? 'C' : 'R';
  const code = `LT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  res.json({
    rollCode: code,
    beauty,
    vocal,
    dance,
    acting,
    charisma,
    initialPopularity,
    luck,
    resources,
    totalScore,
    tier,
  });
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const srcAssets = path.resolve(distPath, 'src/assets');
    if (fs.existsSync(srcAssets)) {
      app.use('/src/assets', express.static(srcAssets));
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start();
