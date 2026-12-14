/**
 * Archivo: Sesion.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {request,ApiError,type User} from '../servicioApi';
import {SesionContext} from './contextoSesion';
export function SesionProvider({children}:{children:ReactNode}){
 const [user,setUser]=useState<User|null>(null);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState('');
 const generation=useRef(0);
 function refresh():Promise<void>{
  const current=++generation.current;
  return request<{user:User}>('/users/me').then(data=>{
   if(current!==generation.current)return;
   setUser(data.user);setNotice('');
  }).catch(error=>{
   if(current!==generation.current)return;
   if(error instanceof ApiError&&error.status===401){setUser(null);setNotice('');}
   else setNotice(error instanceof Error?error.message:'No se pudo consultar la sesión.');
  }).finally(()=>{if(current===generation.current)setLoading(false);});
 }
 function cancelPending(){generation.current++;}
 function expired(){cancelPending();setUser(null);setLoading(false);}
 useEffect(()=>{
  void refresh();
  const timer=setInterval(()=>void refresh(),60000);
  window.addEventListener('r3-session-expired',expired);
  return()=>{cancelPending();clearInterval(timer);window.removeEventListener('r3-session-expired',expired);};
 },[]);
 async function logout(){
  generation.current++;
  await request('/auth/logout','POST',{});
  generation.current++;setUser(null);setNotice('');
 }
 return <SesionContext.Provider value={{user,refresh,logout,notice}}>{loading?<p role="status">Consultando sesión…</p>:children}</SesionContext.Provider>;
}

