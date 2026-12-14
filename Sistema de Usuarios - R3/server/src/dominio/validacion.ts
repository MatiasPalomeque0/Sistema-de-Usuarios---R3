/**
 * Archivo: validacion.ts.
 * Proyecto: server.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
export type Errors = Record<string, string>;
const invisible = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const person = /^(?:(?!ʼ)\p{L}\p{M}*)+(?:[ '’ʼ‐‑-](?:(?!ʼ)\p{L}\p{M}*)+)*$/u;
export function cleanName(value: string) { return value.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' '); }
export function nameError(value: unknown): string {
  if (typeof value !== 'string' || !cleanName(value)) return 'Completá este campo.';
  if (invisible.test(value)) return 'Quitá los caracteres de control.';
  if ([...cleanName(value)].length > 50) return 'Admite hasta 50 caracteres.';
  if (/\p{N}/u.test(value)) return 'El nombre no puede contener números.';
  return person.test(cleanName(value)) ? '' : 'Usá letras, espacios, guiones o apóstrofes legítimos.';
}
export function usernameError(value: unknown): string {
  if (typeof value !== 'string') return 'Ingresá un nombre de usuario.';
  return /^[A-Za-z0-9](?:[A-Za-z0-9]|[._](?=[A-Za-z0-9])){1,28}[A-Za-z0-9]$/.test(value)
    ? '' : 'Usá 3–30 letras ASCII o números, con puntos o guiones bajos separados y sin separadores en los extremos.';
}
export function emailError(value: unknown): string {
  if (typeof value !== 'string' || invisible.test(value)) return 'Ingresá un correo válido.';
  const email = value.trim();
  return email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) ? '' : 'Ingresá un correo válido de hasta 160 caracteres.';
}
export function passwordError(value: unknown): string {
  if (typeof value !== 'string') return 'Ingresá una contraseña.';
  const length = [...value].length;
  return length >= 15 && length <= 128 && !value.includes(String.fromCharCode(0)) ? '' : 'Usá entre 15 y 128 caracteres. Podés usar una frase y Unicode.';
}
export function profileErrors(data: Record<string, unknown>): Errors {
  const errors: Errors = {};
  for (const key of ['name', 'lastName']) { const error = nameError(data[key]); if (error) errors[key] = error; }
  if (usernameError(data.username)) errors.username = usernameError(data.username);
  if (typeof data.bio !== 'string' || [...data.bio].length > 300 || /[\p{Cc}]/u.test(data.bio.replace(/[\r\n\t]/g, ''))) errors.bio = 'La biografía admite hasta 300 caracteres de texto.';
  return errors;
}

