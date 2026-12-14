/**
 * Archivo: entorno.ts.
 * Proyecto: server.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import 'dotenv/config';
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');
export const env = {
  port: Number(process.env.PORT ?? 4100),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5207',
  db: { host: process.env.DB_HOST ?? '127.0.0.1', port: Number(process.env.DB_PORT ?? 3308), user: process.env.DB_USER ?? '', password: process.env.DB_PASSWORD ?? '', database: process.env.DB_NAME ?? 'sistema_usuarios_r3' },
  jwtSecret,
};

