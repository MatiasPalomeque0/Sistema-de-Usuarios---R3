/**
 * Archivo: pruebaIntegracion.test.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Verifica el comportamiento del módulo mediante pruebas automatizadas.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
process.env.NODE_ENV='test';
process.env.DB_HOST='127.0.0.1';process.env.DB_PORT='3318';
process.env.DB_USER='root';process.env.DB_PASSWORD='';process.env.DB_NAME='r3_test';
process.env.JWT_SECRET='isolated-test-only-secret-32-characters';
process.env.CLIENT_ORIGIN='http://localhost:5207';
const source=process.env.TEST_BUILD==='1'?'dist':'src';
const {pool}=await import('../'+source+'/configuracion/baseDatos.js');
const {migrate}=await import('../'+source+'/migrar.js');
const {app,resetTestLimits}=await import('../'+source+'/aplicacion.js');
const {digest,COOKIE,hashPassword,verifyPassword}=await import('../'+source+'/seguridad.js');
const v=await import('../'+source+'/dominio/validacion.js');
assert.equal(process.env.DB_NAME,'r3_test');assert.equal(process.env.DB_PORT,'3318');
await migrate();
await pool.query('DELETE FROM r3_sessions');await pool.query('DELETE FROM r3_audit');await pool.query('DELETE FROM users');
const pass='Una frase sintética válida 2026';
const encoded=await hashPassword(pass);
await pool.execute("INSERT INTO users(name,last_name,username,email,password_hash,role) VALUES('Admin','Prueba','admin.test','admin@example.test',?,'admin'),('Usuario','Prueba','user.test','user@example.test',?,'user')",[encoded,encoded]);
const legacy=await bcrypt.hash('clave-antigua',10);
await pool.execute("INSERT INTO users(name,email,password_hash) VALUES('Nombre Completo Histórico','legacy@example.test',?)",[legacy]);
const listener=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>listener.once('listening',resolve));
const base='http://127.0.0.1:'+((listener.address() as {port:number}).port)+'/api';
async function call(path:string,method='GET',data?:unknown,cookie='',extra:Record<string,string>={}){
 const response=await fetch(base+path,{method,headers:{Origin:'http://localhost:5207','X-R3-Request':'1','Content-Type':'application/json',Cookie:cookie,...extra},...(data===undefined?{}:{body:JSON.stringify(data)})});
 const json=response.status===204?null:await response.json();
 return{status:response.status,json,cookie:response.headers.get('set-cookie')?.split(';')[0]??'',headers:response.headers};
}
async function login(value='admin.test',password=pass){resetTestLimits();const r=await call('/auth/login','POST',{login:value,password});assert.equal(r.status,200,JSON.stringify(r.json));return r;}
async function row(username:string){const [rows]:any=await pool.execute('SELECT * FROM users WHERE username=?',[username]);return rows[0];}
const payload=(u:any,changes:any={})=>({name:u.name,lastName:u.last_name,username:u.username,bio:u.bio,role:u.role,isActive:Boolean(u.is_active),version:u.version,...changes});
let adminCookie=(await login()).cookie,userCookie=(await login('user.test')).cookie;
let poolClosed=false;
after(async()=>{await new Promise<void>((resolve,reject)=>listener.close(e=>e?reject(e):resolve()));if(!poolClosed)await pool.end();});
test('Validaciones de nombres Unicode y normalización',()=>{
 for(const s of ['Matías','María José',"O'Connor",'Ana-María','Müller','李明','A','e\u0301'])assert.equal(v.nameError(s),'',s);
 for(const s of ['', '  ','Matias123','@Matias','Matías 😂','A--B','A\u200bB','A\nB','-',"'''",'a'.repeat(51)])assert.ok(v.nameError(s),s);
 assert.equal(v.cleanName('  María   José  '),'María José');
});
test('Validaciones de usernames, correo, biografía y contraseñas',()=>{
 for(const s of ['abc','ABC_123','matias.test','a'.repeat(30)])assert.equal(v.usernameError(s),'');
 for(const s of ['ab','a'.repeat(31),'.abc','abc_','a..b','a__b','a b','ñaa'])assert.ok(v.usernameError(s));
 assert.equal(v.emailError('  uno.dos+alias@example.test  '),'');
 assert.ok(v.emailError('a\n@example.test'));assert.ok(v.emailError('no-correo'));
 assert.equal(v.passwordError('🙂'.repeat(64)),'');assert.equal(v.passwordError('a'.repeat(128)),'');
 assert.ok(v.passwordError('a'.repeat(129)));assert.ok(v.passwordError('corta'));
 assert.ok(v.profileErrors({name:'A',lastName:'B',username:'abc',bio:'x'.repeat(301)}).bio);
});
test('scrypt admite multibyte superior a 72 bytes sin truncar y conserva bcrypt',async()=>{
 const value='🙂'.repeat(64);const hash=await hashPassword(value);assert.ok(await verifyPassword(value,hash));assert.equal(await verifyPassword(value+'x',hash),false);
 assert.ok(await verifyPassword('clave-antigua',legacy));assert.equal(await verifyPassword('incorrecta',legacy),false);
 assert.equal(await verifyPassword('x','hash-incompatible'),false);
});
test('Migración idempotente conserva cuentas e identificadores',async()=>{
 const [before]:any=await pool.query('SELECT * FROM users ORDER BY id');await migrate();const [after]:any=await pool.query('SELECT * FROM users ORDER BY id');assert.deepEqual(after,before);
});
test('Sin sesión, JWT inválido y JWT expirado reciben 401',async()=>{
 for(const cookie of ['',COOKIE+'=invalid',COOKIE+'='+jwt.sign({jti:'test'},process.env.JWT_SECRET!,{algorithm:'HS256',subject:'1',issuer:'r3-local',audience:'r3-local-client',expiresIn:-1})])assert.equal((await call('/users/me','GET',undefined,cookie)).status,401);
});
test('Cookies HttpOnly SameSite y API sin hashes',async()=>{
 const r=await login('user.test');assert.match(r.headers.get('set-cookie')!,/HttpOnly/);assert.match(r.headers.get('set-cookie')!,/SameSite=Strict/);
 const me=await call('/users/me','GET',undefined,r.cookie);assert.equal(me.status,200);assert.equal(me.json.user.password_hash,undefined);assert.equal(me.json.user.password,undefined);
});
test('Ingreso por correo, username y bcrypt antiguo con datos nuevos pendientes',async()=>{
 assert.equal((await login('USER@EXAMPLE.TEST')).status,200);
 const r=await login('legacy@example.test','clave-antigua');assert.equal(r.json.user.name,'Nombre Completo Histórico');assert.equal(r.json.user.lastName,'');assert.equal(r.json.user.username,'');assert.equal(r.json.user.needsCompletion,true);
});
test('Credenciales incorrectas y cuentas inexistentes usan mensaje genérico',async()=>{
 resetTestLimits();const a=await call('/auth/login','POST',{login:'user.test',password:'incorrecta'});
 const b=await call('/auth/login','POST',{login:'noexiste',password:'incorrecta'});
 assert.equal(a.status,401);assert.equal(b.status,401);assert.equal(a.json.message,b.json.message);
});
test('Registro público nunca permite asignar rol ni campos adicionales',async()=>{
 resetTestLimits();const r=await call('/auth/register','POST',{name:'Ana',lastName:'Prueba',username:'ana.test',email:'ana@example.test',password:pass,confirmPassword:pass,role:'admin'});assert.equal(r.status,400);
});
test('Registro validado crea usuario sin contraseña pública y evita duplicados case insensitive',async()=>{
 resetTestLimits();const data={name:'  Ana   María ',lastName:"O'Connor",username:'ana.test',email:'ANA+prueba@example.test',password:pass,confirmPassword:pass};
 const r=await call('/auth/register','POST',data);assert.equal(r.status,201);assert.equal(r.json.user.role,'user');assert.equal(r.json.user.name,'Ana María');assert.equal(r.json.user.password_hash,undefined);
 assert.equal((await call('/auth/register','POST',{...data,username:'ANA.TEST',email:'otro@example.test'})).status,409);
 assert.equal((await call('/auth/register','POST',{...data,username:'otra.test',email:'ana+PRUEBA@example.test'})).status,409);
});
test('Registros simultáneos respetan restricción UNIQUE',async()=>{
 resetTestLimits();const data={name:'Juan',lastName:'Prueba',username:'concurrente',email:'concurrente@example.test',password:pass,confirmPassword:pass};
 const results=await Promise.all([call('/auth/register','POST',data),call('/auth/register','POST',data)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);
});
test('Validación backend de campos y confirmaciones específicas',async()=>{
 resetTestLimits();const r=await call('/auth/register','POST',{name:'123',lastName:'😀',username:'ab',email:'x',password:'corta',confirmPassword:'otra'});
 assert.equal(r.status,400);for(const key of ['name','lastName','username','email','password','confirmPassword'])assert.ok(r.json.fields[key]);
});
test('CSRF, origen incorrecto y asignación masiva son rechazados',async()=>{
 assert.equal((await call('/users/me','PATCH',{},userCookie,{'Origin':'http://malicioso.test'})).status,403);
 assert.equal((await call('/users/me','PATCH',{},userCookie,{'X-R3-Request':''})).status,403);
 const u=await row('user.test');assert.equal((await call('/users/me','PATCH',{...payload(u),role:'admin'},userCookie)).status,400);
});
test('Usuario común no consulta ni administra cuentas ajenas',async()=>{
 for(const path of ['/admin/users','/admin/users/1','/admin/audit'])assert.equal((await call(path,'GET',undefined,userCookie)).status,403);
 assert.equal((await call('/admin/users/1','DELETE',{version:1},userCookie)).status,403);
 assert.equal((await call('/users/1')).status,404);
});
test('Edición propia conserva identidad, valida versión y no modifica otras cuentas',async()=>{
 const u=await row('user.test');const data={name:u.name,lastName:u.last_name,username:u.username,bio:'Biografía <script> como texto',version:u.version};
 const r=await call('/users/me','PATCH',data,userCookie);assert.equal(r.status,200);assert.equal(r.json.user.id,u.id);assert.equal(r.json.user.version,u.version+1);
 assert.equal((await call('/users/me','PATCH',{...data,bio:'Estado obsoleto'},userCookie)).status,409);
 assert.equal((await row('admin.test')).bio,'');
});
test('Ediciones simultáneas de la misma versión no pierden cambios silenciosamente',async()=>{
 const u=await row('user.test'),data={name:u.name,lastName:u.last_name,username:u.username,bio:'Edición A',version:u.version};
 const results=await Promise.all([call('/users/me','PATCH',data,userCookie),call('/users/me','PATCH',{...data,bio:'Edición B'},userCookie)]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
});
test('Administración ofrece estadísticas reales, búsqueda, filtros y paginación',async()=>{
 const r=await call('/admin/users?search=user.test&role=user&state=active&page=1','GET',undefined,adminCookie);
 assert.equal(r.status,200);assert.equal(r.json.total,1);assert.equal(r.json.users[0].username,'user.test');
 assert.equal(r.json.stats.total,r.json.stats.active+r.json.stats.inactive);
 assert.equal((await call('/admin/users?role=super','GET',undefined,adminCookie)).status,400);
 assert.equal((await call('/admin/users?page=0','GET',undefined,adminCookie)).status,400);
});
test('SQL Injection en buscador o login no amplía resultados ni autentica',async()=>{
 const r=await call('/admin/users?search='+encodeURIComponent("' OR 1=1 --"),'GET',undefined,adminCookie);assert.equal(r.status,200);assert.equal(r.json.total,0);
 resetTestLimits();assert.equal((await call('/auth/login','POST',{login:"' OR 1=1 --",password:pass})).status,401);
});
test('Último administrador activo no se degrada, desactiva ni elimina',async()=>{
 const u=await row('admin.test');for(const changes of [{role:'user'},{isActive:false}])assert.equal((await call('/admin/users/'+u.id,'PATCH',payload(u,changes),adminCookie)).status,409);
 assert.equal((await call('/admin/users/'+u.id,'DELETE',{version:u.version},adminCookie)).status,409);
});
test('Auditoría y operación administrativa son atómicas ante falla de registro',async()=>{
 const u=await row('user.test');
 await pool.query("CREATE TRIGGER qa_audit_failure BEFORE INSERT ON r3_audit FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='isolated audit failure'");
 try{assert.equal((await call('/admin/users/'+u.id,'PATCH',payload(u,{bio:'No debe guardarse'}),adminCookie)).status,500);assert.equal((await row('user.test')).bio,u.bio);}
 finally{await pool.query('DROP TRIGGER qa_audit_failure');}
});
test('Desactivación revoca sesiones existentes y reactivación no revive tokens antiguos',async()=>{
 let u=await row('user.test');const old=userCookie;
 assert.equal((await call('/admin/users/'+u.id,'PATCH',payload(u,{isActive:false}),adminCookie)).status,200);
 assert.equal((await call('/users/me','GET',undefined,old)).status,401);
 u=await row('user.test');assert.equal((await call('/admin/users/'+u.id,'PATCH',payload(u,{isActive:true}),adminCookie)).status,200);
 assert.equal((await call('/users/me','GET',undefined,old)).status,401);userCookie=(await login('user.test')).cookie;
});
test('Cambio de correo exige reautenticación y revoca todas las sesiones',async()=>{
 const u=await row('user.test');assert.equal((await call('/users/me/email','PATCH',{email:'nuevo@example.test',currentPassword:'incorrecta',version:u.version},userCookie)).status,400);
 const other=(await login('user.test')).cookie;
 assert.equal((await call('/users/me/email','PATCH',{email:'nuevo+alias@example.test',currentPassword:pass,version:u.version},userCookie)).status,200);
 assert.equal((await call('/users/me','GET',undefined,userCookie)).status,401);assert.equal((await call('/users/me','GET',undefined,other)).status,401);
 userCookie=(await login('nuevo+alias@example.test')).cookie;
});
test('Cambio de contraseña multibyte exige actual, conserva cuenta y revoca sesiones',async()=>{
 const newPass='🙂'.repeat(64);
 assert.equal((await call('/users/me/password','PATCH',{currentPassword:'incorrecta',newPassword:newPass,confirmPassword:newPass},userCookie)).status,400);
 const other=(await login('user.test')).cookie;
 assert.equal((await call('/users/me/password','PATCH',{currentPassword:pass,newPassword:newPass,confirmPassword:newPass},userCookie)).status,204);
 assert.equal((await call('/users/me','GET',undefined,other)).status,401);
 userCookie=(await login('user.test',newPass)).cookie;
});
test('Logout revoca efectivamente el token, no solo la cookie',async()=>{
 const cookie=(await login()).cookie;assert.equal((await call('/auth/logout','POST',{},cookie)).status,204);assert.equal((await call('/users/me','GET',undefined,cookie)).status,401);
});
test('Autorizaciones actuales ignoran rol obsoleto en JWT',async()=>{
 const a=await row('ana.test');assert.equal((await call('/admin/users/'+a.id,'PATCH',payload(a,{role:'admin'}),adminCookie)).status,200);
 const elevated=(await login('ana.test')).cookie;const newer=await row('ana.test');
 assert.equal((await call('/admin/users/'+a.id,'PATCH',payload(newer,{role:'user'}),adminCookie)).status,200);
 assert.equal((await call('/admin/users','GET',undefined,elevated)).status,401);
});
test('Administradores concurrentes no pueden dejar cero administradores activos',async()=>{
 const a=await row('ana.test');await call('/admin/users/'+a.id,'PATCH',payload(a,{role:'admin'}),adminCookie);
 const second=(await login('ana.test')).cookie;const admin=await row('admin.test'),other=await row('ana.test');
 const results=await Promise.all([call('/admin/users/'+other.id,'PATCH',payload(other,{role:'user'}),adminCookie),call('/admin/users/'+admin.id,'PATCH',payload(admin,{role:'user'}),second)]);
 assert.equal(results.filter(x=>x.status===200).length,1);
 const [[count]]:any=await pool.query("SELECT COUNT(*) AS total FROM users WHERE role='admin' AND is_active=1");assert.equal(count.total,1);
 const [rows]:any=await pool.query("SELECT username FROM users WHERE role='admin' AND is_active=1");adminCookie=(await login(rows[0].username)).cookie;
});
test('Eliminación borra solo objetivo, invalida sesiones y conserva auditoría',async()=>{
 const c=await login('concurrente');const u=await row('concurrente');
 assert.equal((await call('/admin/users/'+u.id,'DELETE',{version:u.version},adminCookie)).status,204);
 assert.equal((await call('/users/me','GET',undefined,c.cookie)).status,401);
 const [records]:any=await pool.execute("SELECT id FROM r3_audit WHERE action='admin_account_deleted' AND target_id=?",[u.id]);assert.equal(records.length,1);
});
test('Rate limiting bloquea intentos repetidos con 429',async()=>{
 resetTestLimits();for(let i=0;i<10;i++)await call('/auth/login','POST',{});
 assert.equal((await call('/auth/login','POST',{})).status,429);resetTestLimits();
});
test('Cuerpos incompatibles, payload grande, IDs inválidos y 404 se manejan sin filtración',async()=>{
 assert.equal((await call('/auth/login','POST',[])).status,400);
 assert.equal((await call('/auth/login','POST',{login:'x'.repeat(22000)})).status,413);
 assert.equal((await call('/admin/users/no-numero','GET',undefined,adminCookie)).status,400);
 assert.equal((await call('/admin/users/4294967294','GET',undefined,adminCookie)).status,404);
 assert.equal((await call('/no-existe')).status,404);
});
test('Sesión almacenada sobrevive a una nueva instancia HTTP del backend',async()=>{
 const fresh=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>fresh.once('listening',resolve));
 try{const response=await fetch('http://127.0.0.1:'+((fresh.address() as {port:number}).port)+'/api/users/me',{headers:{Cookie:adminCookie}});assert.equal(response.status,200);}
 finally{await new Promise<void>(resolve=>fresh.close(()=>resolve()));}
});
test('Auditoría no expone contraseñas, hashes ni tokens',async()=>{
 const r=await call('/admin/audit','GET',undefined,adminCookie);assert.equal(r.status,200);assert.ok(r.json.total>0);
 for(const e of r.json.events)assert.deepEqual(Object.keys(e),['id','actor_id','target_id','action','result','created_at']);
 assert.doesNotMatch(JSON.stringify(r.json),/scrypt\$|password_hash|r3_local_session/);
});

test('Administración de cuentas antiguas no inventa apellido o username',async()=>{
 const [rows]:any=await pool.execute("SELECT * FROM users WHERE email='legacy@example.test'");const u=rows[0];
 const data={...payload(u),lastName:'',username:'',isActive:false};
 assert.equal((await call('/admin/users/'+u.id,'PATCH',data,adminCookie)).status,200);
 const [[after]]:any=await pool.execute('SELECT * FROM users WHERE id=?',[u.id]);
 assert.equal(after.name,u.name);assert.equal(after.last_name,null);assert.equal(after.username,null);
 assert.equal((await call('/admin/users/'+u.id,'PATCH',{...data,name:'123',version:after.version},adminCookie)).status,400);
});
test('Sesión emitida sin registro SQL o con claims incorrectos no autentica',async()=>{
 for(const options of [{issuer:'otro',audience:'r3-local-client'},{issuer:'r3-local',audience:'otro'},{issuer:'r3-local',audience:'r3-local-client'}]){
 const token=jwt.sign({jti:'x'},process.env.JWT_SECRET!,{...options,algorithm:'HS256',subject:'1',expiresIn:'2h'});
 assert.equal((await call('/users/me','GET',undefined,COOKIE+'='+token)).status,401);
 }
});
test('Primer administrador requiere elección explícita y solo se asigna una vez',async()=>{
  const {designateFirstAdmin}=await import('../'+source+'/iniciarAdministrador.js');
 await assert.rejects(()=>designateFirstAdmin(0));
 const u=await row('user.test');await assert.rejects(()=>designateFirstAdmin(u.id));
 await pool.query("UPDATE users SET role='user'");
 await designateFirstAdmin(u.id);
 await assert.rejects(()=>designateFirstAdmin(u.id));
 assert.equal((await row('user.test')).role,'admin');
});
test('Paginación real con más de diez cuentas conserva filtros y estadísticas',async()=>{
 adminCookie=(await login('user.test','🙂'.repeat(64))).cookie;
 for(let i=0;i<12;i++)await pool.execute("INSERT INTO users(name,last_name,username,email,password_hash) VALUES('Página','Prueba',?,?,?)",['page'+i,'page'+i+'@example.test',encoded]);
 const first=await call('/admin/users?search=page&page=1','GET',undefined,adminCookie);
 const second=await call('/admin/users?search=page&page=2','GET',undefined,adminCookie);
 assert.equal(first.json.total,12);assert.equal(first.json.users.length,10);assert.equal(second.json.users.length,2);
 assert.equal(new Set([...first.json.users,...second.json.users].map((u:any)=>u.id)).size,12);
 assert.deepEqual(first.json.stats,second.json.stats);
});
test('Expiración del registro de sesión SQL invalida un JWT todavía firmado',async()=>{
 const c=await login('user.test','🙂'.repeat(64));
 await pool.execute('UPDATE r3_sessions SET expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 SECOND) WHERE token_hash=?',[digest(c.cookie.slice(COOKIE.length+1))]);
 assert.equal((await call('/users/me','GET',undefined,c.cookie)).status,401);
});
test('Desactivaciones administrativas concurrentes preservan un administrador activo',async()=>{
 const u=await row('user.test'),a=await row('ana.test');
 await pool.query("UPDATE users SET role='admin',is_active=1 WHERE id IN (?,?)",[u.id,a.id]);
 const cu=(await login('user.test','🙂'.repeat(64))).cookie,ca=(await login('ana.test')).cookie;
 const left=await row('user.test'),right=await row('ana.test');
 const results=await Promise.all([call('/admin/users/'+right.id,'PATCH',payload(right,{isActive:false}),cu),call('/admin/users/'+left.id,'PATCH',payload(left,{isActive:false}),ca)]);
 assert.equal(results.filter(r=>r.status===200).length,1);
 const [[count]]:any=await pool.query("SELECT COUNT(*) total FROM users WHERE role='admin' AND is_active=1");assert.equal(count.total,1);
});

test('MySQL no disponible devuelve 503 sin revelar detalles internos',async()=>{
 await pool.end();poolClosed=true;
 const r=await call('/health');assert.equal(r.status,503);
 assert.doesNotMatch(JSON.stringify(r.json),/password|SELECT|sistema_usuarios_r3|3308/);
});



