/**
 * Archivo: aplicacion.ts
 * Proyecto: R3 local - gestión de usuarios con MySQL.
 * Propósito: ensamblar la API HTTP, middlewares, rutas y errores.
 * Las consultas y la seguridad especializada permanecen en módulos separados.
 */
import express, { type Request } from 'express';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from './configuracion/baseDatos.js';
import { cleanName, nameError, usernameError, emailError, passwordError, profileErrors } from './dominio/validacion.js';
import { body, fail, validate } from './dominio/errores.js';
import { configurarSeguridadHttp } from './intermediarios/seguridadHttp.js';
import { registrarManejadoresErrores } from './intermediarios/manejadorErrores.js';
import { COOKIE, createSessionToken } from './seguridad.js';
import { account, expectVersion, idParam, publicUser, requireAdmin, type Account } from './dominio/cuentas.js';
import { authenticate, digest, hashPassword, limit, passwordWork, resetTestLimits, revoke, transaction, tokenFrom, verifyPassword } from './dominio/sesiones.js';
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: process.env.COOKIE_SECURE === 'true', path: '/', maxAge: 2 * 60 * 60 * 1000 };
async function audit(c: PoolConnection, actor: number | null, target: number | null, action: string) {
  await c.execute('INSERT INTO r3_audit(actor_id,target_id,action) VALUES(?,?,?)', [actor,target,action]);
}
function admin(user: Account) { requireAdmin(user); }
export { resetTestLimits } from './dominio/sesiones.js';
const app = express();
configurarSeguridadHttp(app);

