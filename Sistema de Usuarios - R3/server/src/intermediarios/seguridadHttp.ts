/**
 * Archivo: seguridadHttp.ts.
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: instalar CORS, cabeceras de seguridad, validación de origen y
 * el parser JSON antes de registrar las rutas de la API.
 */
import express, { type Express } from 'express';
import cors from 'cors';
import { env } from '../configuracion/entorno.js';
import { ApiError } from '../dominio/errores.js';

/** Conserva el orden original de los intermediarios HTTP de la aplicación. */
export function configurarSeguridadHttp(app: Express): void {
  app.disable('x-powered-by');
  app.use(cors({ origin: env.clientOrigin, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'] }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cache-Control', 'no-store');
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
      if (req.header('Origin') !== env.clientOrigin || req.header('X-R3-Request') !== '1') {
        return next(new ApiError(403, 'Solicitud no autorizada desde este origen.'));
      }
      if (!req.is('application/json')) return next(new ApiError(415, 'La solicitud debe usar JSON.'));
    }
    return next();
  });
  app.use(express.json({ limit: '20kb', strict: true }));
}
