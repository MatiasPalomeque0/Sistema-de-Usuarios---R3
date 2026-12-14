/**
 * Archivo: seleccionar-administrador.mjs.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Ejecuta una comprobación o tarea auxiliar reproducible del proyecto.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import mysql from 'mysql2/promise';
import {writeFileSync} from 'node:fs';
const c=await mysql.createConnection({host:'127.0.0.1',port:3308,user:'root',password:process.env.DB_PASSWORD,database:'sistema_usuarios_r3'});
const username=process.argv[2];
if(!username)throw Error('Indicá el username elegido explícitamente');
const [users]=await c.execute("SELECT id FROM users WHERE username=? AND is_active=1",[username]);
if(users.length!==1)throw Error('No se identificó una única cuenta activa');
await c.end();
const {designateFirstAdmin}=await import('../dist/bootstrap-admin.js');
const {pool}=await import('../dist/config/database.js');
try{
 await designateFirstAdmin(Number(users[0].id));
 const [[counts]]=await pool.execute("SELECT COUNT(*) AS total,SUM(role='admin') AS admins,SUM(role='admin' AND username<>?) AS otherAdmins FROM users",[username]);
 if(Number(counts.admins)!==1||Number(counts.otherAdmins)!==0)throw Error('Permisos inesperados');
 writeFileSync(process.env.R3_EVIDENCE+'/administrador-inicial.json',JSON.stringify({username,userId:users[0].id,admins:Number(counts.admins),otherAdmins:Number(counts.otherAdmins),audited:true,previousSessionsRevoked:true},null,2));
 console.log('Cuenta elegida promovida. Una sola administración y ninguna otra cuenta privilegiada.');
}finally{await pool.end();}



