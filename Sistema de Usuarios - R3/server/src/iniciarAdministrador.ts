/**
 * Archivo: iniciarAdministrador.ts.
 * Proyecto: server.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import {pool} from './configuracion/baseDatos.js';
import {env} from './configuracion/entorno.js';
import type {RowDataPacket} from 'mysql2';
export async function designateFirstAdmin(id:number) {
  if(!['127.0.0.1','localhost'].includes(env.db.host)||![3308,3318].includes(env.db.port))throw new Error('El procedimiento solo admite la instancia local o su copia aislada.');
  if(!Number.isSafeInteger(id)||id<=0)throw new Error('Identificador inválido');
  const c=await pool.getConnection();
  try{
    await c.beginTransaction();
    await c.query('SELECT id FROM r3_guard WHERE id=1 FOR UPDATE');
    const [[count]]=await c.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM users WHERE role='admin' AND is_active=1");
    if(Number(count.total)!==0)throw new Error('Ya existe administración activa. Usá el panel.');
    const [users]=await c.execute<RowDataPacket[]>('SELECT id,is_active FROM users WHERE id=?',[id]);
    if(!users[0]?.is_active)throw new Error('La cuenta no existe o está inactiva');
    await c.execute("UPDATE users SET role='admin',version=version+1 WHERE id=?",[id]);
    await c.execute('UPDATE r3_sessions SET revoked_at=UTC_TIMESTAMP() WHERE user_id=? AND revoked_at IS NULL',[id]);
    await c.execute("INSERT INTO r3_audit(actor_id,target_id,action) VALUES(NULL,?,'first_admin_designated')",[id]);
    await c.commit();
  }catch(error){await c.rollback();throw error;}finally{c.release();}
}
if(/\/iniciarAdministrador\.(ts|js)$/.test(process.argv[1]?.replaceAll('\\','/')??'')){
  designateFirstAdmin(Number(process.argv[2])).then(()=>console.log('Primera administración asignada y auditada.')).catch(()=>{console.error('No se cambió la administración. Revisá la cuenta y los permisos.');process.exitCode=1;}).finally(()=>pool.end());
}


