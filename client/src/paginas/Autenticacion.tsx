/**
 * Archivo: Autenticacion.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { Link, useNavigate } from 'react-router-dom';
import { request, type Fields } from '../servicioApi';
import { useSesion } from '../contextos/contextoSesion';
import { Notice, Field } from '../componentes/ElementosComunes';
import { useFormulario } from '../ganchos/useFormulario';
import { cleanName, nameError, usernameError, emailError, passwordError } from '../../../server/src/dominio/validacion';
export function AuthForm({ register = false, stateNavigate }: {
    register?: boolean;
    stateNavigate?: (v: string) => void;
}) {
    const f = useFormulario({ name: '', lastName: '', username: '', email: '', login: '', password: '', confirmPassword: '' });
    const { refresh } = useSesion();
    const navigate = useNavigate();
    const fields = register ? [['name', 'Nombre'], ['lastName', 'Apellido'], ['username', 'Nombre de usuario'], ['email', 'Correo electrónico'], ['password', 'Contraseña'], ['confirmPassword', 'Confirmar contraseña']] : [['login', 'Correo electrónico o nombre de usuario'], ['password', 'Contraseña']];
    function validation(): Fields {
        const v = f.values;
        if (!register)
            return { login: v.login.trim() ? '' : 'Ingresá tu correo o usuario.', password: v.password ? '' : 'Ingresá tu contraseña.' };
        return { name: nameError(v.name), lastName: nameError(v.lastName), username: usernameError(v.username), email: emailError(v.email), password: passwordError(v.password), confirmPassword: v.password === v.confirmPassword && v.confirmPassword ? '' : 'Las contraseñas no coinciden.' };
    }
    return <section className="panel auth"><h1>{register ? 'Crear cuenta' : 'Iniciar sesión'}</h1><form noValidate onSubmit={e => void f.submit(e, validation, async () => {
            if (register) {
                const { name, lastName, username, email, password, confirmPassword } = f.values;
                await request('/auth/register', 'POST', { name: cleanName(name), lastName: cleanName(lastName), username, email: email.trim(), password, confirmPassword });
                f.change('password', '');
                f.change('confirmPassword', '');
                f.setMessage('Cuenta creada. Ya podés iniciar sesión.');
            }
            else {
                await request('/auth/login', 'POST', { login: f.values.login, password: f.values.password });
                f.change('password', '');
                await refresh();
                if (stateNavigate)
                    stateNavigate('profile');
                else
                    navigate('/router/profile');
            }
        })}>
    {fields.map(([name, label]) => <Field key={name} name={name} label={label} value={f.values[name]} onChange={v => f.change(name, v)} error={f.errors[name]} password={/password/i.test(name)}/>)}
    {register && <p className="muted">La contraseña admite entre 15 y 128 caracteres.</p>}
    <Notice error={!f.message.startsWith('Cuenta creada')}>{f.message}</Notice>
    <button disabled={f.busy} className="primary">{f.busy ? 'Procesando…' : register ? 'Crear cuenta' : 'Ingresar'}</button>
  </form>
  {stateNavigate ? <button className="link-button" onClick={() => stateNavigate(register ? 'login' : 'register')}>{register ? 'Ya tengo cuenta' : 'Crear cuenta'}</button> : <Link to={register ? '/router/login' : '/router/register'}>{register ? 'Ya tengo cuenta' : 'Crear cuenta'}</Link>}
  </section>;
}
