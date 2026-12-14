/**
 * Archivo: contextoSesion.ts.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import {createContext,useContext} from 'react';
import type {User} from '../servicioApi';
export type Sesion={
 user:User|null;refresh:()=>Promise<void>;logout:()=>Promise<void>;notice:string;
};
export const SesionContext=createContext<Sesion>(null!);
export function useSesion(){return useContext(SesionContext);}

