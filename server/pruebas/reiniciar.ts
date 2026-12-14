/**
 * Archivo: reiniciar.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\server.
 * Propósito: Verifica el comportamiento del módulo mediante pruebas automatizadas.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import {spawn,type ChildProcess} from 'node:child_process';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const env={...process.env,DB_HOST:'127.0.0.1',DB_PORT:'3318',DB_USER:'root',DB_PASSWORD:'',DB_NAME:'r3_test',JWT_SECRET:'isolated-test-only-secret-32-characters',CLIENT_ORIGIN:'http://localhost:5207',PORT:'4111'};
let child:ChildProcess|undefined;
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function stop(){if(!child||child.exitCode!==null)return;const p=child;await new Promise<void>(r=>{p.once('exit',()=>r());p.kill();});child=undefined;}
async function start(){
 child=spawn(process.execPath,['dist/servidor.js'],{env,stdio:'ignore',windowsHide:true});
 for(let i=0;i<40;i++){if(child.exitCode!==null)throw Error('No arrancó backend temporal');try{if((await fetch('http://127.0.0.1:4111/api/health')).ok)return;}catch{}await wait(150);}
 throw Error('Timeout de API');
}
const results=[];
try{
 await start();
 const login=await fetch('http://127.0.0.1:4111/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json',Origin:env.CLIENT_ORIGIN,'X-R3-Request':'1'},body:JSON.stringify({login:'admin.test',password:'Una frase sintética válida 2026'})});
 assert.equal(login.status,200);const cookie=login.headers.get('set-cookie')!.split(';')[0];
 await stop();await start();
 assert.equal((await fetch('http://127.0.0.1:4111/api/users/me',{headers:{Cookie:cookie}})).status,200);results.push({name:'Sesión SQL restaurada tras reinicio real del proceso',pass:true});
 const logout=await fetch('http://127.0.0.1:4111/api/auth/logout',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json',Origin:env.CLIENT_ORIGIN,'X-R3-Request':'1'},body:'{}'});assert.equal(logout.status,204);
 await stop();await start();
 assert.equal((await fetch('http://127.0.0.1:4111/api/users/me',{headers:{Cookie:cookie}})).status,401);results.push({name:'Revocación persiste tras otro reinicio real',pass:true});
 writeFileSync(process.env.R3_EVIDENCE+'/restart.json',JSON.stringify(results,null,2));console.log('Dos pruebas de reinicio real aprobadas.');
}finally{await stop();}



