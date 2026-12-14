/**
 * Archivo: vite.config.ts.
 * Proyecto: C:\Users\matia\OneDrive\Desktop\Sistema de Usuarios - R3\client.
 * Propósito: Configura la herramienta indicada para este proyecto.
 * Responsabilidad: mantener una unidad funcional comprensible y comprobable.
 * Entradas y salidas: dependen de las exportaciones y contratos del archivo.
 * Relación: utiliza sus importaciones y es utilizado por sus consumidores.
 */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
})

