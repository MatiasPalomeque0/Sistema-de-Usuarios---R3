/**
 * Archivo: servirNavegador.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Verifica el comportamiento del módulo mediante pruebas automatizadas.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
process.env.NODE_ENV='test';
process.env.DB_HOST='127.0.0.1';process.env.DB_PORT='3318';process.env.DB_USER='root';process.env.DB_PASSWORD='';process.env.DB_NAME='r3_test';
process.env.JWT_SECRET='isolated-test-only-secret-32-characters';
process.env.CLIENT_ORIGIN=process.env.BROWSER_ORIGIN??'http://localhost:5207';
const build=process.env.TEST_BUILD==='1';
const {pool}=await import('../'+(build?'dist':'src')+'/configuracion/baseDatos.js');
const {hashPassword}=await import('../'+(build?'dist':'src')+'/seguridad.js');
const {app}=await import('../'+(build?'dist':'src')+'/aplicacion.js');
await pool.query('DELETE FROM r3_sessions');await pool.query('DELETE FROM r3_audit');await pool.query('DELETE FROM users');
const hash=await hashPassword('Una frase sintética válida 2026');
await pool.execute("INSERT INTO users(name,last_name,username,email,password_hash,role) VALUES('Admin','Prueba','admin.test','admin@example.test',?,'admin'),('Usuario','Prueba','user.test','user@example.test',?,'user')",[hash,hash]);
app.listen(4110,'127.0.0.1',()=>console.log('API aislada lista 4110'));



