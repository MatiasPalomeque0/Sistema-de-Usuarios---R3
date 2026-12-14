/**
 * Archivo: sembrarNavegador.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Verifica el comportamiento del módulo mediante pruebas automatizadas.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import {pool} from '../src/configuracion/baseDatos.js';
import {hashPassword} from '../src/seguridad.js';
if(process.env.DB_PORT!=='3318'||process.env.DB_NAME!=='r3_test')throw Error('Solo base aislada');
await pool.query('DELETE FROM r3_sessions');await pool.query('DELETE FROM r3_audit');await pool.query('DELETE FROM users');
const hash=await hashPassword('Una frase sintética válida 2026');
await pool.execute("INSERT INTO users(name,last_name,username,email,password_hash,role) VALUES('Admin','Prueba','admin.test','admin@example.test',?,'admin'),('Usuario','Prueba','user.test','user@example.test',?,'user')",[hash,hash]);
await pool.end();



