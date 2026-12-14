/**
 * Archivo: Perfil.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { request, type User } from '../servicioApi';
import { useSesion } from '../contextos/contextoSesion';
import { Notice, Avatar, Field } from '../componentes/ElementosComunes';
import { useFormulario } from '../ganchos/useFormulario';
import { profileErrors, emailError, passwordError } from '../../../server/src/dominio/validacion';
export function Profile({ navigateState }: {
    navigateState?: (v: string) => void;
}) {
    const { user } = useSesion();
    if (!user)
        return null;
    const link = (route: string, text: string) => navigateState ? <button className="neutral" onClick={() => navigateState(route)}>{text}</button> : <Link className="button neutral" to={'/router/' + route}>{text}</Link>;
    return <section className="panel profile"><h1>Mi perfil</h1><Avatar user={user}/><h2>{user.name} {user.lastName}</h2>
   {user.needsCompletion && <Notice>Completá tu apellido y nombre de usuario desde Editar perfil. Podés seguir ingresando con tu correo.</Notice>}
   <dl><dt>Nombre de usuario</dt><dd>{user.username || 'Pendiente de completar'}</dd><dt>Correo electrónico</dt><dd>{user.email}</dd><dt>Rol</dt><dd>{user.role === 'admin' ? 'Administrador' : 'Usuario'}</dd><dt>Biografía</dt><dd className="bio">{user.bio || 'Sin biografía'}</dd></dl>
   <div className="actions">{link('profile/edit', 'Editar perfil')}{link('settings', 'Cambiar contraseña')}{link('profile/email', 'Cambiar correo')}</div>
  </section>;
}
export function EditProfile({ adminUser, onSaved, onBack }: {
    adminUser?: User;
    onSaved?: () => void;
    onBack?: () => void;
}) {
    const session = useSesion();
    const user = adminUser ?? session.user!;
    const navigate = useNavigate();
    const initialVersion = useRef(user.version);
    const f = useFormulario({ name: user.name, lastName: user.lastName, username: user.username, bio: user.bio, role: user.role, isActive: String(user.isActive) });
    return <section className="panel"><h1>{adminUser ? 'Editar usuario' : 'Editar perfil'}</h1>
   {user.needsCompletion && <Notice>El nombre existente se conservó completo. Indicá cómo querés mostrar tu nombre y apellido.</Notice>}
   <form noValidate onSubmit={e => void f.submit(e, () => { const errors = profileErrors(f.values); if (adminUser)
            for (const key of ['name', 'lastName', 'username'] as const)
                if (f.values[key] === adminUser[key])
                    delete errors[key]; return errors; }, async () => {
            const data = { name: f.values.name, lastName: f.values.lastName, username: f.values.username, bio: f.values.bio, version: initialVersion.current };
            await request(adminUser ? '/admin/users/' + user.id : '/users/me', 'PATCH', adminUser ? { ...data, role: f.values.role, isActive: f.values.isActive === 'true' } : data);
            if (adminUser) {
                onSaved?.();
            }
            else {
                await session.refresh();
                if (onBack)
                    onBack();
                else
                    navigate('/router/profile', { state: { message: 'Perfil actualizado.' } });
            }
        })}>
    {([['name', 'Nombre'], ['lastName', 'Apellido'], ['username', 'Nombre de usuario'], ['bio', 'Biografía (opcional)']] as const).map(([name, label]) => <Field key={name} name={name} label={label} value={f.values[name]} onChange={v => f.change(name, v)} error={f.errors[name]} textarea={name === 'bio'}/>)}
    {adminUser && <><div className="field"><label htmlFor="role">Rol</label><select id="role" value={f.values.role} onChange={e => f.change('role', e.target.value)}><option value="user">Usuario</option><option value="admin">Administrador</option></select></div><div className="field"><label htmlFor="isActive">Estado</label><select id="isActive" value={f.values.isActive} onChange={e => f.change('isActive', e.target.value)}><option value="true">Activo</option><option value="false">Inactivo</option></select></div><Notice>Los cambios de rol o estado cerrarán las sesiones de esta cuenta.</Notice></>}
    <Notice error>{f.message}</Notice><div className="actions"><button className="primary" disabled={f.busy}>Guardar cambios</button><button type="button" className="neutral" disabled={f.busy} onClick={() => onBack ? onBack() : navigate(adminUser ? '/router/admin/users' : '/router/profile')}>Cancelar</button></div>
   </form></section>;
}
export function SecurityForm({ email = false, onBack }: {
    email?: boolean;
    onBack?: () => void;
}) {
    const f = useFormulario({ currentPassword: '', newPassword: '', confirmPassword: '', email: '' });
    const { refresh } = useSesion();
    const navigate = useNavigate();
    const session = useSesion();
    return <section className="panel auth"><h1>{email ? 'Cambiar correo' : 'Cambiar contraseña'}</h1><Notice>Después del cambio tendrás que iniciar sesión nuevamente en todos los dispositivos.</Notice>
  <form noValidate onSubmit={e => void f.submit(e, () => ({ currentPassword: f.values.currentPassword ? '' : 'Ingresá la contraseña actual.', ...(email ? { email: emailError(f.values.email) } : { newPassword: passwordError(f.values.newPassword), confirmPassword: f.values.newPassword === f.values.confirmPassword ? '' : 'Las contraseñas no coinciden.' }) }), async () => {
            await request('/users/me/' + (email ? 'email' : 'password'), 'PATCH', email ? { email: f.values.email, currentPassword: f.values.currentPassword, version: session.user!.version } : { currentPassword: f.values.currentPassword, newPassword: f.values.newPassword, confirmPassword: f.values.confirmPassword });
            f.change('currentPassword', '');
            f.change('newPassword', '');
            f.change('confirmPassword', '');
            await refresh();
            if (onBack)
                onBack();
            else
                navigate('/router/login');
        })}>
   <Field name="currentPassword" label="Contraseña actual" value={f.values.currentPassword} onChange={v => f.change('currentPassword', v)} password error={f.errors.currentPassword}/>
   {(email ? [['email', 'Nuevo correo']] : [['newPassword', 'Nueva contraseña'], ['confirmPassword', 'Confirmar nueva contraseña']]).map(([name, label]) => <Field key={name} name={name} label={label} value={f.values[name]} onChange={v => f.change(name, v)} error={f.errors[name]} password={!email}/>)}
   <Notice error>{f.message}</Notice><div className="actions"><button className="primary" disabled={f.busy}>Guardar cambios</button>{onBack ? <button type="button" className="neutral" onClick={onBack}>Cancelar</button> : <Link className="button neutral" to="/router/profile">Cancelar</Link>}</div>
  </form></section>;
}