app.get('/api/health', async (_req,res) => {
  await pool.query('SELECT 1');
  res.json({ok:true,service:'sistema-usuarios-r3',database:'up'});
});
app.post('/api/auth/register', async (req,res) => {
  limit(req,'register',10,60);
  const data = body(req,['name','lastName','username','email','password','confirmPassword']);
  validate({name:nameError(data.name),lastName:nameError(data.lastName),username:usernameError(data.username),email:emailError(data.email),
    password:passwordError(data.password),confirmPassword:typeof data.confirmPassword==='string' && data.confirmPassword===data.password ? '' : 'Las contraseñas no coinciden.'});
  const encoded = await passwordWork(() => hashPassword(data.password as string));
  const result = await transaction(async c => {
    const [insert] = await c.execute('INSERT INTO users(name,last_name,username,email,password_hash) VALUES(?,?,?,?,?)',
      [cleanName(data.name as string),cleanName(data.lastName as string),(data.username as string).toLowerCase(),(data.email as string).trim().toLowerCase(),encoded]);
    const id = Number((insert as {insertId:number}).insertId);
    await audit(c,id,id,'account_registered');
    return publicUser((await account(c,id))!);
  });
  res.status(201).json({user:result,message:'Cuenta creada. Ya podés iniciar sesión.'});
});
app.post('/api/auth/login', async (req,res) => {
  limit(req,'login',10,15);
  const data = body(req,['login','email','password']);
  const login = typeof (data.login ?? data.email)==='string' ? String(data.login ?? data.email).trim().toLowerCase() : '';
  const password = typeof data.password==='string' ? data.password : '';
  if (!login || login.length>160 || !password || [...password].length>4096) fail(400,'Ingresá tu correo o usuario y tu contraseña.');
  const [rows] = await pool.execute<Account[]>('SELECT * FROM users WHERE email_key=? OR username=? LIMIT 1', [login,login]);
  const user = rows[0];
  const valid = await passwordWork(async () => user ? verifyPassword(password,user.password_hash) : hashPassword(password).then(() => false));
  if (!valid || !user || !user.is_active) fail(401,'Los datos de acceso no son correctos.');
  const token = createSessionToken(user.id);
  await transaction(async c => {
    const current = await account(c,user.id);
    if (!current || !current.is_active || current.password_hash!==user.password_hash) fail(401,'Los datos de acceso no son correctos.');
    await c.execute('INSERT INTO r3_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 2 HOUR))',[digest(token),user.id]);
    await audit(c,user.id,user.id,'session_started');
  });
  res.cookie(COOKIE,token,cookieOptions).json({user:publicUser(user)});
});
app.post('/api/auth/logout', async (req,res) => {
  body(req,[]);
  await transaction(async c => {
    await c.execute('UPDATE r3_sessions SET revoked_at=UTC_TIMESTAMP() WHERE token_hash=? AND revoked_at IS NULL',[digest(tokenFrom(req))]);
  });
  res.clearCookie(COOKIE,{...cookieOptions,maxAge:undefined}).status(204).end();
});
app.get('/api/users/me', async (req,res) => {
  const c=await pool.getConnection();
  try {res.json({user:publicUser(await authenticate(c,req))});}finally{c.release();}
});
app.patch('/api/users/me', async (req,res) => {
  const data=body(req,['name','lastName','username','bio','version']);
  validate(profileErrors(data));
  const user=await transaction(async c=>{
    const actor=await authenticate(c,req);expectVersion(actor,data.version);
    await c.execute('UPDATE users SET name=?,last_name=?,username=?,bio=?,version=version+1 WHERE id=?',[cleanName(data.name as string),cleanName(data.lastName as string),(data.username as string).toLowerCase(),String(data.bio),actor.id]);
    await audit(c,actor.id,actor.id,'profile_updated');return publicUser((await account(c,actor.id))!);
  });
  res.json({user});
});
app.patch('/api/users/me/email', async(req,res)=>{
  limit(req,'reauth',10,15);
  const data=body(req,['email','currentPassword','version']);
  validate({email:emailError(data.email)});
  const user=await transaction(async c=>{
    const actor=await authenticate(c,req);expectVersion(actor,data.version);
    if (typeof data.currentPassword!=='string' || data.currentPassword.length>4096 || !await passwordWork(()=>verifyPassword(data.currentPassword as string,actor.password_hash))) fail(400,'Revisá la contraseña actual.',{currentPassword:'La contraseña actual no es correcta.'});
    await c.execute('UPDATE users SET email=?,version=version+1 WHERE id=?',[(data.email as string).trim().toLowerCase(),actor.id]);
    await revoke(c,actor.id);await audit(c,actor.id,actor.id,'email_changed');
    return publicUser((await account(c,actor.id))!);
  });
  res.clearCookie(COOKIE,{...cookieOptions,maxAge:undefined}).json({user,reauthenticate:true});
});
app.patch('/api/users/me/password', async(req,res)=>{
  limit(req,'reauth',10,15);
  const data=body(req,['currentPassword','newPassword','confirmPassword']);
  validate({newPassword:passwordError(data.newPassword),confirmPassword:data.newPassword===data.confirmPassword?'':'Las contraseñas no coinciden.'});
  await transaction(async c=>{
    const actor=await authenticate(c,req);
    if (typeof data.currentPassword!=='string' || data.currentPassword.length>4096 || !await passwordWork(()=>verifyPassword(data.currentPassword as string,actor.password_hash))) fail(400,'Revisá la contraseña actual.',{currentPassword:'La contraseña actual no es correcta.'});
    const hash=await passwordWork(()=>hashPassword(data.newPassword as string));
    await c.execute('UPDATE users SET password_hash=?,version=version+1 WHERE id=?',[hash,actor.id]);
    await revoke(c,actor.id);await audit(c,actor.id,actor.id,'password_changed');
  });
  res.clearCookie(COOKIE,{...cookieOptions,maxAge:undefined}).status(204).end();
});

