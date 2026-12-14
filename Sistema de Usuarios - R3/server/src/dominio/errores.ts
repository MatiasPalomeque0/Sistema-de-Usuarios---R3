/**
 * Archivo: errores.ts.
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: centralizar errores HTTP y validaciones de cuerpos de solicitud.
 * Responsabilidad: convertir fallos previsibles en respuestas controladas sin
 * mezclar reglas de transporte con controladores de negocio.
 */
import type { Request } from 'express';
import type { Errors } from './validacion.js';

/** Error de dominio que conserva el código HTTP y los errores por campo. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Errors = {}) { super(message); }
}

/** Interrumpe el flujo actual con un error HTTP controlado. */
export function fail(status: number, message: string, fields: Errors = {}): never {
  throw new ApiError(status, message, fields);
}

/** Valida que el cuerpo sea un objeto y no contenga propiedades no permitidas. */
export function body(req: Request, allowed: string[]): Record<string, unknown> {
  if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object'
    || Object.keys(req.body).some((key) => !allowed.includes(key))) {
    fail(400, 'La solicitud contiene campos incompatibles.');
  }
  return req.body;
}

/** Convierte errores de validación por campo en una respuesta 400 uniforme. */
export function validate(errors: Errors): void {
  const fields = Object.fromEntries(Object.entries(errors).filter(([, error]) => error));
  if (Object.keys(fields).length) fail(400, 'Revisá los campos indicados.', fields);
}

