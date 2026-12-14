/**
 * Archivo: comprobar-preservacion.mjs.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Ejecuta una comprobación o tarea auxiliar reproducible del proyecto.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import mysql from 'mysql2/promise';
import {writeFileSync} from 'node:fs';
const before=await mysql.createConnection({host:'127.0.0.1',port:3318,user:'root',database:'r3_restore'});
const live=await mysql.createConnection({host:'127.0.0.1',port:3308,user:'root',password:process.env.DB_PASSWORD,database:'sistema_usuarios_r3'});
const [a]=await before.query('SELECT id,name,email,password_hash,created_at FROM users ORDER BY id');
let preserved=true;
for(const original of a){
 const [[current]]=await live.execute('SELECT id,name,email,password_hash,created_at FROM users WHERE id=?',[original.id]);
 if(JSON.stringify(current)!==JSON.stringify(original))preserved=false;
}
const [schema]=await live.query("SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION");
const [[counts]]=await live.query("SELECT COUNT(*) AS total,SUM(role='admin') AS admins,SUM(username IS NULL) AS pendingUsername FROM users");
writeFileSync(process.env.R3_EVIDENCE+'/preservacion-final.json',JSON.stringify({originalAccounts:a.length,allOriginalFieldsPreserved:preserved,totalAccounts:counts.total,admins:Number(counts.admins),pendingUsername:Number(counts.pendingUsername),schema},null,2));
await before.end();await live.end();if(!preserved)throw Error('Se detectaron cambios en información histórica');console.log('Cuentas originales conservadas. Metadatos finales registrados sin datos personales.');



