/**
 * Archivo: noDisponible.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Verifica el comportamiento del módulo mediante pruebas automatizadas.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import {app} from '../src/aplicacion.js';
import {pool} from '../src/configuracion/baseDatos.js';
const listener=app.listen(0,'127.0.0.1');await new Promise<void>(r=>listener.once('listening',r));
try{
 const r=await fetch('http://127.0.0.1:'+((listener.address() as {port:number}).port)+'/api/health');
 console.log(JSON.stringify({status:r.status,body:await r.json()}));
 if(r.status!==503)process.exitCode=1;
}finally{await new Promise<void>(r=>listener.close(()=>r()));await pool.end();}



