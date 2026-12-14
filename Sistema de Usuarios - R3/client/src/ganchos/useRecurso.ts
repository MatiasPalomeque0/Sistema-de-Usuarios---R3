/**
 * Archivo: useRecurso.ts.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import {useEffect,useState} from 'react';
import {request} from '../servicioApi';
// La respuesta identifica la consulta a la que pertenece, evitando mostrar datos de otra ruta.
export function useRecurso<T>(path:string,revision=0){
  const [result,setResult]=useState<{path:string;revision:number;data?:T;error?:string}>();
  useEffect(()=>{
    let live=true;
    request<T>(path).then(data=>{
      if(live)setResult({path,revision,data});
    }).catch(error=>{
      if(live)setResult({path,revision,error:error instanceof Error?error.message:'No se pudo cargar.'});
    });
    return()=>{live=false;};
  },[path,revision]);
  const current=result?.path===path&&result.revision===revision;
  return{data:current?result.data:undefined,error:current?result.error??'':'',loading:!current};
}

