/**
 * Archivo: Administracion.tsx.
 * Proyecto: client.
 * Propósito: módulo de código propio del proyecto.
 * Responsabilidad: exponer la unidad funcional definida por sus exportaciones.
 * Entradas y salidas: determinadas por los tipos y contratos de sus funciones.
 * Relaciones: utiliza las importaciones del archivo y es consumido por sus módulos dependientes.
 * La documentación ampliada se encuentra en la carpeta documentacion.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { request, type User } from '../servicioApi';
import { Notice, Avatar } from '../componentes/ElementosComunes';
import {useRecurso} from '../ganchos/useRecurso';
import { EditProfile } from './Perfil';
function ConfirmDelete({ user, cancel, done }: {
    user: User;
    cancel: () => void;
    done: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    const lock = useRef(false);
    useEffect(() => { const prior = document.activeElement as HTMLElement; ref.current?.showModal(); return () => { if (prior?.isConnected)
        prior.focus(); else document.getElementById('search')?.focus(); }; }, []);
    return <dialog ref={ref} aria-labelledby="delete-title" onKeyDown={event=>{
      if(event.key!=='Tab')return;
      const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }} onCancel={e => { e.preventDefault(); if (!lock.current)
        cancel(); }}>
    <h2 id="delete-title">¿Eliminar cuenta?</h2><p>Se eliminará la cuenta de {user.name} {user.lastName} y se cerrarán sus sesiones.</p><Notice error>{error}</Notice>
    <div className="actions"><button className="danger" disabled={busy} onClick={async () => { if (lock.current)
        return; lock.current = true; setBusy(true); try {
        await request('/admin/users/' + user.id, 'DELETE', { version: user.version });
        done();
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo eliminar.');
    }
    finally {
        lock.current = false;
        setBusy(false);
    } }}>Confirmar eliminación</button><button className="neutral" autoFocus disabled={busy} onClick={cancel}>Cancelar</button></div>
  </dialog>;
}
type Listing = {
    users: User[];
    total: number;
    page: number;
    pageSize: number;
    stats: {
        total: number;
        active: number;
        inactive: number;
        admins: number;
    };
};
export function AdminList() {
    const [search, setSearch] = useState(''), [query, setQuery] = useState(''), [role, setRole] = useState(''), [state, setState] = useState(''), [page, setPage] = useState(1), [removed, setRemoved] = useState<User | null>(null), [tick, setTick] = useState(0);
    const {data,error,loading}=useRecurso<Listing>('/admin/users?'+new URLSearchParams({search:query,role,state,page:String(page)}),tick);
    return <section className="panel wide"><h1>Administración</h1>
    {data && <div className="stats">{[['Total', data.stats.total], ['Activos', data.stats.active], ['Inactivos', data.stats.inactive], ['Administradores', data.stats.admins]].map(([name, value]) => <div key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>}
    <form className="filters" onSubmit={e => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}><div className="field"><label htmlFor="search">Buscar usuarios</label><input id="search" value={search} maxLength={100} onChange={e => setSearch(e.target.value)}/></div><button className="neutral">Buscar</button>
    <div className="field"><label htmlFor="filter-role">Rol</label><select id="filter-role" value={role} onChange={e => { setRole(e.target.value); setPage(1); }}><option value="">Todos</option><option value="user">Usuario</option><option value="admin">Administrador</option></select></div>
    <div className="field"><label htmlFor="filter-state">Estado</label><select id="filter-state" value={state} onChange={e => { setState(e.target.value); setPage(1); }}><option value="">Todos</option><option value="active">Activo</option><option value="inactive">Inactivo</option></select></div></form>
    <Notice error>{error}</Notice>{loading ? <p role="status">Cargando usuarios…</p> : <><p>{data?.total ?? 0} usuarios encontrados</p><div className="user-grid">{data?.users.map(user => <article className="user-card" key={user.id}><Avatar user={user}/><h2>{user.name} {user.lastName}</h2><p>@{user.username || 'Pendiente'}</p><p>{user.email}</p><p>{user.role === 'admin' ? 'Administrador' : 'Usuario'} · {user.isActive ? 'Activo' : 'Inactivo'}</p><div className="actions"><Link className="button neutral" to={'/router/admin/users/' + user.id}>Detalle</Link><Link className="button neutral" to={'/router/admin/users/' + user.id + '/edit'}>Editar</Link><button className="danger-outline" onClick={() => setRemoved(user)}>Eliminar</button></div></article>)}</div>{data?.users.length === 0 && <p>No hay usuarios que coincidan.</p>}</>}
    <div className="actions pagination"><button className="neutral" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Anterior</button><span>Página {page} de {Math.max(1, Math.ceil((data?.total ?? 0) / 10))}</span><button className="neutral" disabled={loading || page * 10 >= (data?.total ?? 0)} onClick={() => setPage(p => p + 1)}>Siguiente</button></div>
    {removed && <ConfirmDelete user={removed} cancel={() => setRemoved(null)} done={() => { setRemoved(null); if (data?.users.length === 1 && page > 1)
        setPage(p => p - 1); setTick(t => t + 1); }}/>}
   </section>;
}
export function AdminAccount({ edit = false }: {
    edit?: boolean;
}) {
    const { id } = useParams();
    const {data,error}=useRecurso<{user:User}>('/admin/users/'+id);
    const user=data?.user;
    const navigate = useNavigate();
    if (error)
        return <section className="panel"><h1>Cuenta no disponible</h1><Notice error>{error}</Notice><Link to="/router/admin/users">Volver a usuarios</Link></section>;
    if (!user)
        return <p role="status">Cargando cuenta…</p>;
    if (edit)
        return <EditProfile key={user.id} adminUser={user} onSaved={() => navigate('/router/admin/users')}/>;
    return <section className="panel"><h1>Detalle de usuario</h1><Avatar user={user}/><h2>{user.name} {user.lastName}</h2><p>@{user.username || 'Pendiente'}</p><p>{user.email}</p><p>{user.role === 'admin' ? 'Administrador' : 'Usuario'} · {user.isActive ? 'Activo' : 'Inactivo'}</p><p className="bio">{user.bio || 'Sin biografía'}</p><div className="actions"><Link className="button neutral" to={'/router/admin/users/' + user.id + '/edit'}>Editar usuario</Link><Link to="/router/admin/users">Volver al listado</Link></div></section>;
}
export function Audit() {
    const [page,setPage]=useState(1);
    const {data,error}=useRecurso<{events:{id:number;actor_id:number|null;target_id:number|null;action:string;result:string;created_at:string}[];total:number}>('/admin/audit?page='+page);
    return <section className="panel wide"><h1>Auditoría</h1><Notice error>{error}</Notice>{!data && !error ? <p role="status">Cargando historial…</p> : <><div className="table-scroll"><table><thead><tr><th>Fecha</th><th>Responsable</th><th>Cuenta afectada</th><th>Acción</th><th>Resultado</th></tr></thead><tbody>{data?.events.map(e => <tr key={e.id}><td>{new Date(e.created_at).toLocaleString()}</td><td>{e.actor_id ?? 'Sistema'}</td><td>{e.target_id ?? '—'}</td><td>{e.action}</td><td>{e.result}</td></tr>)}</tbody></table></div>{data?.events.length === 0 && <p>Todavía no hay registros.</p>}<div className="actions"><button className="neutral" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Anterior</button><span>Página {page}</span><button className="neutral" disabled={page * 20 >= (data?.total ?? 0)} onClick={() => setPage(p => p + 1)}>Siguiente</button></div></>}</section>;
}
