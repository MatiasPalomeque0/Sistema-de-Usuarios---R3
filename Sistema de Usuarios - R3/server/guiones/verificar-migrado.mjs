/**
 * Archivo: verificar-migrado.mjs.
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
const query='SELECT id,name,email,password_hash,created_at FROM users ORDER BY id';
const [a]=await original.query(query),[b]=await copy.query(query);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
if(hash(a)!==hash(b))throw Error('Cambió información histórica');
const [pending]=await copy.query("SELECT COUNT(*) AS total FROM users WHERE username IS NULL AND last_name IS NULL AND role='user' AND is_active=1");
if(pending[0].total!==a.length)throw Error('La migración no conservó campos pendientes');
const [schema]=await copy.query("SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION");
writeFileSync(process.env.R3_EVIDENCE+'/migracion-aislada.json',JSON.stringify({rows:a.length,historicalValuesIdentical:true,pendingProfiles:pending[0].total,schema},null,2));
await original.end();await copy.end();console.log('Migración aislada conserva todos los valores e identificadores originales.');



