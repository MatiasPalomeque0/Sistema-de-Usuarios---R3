/**
 * Archivo: sesiones.ts
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: concentrar autenticación de solicitudes y transacciones seguras.
 * Responsabilidad: validar cookies, sesiones, límites de solicitudes y bloqueos MySQL.
 * Relación: conecta las rutas con la base de datos y seguridad.ts.
 */
import type { Request } from 'express';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../configuracion/baseDatos.js';
import { fail } from './errores.js';
import { COOKIE, digest, hashPassword, verifyPassword, verifySessionToken } from '../seguridad.js';
import { account, type Account } from './cuentas.js';

export function tokenFrom(request: Request): string {
  const cookie = request.header('Cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith(COOKIE + '='));
  return cookie?.slice(COOKIE.length + 1) ?? '';
}

export async function authenticate(connection: PoolConnection, request: Request): Promise<Account> {
  let id: number;
  try { id = verifySessionToken(tokenFrom(request)); } catch { return fail(401, 'Iniciá sesión para continuar.'); }
  const [sessions] = await connection.execute<RowDataPacket[]>('SELECT user_id FROM r3_sessions WHERE token_hash=? AND user_id=? AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP()', [digest(tokenFrom(request)), id]);
  if (!sessions.length) return fail(401, 'La sesión venció o se cerró. Volvé a ingresar.');
  const user = await account(connection, id);
  if (!user || !user.is_active) return fail(401, 'La sesión ya no está disponible.');
  return user;
}

export async function revoke(connection: PoolConnection, id: number) {
  await connection.execute('UPDATE r3_sessions SET revoked_at=UTC_TIMESTAMP() WHERE user_id=? AND revoked_at IS NULL', [id]);
}

export async function transaction<T>(apply: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection(); let lockAcquired = false;
  try {
    await connection.beginTransaction();
    const [[lock]] = await connection.query<RowDataPacket[]>("SELECT GET_LOCK('r3:account-transaction', 15) AS acquired");
    if (Number(lock.acquired) !== 1) return fail(503, 'No se pudo reservar la operación. Volvé a intentarlo.');
    lockAcquired = true; await connection.query('SELECT id FROM r3_guard WHERE id=1 FOR UPDATE');
    const result = await apply(connection); await connection.commit(); return result;
  } catch (error) { await connection.rollback(); throw error; }
  finally { if (lockAcquired) await connection.query("SELECT RELEASE_LOCK('r3:account-transaction')").catch(() => undefined); connection.release(); }
}

const attempts = new Map<string, { count: number; until: number }>();
export function resetTestLimits() { if (process.env.NODE_ENV === 'test') attempts.clear(); }
export function limit(request: Request, category: string, maximum: number, minutes: number) {
  const now = Date.now(); for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
  if (attempts.size > 10000) return fail(429, 'Esperá unos minutos antes de volver a intentarlo.');
  const key = category + ':' + request.ip; const value = attempts.get(key) ?? { count: 0, until: now + minutes * 60_000 };
  value.count++; attempts.set(key, value); if (value.count > maximum) fail(429, 'Demasiados intentos. Intentá nuevamente más tarde.');
}

let hashing = 0;
export async function passwordWork<T>(work: () => Promise<T>) {
  if (hashing >= 2) return fail(503, 'Hay varias solicitudes en curso. Volvé a intentar en unos segundos.');
  hashing++; try { return await work(); } finally { hashing--; }
}

export { digest, hashPassword, verifyPassword };
