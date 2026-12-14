/**
 * Archivo: ElementosComunes.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { useState, type ReactNode } from 'react';
import type { User } from '../servicioApi';
export function Notice({ children, error = false }: {
    children: ReactNode;
    error?: boolean;
}) { return children ? <p className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>{children}</p> : null; }
export function Avatar({ user }: {
    user: User;
}) { return <span className="avatar" aria-hidden="true">{[user.name, user.lastName].filter(Boolean).map(v => [...v.trim()][0]).slice(0, 2).join('')}</span>; }
export function Field({ name, label, value, onChange, error, password = false, textarea = false, type = 'text' }: {
    name: string;
    label: string;
    value: string;
    onChange: (s: string) => void;
    error?: string;
    password?: boolean;
    textarea?: boolean;
    type?: string;
}) {
    const [visible, setVisible] = useState(false);
    const props = { id: name, name, value, 'aria-invalid': Boolean(error), 'aria-describedby': error ? name + '-error' : undefined, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.currentTarget.value) };
    return <div className="field"><label htmlFor={name}>{label}</label><div className={password ? 'password-field' : ''}>{textarea ? <textarea {...props} rows={4}/> : <input {...props} type={password ? (visible ? 'text' : 'password') : type} autoComplete={password ? 'off' : name === 'email' ? 'email' : name === 'login' ? 'username' : 'off'}/>}
  {password && <button type="button" className="neutral" aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()} onClick={() => setVisible(v => !v)}>{visible ? 'Ocultar' : 'Mostrar'}</button>}</div>{error && <p className="field-error" id={name + '-error'}>{error}</p>}</div>;
}
