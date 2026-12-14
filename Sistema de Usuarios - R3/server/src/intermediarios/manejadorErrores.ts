/**
 * Archivo: manejadorErrores.ts.
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: transformar fallos de Express, MySQL y validación en respuestas
 * públicas estables sin filtrar detalles sensibles.
 */
import type { Express, NextFunction, Request, Response } from 'express';
import { ApiError } from '../dominio/errores.js';

/** Registra el 404 y el manejador final después de todas las rutas. */
export function registrarManejadoresErrores(app: Express): void {
  app.use((_req, _res, next) => next(new ApiError(404, 'No se encontró este recurso.')));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ApiError) return res.status(error.status).json({ message: error.message, fields: error.fields });
    if (error instanceof SyntaxError) return res.status(400).json({ message: 'El cuerpo JSON no es válido.' });
    const typed = error as { code?: string; type?: string; message?: string };
    if (typed.type === 'entity.too.large') return res.status(413).json({ message: 'La solicitud supera el tamaño permitido.' });
    if (typed.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'No se pudo guardar la cuenta con esos datos. Revisá el correo y el usuario.', fields: { username: 'Revisá este identificador o elegí otro.', email: 'Revisá este correo o elegí otro.' } });
    const unavailable = ['ECONNREFUSED', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', 'ER_ACCESS_DENIED_ERROR', 'ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'];
    if (unavailable.includes(typed.code ?? '') || ['Pool is closed.', "Can't add new command when connection is in closed state"].includes(typed.message ?? '')) {
      return res.status(503).json({ message: 'El servicio de datos no está disponible. Volvé a intentarlo.' });
    }
    return res.status(500).json({ message: 'No se pudo completar la operación. Los cambios no se confirmaron.' });
  });
}
