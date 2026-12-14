/**
 * Archivo: useFormulario.ts.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { useRef, useState, type FormEvent } from 'react';
import { ApiError, type Fields } from '../servicioApi';
export function useFormulario(initial: Fields) {
    const [values, setValues] = useState(initial), [errors, setErrors] = useState<Fields>({}), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    const lock = useRef(false);
    function change(key: string, value: string) { setValues(v => ({ ...v, [key]: value })); setErrors(e => ({ ...e, [key]: '' })); setMessage(''); }
    async function submit(event: FormEvent, validate: () => Fields, operation: () => Promise<void>) {
        event.preventDefault();
        if (lock.current)
            return;
        const errors = Object.fromEntries(Object.entries(validate()).filter(([, v]) => v));
        setErrors(errors);
        setMessage('');
        if (Object.keys(errors).length) {
            document.getElementById(Object.keys(errors)[0])?.focus();
            return;
        }
        lock.current = true;
        setBusy(true);
        try {
            await operation();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'No se pudo guardar.');
            if (error instanceof ApiError)
                setErrors(error.fields);
        }
        finally {
            lock.current = false;
            setBusy(false);
        }
    }
    return { values, errors, setErrors, message, setMessage, busy, change, submit };
}
