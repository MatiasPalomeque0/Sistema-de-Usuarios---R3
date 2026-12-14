/**
 * Archivo: AplicacionRenovada.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { SesionProvider } from './contextos/Sesion';
import { useSesion } from './contextos/contextoSesion';
import { Notice } from './componentes/ElementosComunes';
import { AuthForm } from './paginas/Autenticacion';
import { Profile, EditProfile, SecurityForm } from './paginas/Perfil';
import { AdminList, AdminAccount, Audit } from './paginas/Administracion';
import './index.css';
function ThemeButton() {
    const [theme, setTheme] = useState(() => { try {
        return localStorage.getItem('r3-local-theme') === 'dark' ? 'dark' : 'light';
    }
    catch {
        return 'light';
    } });
    const applied = useRef(theme);
    useEffect(() => { document.documentElement.dataset.theme = theme; if (applied.current === theme)
        return; applied.current = theme; try {
        localStorage.setItem('r3-local-theme', theme);
    }
    catch { /* La preferencia sigue disponible en memoria. */ } }, [theme]);
    return <button type="button" className="theme-button" aria-label={'Cambiar a modo ' + (theme === 'dark' ? 'claro' : 'oscuro')} onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☼' : '☾'}</button>;
}
function Protected({ children, admin = false }: {
    children: ReactNode;
    admin?: boolean;
}) {
    const { user } = useSesion();
    if (!user)
        return <Navigate to="/router/login" replace/>;
    if (admin && user.role !== 'admin')
        return <section className="panel"><h1>Acceso restringido</h1><p>No tenés permisos para entrar a esta pantalla.</p><Link to="/router/profile">Mi perfil</Link></section>;
    return children;
}
function StateSystem() {
    const [view, setView] = useState('login');
    const { user } = useSesion();
    if (!user)
        return <AuthForm key={view} register={view === 'register'} stateNavigate={setView}/>;
    if (view === 'profile/edit')
        return <EditProfile onBack={() => setView('profile')}/>;
    if (view === 'settings')
        return <SecurityForm onBack={() => setView('profile')}/>;
    if (view === 'profile/email')
        return <SecurityForm email onBack={() => setView('profile')}/>;
    return <Profile navigateState={setView}/>;
}
function Shell() {
    const { user, logout, notice } = useSesion();
    const [error, setError] = useState('');
    const navigate = useNavigate();
    return <><header className="navbar"><div className="nav-inner"><Link className="brand" to={user ? '/router/profile' : '/'}><svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="27" stroke="currentColor" strokeWidth="2.5"/><path d="M19 21 L30 32 L19 43 M34 43 H46" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg><strong>R3</strong></Link><nav aria-label="Navegación principal">{user ? <><Link to="/router/profile">Mi perfil</Link>{user.role === 'admin' && <><Link to="/router/admin/users">Usuarios</Link><Link to="/router/admin/audit">Auditoría</Link></>}<button className="neutral" onClick={async () => { try {
        await logout();
        navigate('/router/login');
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo cerrar sesión.');
    } }}>Salir</button></> : <><Link to="/router/login">Ingresar</Link><Link to="/router/register">Registro</Link></>}<ThemeButton /></nav></div></header>
   <main><Notice error>{error || notice}</Notice><Routes>
    <Route path="/" element={<section className="panel"><h1>R3 - Sistema de usuarios</h1><div className="actions"><Link className="button primary" to="/router/login">React Router</Link><Link className="button neutral" to="/state">useState</Link></div></section>}/>
    <Route path="/router/login" element={user ? <Navigate to="/router/profile" replace/> : <AuthForm />}/>
    <Route path="/router/register" element={user ? <Navigate to="/router/profile" replace/> : <AuthForm register/>}/>
    <Route path="/router/dashboard" element={<Navigate to="/router/profile" replace/>}/>
    <Route path="/router/profile" element={<Protected><Profile /></Protected>}/>
    <Route path="/router/profile/edit" element={<Protected><EditProfile /></Protected>}/>
    <Route path="/router/profile/email" element={<Protected><SecurityForm email/></Protected>}/>
    <Route path="/router/settings" element={<Protected><SecurityForm /></Protected>}/>
    <Route path="/router/admin/users" element={<Protected admin><AdminList /></Protected>}/>
    <Route path="/router/admin/users/:id" element={<Protected admin><AdminAccount /></Protected>}/>
    <Route path="/router/admin/users/:id/edit" element={<Protected admin><AdminAccount edit/></Protected>}/>
    <Route path="/router/admin/audit" element={<Protected admin><Audit /></Protected>}/>
    <Route path="/state" element={<StateSystem />}/>
    <Route path="*" element={<section className="panel"><h1>Página no encontrada</h1><Link to="/">Volver al inicio</Link></section>}/>
   </Routes></main></>;
}
export default function App() { return <BrowserRouter><SesionProvider><Shell /></SesionProvider></BrowserRouter>; }