app.get('/api/admin/users', async(req,res)=>{
  const c=await pool.getConnection();
  try{
    admin(await authenticate(c,req));
    const q=typeof req.query.search==='string'?req.query.search.trim().slice(0,100):'';
    const role=typeof req.query.role==='string'?req.query.role:'';
    const state=typeof req.query.state==='string'?req.query.state:'';
    if(!['','user','admin'].includes(role)||!['','active','inactive'].includes(state))fail(400,'Filtro inválido.');
    const page=Number(req.query.page??1);if(!Number.isSafeInteger(page)||page<1||page>100000)fail(400,'Página inválida.');
    const where="WHERE (?='' OR CONCAT_WS(' ',name,last_name,username,email) LIKE ?) AND (?='' OR role=?) AND (?='' OR is_active=?)";
    const params=[q,'%'+q+'%',role,role,state,state==='active'?1:0];
    const [users]=await c.query<Account[]>('SELECT * FROM users '+where+' ORDER BY id DESC LIMIT 10 OFFSET ?', [...params,(page-1)*10]);
    const [[count]]=await c.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM users '+where,params);
    const [[stats]]=await c.query<RowDataPacket[]>("SELECT COUNT(*) AS total,SUM(is_active=1) AS active,SUM(is_active=0) AS inactive,SUM(role='admin') AS admins FROM users");
    res.json({users:users.map(publicUser),total:Number(count.total),page,pageSize:10,stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,Number(v??0)]))});
  }finally{c.release();}
});
app.get('/api/admin/users/:id', async(req,res)=>{
  const c=await pool.getConnection();
  try{admin(await authenticate(c,req));const user=await account(c,idParam(req));if(!user)fail(404,'No se encontró la cuenta.');res.json({user:publicUser(user)});}finally{c.release();}
});
app.patch('/api/admin/users/:id', async(req,res)=>{
  const data=body(req,['name','lastName','username','bio','role','isActive','version']);
  if(!['user','admin'].includes(String(data.role))||typeof data.isActive!=='boolean')fail(400,'Rol o estado inválido.');
  const user=await transaction(async c=>{
    const actor=await authenticate(c,req);admin(actor);
    const target=await account(c,idParam(req));if(!target)fail(404,'No se encontró la cuenta.');expectVersion(target,data.version);
    const errors=profileErrors(data);
    const existing=publicUser(target);
    for(const key of ['name','lastName','username'] as const)if(data[key]===existing[key])delete errors[key];
    validate(errors);
    if(target.role==='admin'&&target.is_active&&(data.role!=='admin'||!data.isActive)){
      const [[row]]=await c.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM users WHERE role='admin' AND is_active=1");
      if(Number(row.total)<=1)fail(409,'Debe permanecer al menos un administrador activo.');
    }
    await c.execute('UPDATE users SET name=?,last_name=?,username=?,bio=?,role=?,is_active=?,version=version+1 WHERE id=?',
      [data.name===target.name?target.name:cleanName(data.name as string),data.lastName===''&&target.last_name===null?null:cleanName(data.lastName as string),data.username===''&&target.username===null?null:(data.username as string).toLowerCase(),String(data.bio),String(data.role),Boolean(data.isActive),target.id]);
    if(target.role!==data.role||Boolean(target.is_active)!==data.isActive)await revoke(c,target.id);
    await audit(c,actor.id,target.id,'admin_account_updated');return publicUser((await account(c,target.id))!);
  });
  res.json({user});
});
app.delete('/api/admin/users/:id',async(req,res)=>{
  const data=body(req,['version']);
  await transaction(async c=>{
    const actor=await authenticate(c,req);admin(actor);
    const target=await account(c,idParam(req));if(!target)fail(404,'No se encontró la cuenta.');expectVersion(target,data.version);
    if(target.role==='admin'&&target.is_active){
      const [[row]]=await c.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM users WHERE role='admin' AND is_active=1");
      if(Number(row.total)<=1)fail(409,'Debe permanecer al menos un administrador activo.');
    }
    await audit(c,actor.id,target.id,'admin_account_deleted');
    await c.execute('DELETE FROM users WHERE id=?',[target.id]);
  });
  res.status(204).end();
});
app.get('/api/admin/audit',async(req,res)=>{
  const c=await pool.getConnection();
  try{
    admin(await authenticate(c,req));
    const page=Number(req.query.page??1);if(!Number.isSafeInteger(page)||page<1||page>100000)fail(400,'Página inválida.');
    const [events]=await c.query<RowDataPacket[]>('SELECT id,actor_id,target_id,action,result,created_at FROM r3_audit ORDER BY id DESC LIMIT 20 OFFSET ?',[(page-1)*20]);
    const [[row]]=await c.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM r3_audit');
    res.json({events,total:Number(row.total),page,pageSize:20});
  }finally{c.release();}
});
registrarManejadoresErrores(app);
export {app};


