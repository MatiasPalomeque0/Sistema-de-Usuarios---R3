/**
 * Archivo: servidor.ts.
 * Proyecto: server.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { app } from './aplicacion.js';
import { env } from './configuracion/entorno.js';
app.listen(env.port, '127.0.0.1', () => console.log('R3 local disponible en el puerto ' + env.port));

