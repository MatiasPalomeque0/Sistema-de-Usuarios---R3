/**
 * Archivo: verificar-restauracion.mjs.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Ejecuta una comprobación o tarea auxiliar reproducible del proyecto.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import mysql from 'mysql2/promise';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const original=await mysql.createConnection({host:'127.0.0.1',port:3308,user:'root',password:process.env.R3_ROOT,database:'sistema_usuarios_r3'});
const copy=await mysql.createConnection({host:'127.0.0.1',port:3318,user:'root',database:'r3_restore'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const [a]=await original.query('SELECT * FROM users ORDER BY id');
const [b]=await copy.query('SELECT * FROM users ORDER BY id');
if(hash(a)!==hash(b))throw Error('La restauración difiere del original');
const [schema]=await copy.query('SHOW CREATE TABLE users');
const [columns]=await original.query("SELECT COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION");
writeFileSync(process.env.R3_EVIDENCE+'/restauracion.json',JSON.stringify({rows:a.length,contentsIdentical:true,sha256:hash(a),schema,columns},null,2));
await copy.query('CREATE TABLE IF NOT EXISTS r3_test.users LIKE r3_restore.users');
await original.end();await copy.end();
console.log('Restauración idéntica. Esquema y comprobante guardados sin datos personales.');



