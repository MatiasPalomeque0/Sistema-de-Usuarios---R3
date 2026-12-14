/**
 * Archivo: diagnosticar-local.mjs.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Ejecuta una comprobación o tarea auxiliar reproducible del proyecto.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import mysql from 'mysql2/promise';
const c=await mysql.createConnection({host:'127.0.0.1',port:3308,user:'root',password:process.env.DB_PASSWORD,database:'sistema_usuarios_r3'});
const [[info]]=await c.query("SELECT DATABASE() AS db,@@port AS port,COUNT(*) AS total,SUM(username='matiasadmin') AS matches,SUM(username='matiasadmin' AND is_active=1) AS activeMatches FROM users");
const [connections]=await c.query("SELECT PROCESSLIST_DB AS db,PROCESSLIST_USER AS account FROM performance_schema.threads WHERE PROCESSLIST_USER='matias_r3'");
await c.end();console.log(JSON.stringify({info,connections}));



