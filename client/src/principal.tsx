/**
 * Archivo: principal.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './Aplicacion';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
