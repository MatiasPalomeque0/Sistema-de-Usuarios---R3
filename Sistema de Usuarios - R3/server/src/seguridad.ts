/**
 * Archivo: security.ts
 * Proyecto: R3 local.
 * Propósito: hashing compatible, JWT, cookies y controles de origen.
 */
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from './configuracion/entorno.js';
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }, (error, result) => error ? reject(error) : resolve(result)));
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt);
  return 'scrypt$131072$8$1$' + salt + '$' + hash.toString('hex');
}
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  if (encoded.startsWith('$2')) return bcrypt.compare(password, encoded);
  const parts = encoded.split('$');
  if (parts.length !== 6 || parts.slice(0,4).join('$') !== 'scrypt$131072$8$1' || !/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{128}$/.test(parts[5])) return false;
  const hash = await derive(password, parts[4]);
  return timingSafeEqual(hash, Buffer.from(parts[5], 'hex'));
}
export const COOKIE = 'r3_local_session';
export function createSessionToken(userId: number) {
  return jwt.sign({}, env.jwtSecret, { algorithm: 'HS256', subject: String(userId), jwtid: randomBytes(32).toString('hex'), issuer: 'r3-local', audience: 'r3-local-client', expiresIn: '2h' });
}
export function verifySessionToken(token: string): number {
  const value = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'], issuer: 'r3-local', audience: 'r3-local-client' });
  if (typeof value === 'string' || !value.jti || typeof value.sub !== 'string' || !Number.isSafeInteger(Number(value.sub)) || Number(value.sub) <= 0) throw new Error('Sesión inválida');
  return Number(value.sub);
}

