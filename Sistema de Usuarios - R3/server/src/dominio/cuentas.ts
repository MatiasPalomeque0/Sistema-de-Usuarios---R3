/**
 * Archivo: cuentas.ts
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: centralizar el tipo público de cuenta y las comprobaciones comunes.
 * Responsabilidad: transformar cuentas, validar identificadores, versiones y roles.
 * Relación: es utilizado por las rutas HTTP y el repositorio MySQL.
 */
import type { Request } from 'express';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { fail } from './errores.js';

export interface Account extends RowDataPacket {
  id: number; name: string; last_name: string | null; username: string | null; email: string;
  bio: string; role: 'user' | 'admin'; is_active: number; version: number; password_hash: string;
}

export function publicUser(user: Account) {
  return { id: user.id, name: user.name, lastName: user.last_name ?? '', username: user.username ?? '', email: user.email, bio: user.bio,
    role: user.role, isActive: Boolean(user.is_active), version: user.version, needsCompletion: !user.last_name || !user.username };
}

export async function account(connection: PoolConnection, id: number) {
  const [rows] = await connection.execute<Account[]>('SELECT * FROM users WHERE id=?', [id]);
  return rows[0];
}

export function idParam(request: Request) {
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return fail(400, 'Identificador inválido.');
  return id;
}

export function expectVersion(user: Account, value: unknown) {
  if (value !== user.version) fail(409, 'La cuenta cambió en otra sesión. Revisá la versión actual antes de guardar.');
}

export function requireAdmin(user: Account) {
  if (user.role !== 'admin') fail(403, 'No tenés permisos para realizar esta operación.');
}
