/**
 * Archivo: servicioApi.ts.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
export type User = {
    id: number;
    name: string;
    lastName: string;
    username: string;
    email: string;
    bio: string;
    role: 'user' | 'admin';
    isActive: boolean;
    version: number;
    needsCompletion: boolean;
};
export type Fields = Record<string, string>;
export class ApiError extends Error {
    status: number;
    fields: Fields;
    constructor(message: string, status: number, fields: Fields = {}) { super(message); this.status = status; this.fields = fields; }
}
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4100/api';
export async function request<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch(API + path, { method, credentials: 'include', signal: controller.signal, headers: { ...(method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-R3-Request': '1' }) }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
        if (response.status === 204)
            return undefined as T;
        const json = await response.json().catch(() => { throw new ApiError('La API devolvió una respuesta inválida.', 502); });
        if (!response.ok) {
            if (response.status === 401 && !path.startsWith('/auth/'))
                window.dispatchEvent(new Event('r3-session-expired'));
            throw new ApiError(json.message ?? 'No se pudo completar la operación.', response.status, json.fields);
        }
        return json as T;
    }
    catch (error) {
        if (error instanceof ApiError)
            throw error;
        throw new ApiError('No se pudo conectar. Revisá la conexión y volvé a intentar.', 0);
    }
    finally {
        clearTimeout(timer);
    }
}
