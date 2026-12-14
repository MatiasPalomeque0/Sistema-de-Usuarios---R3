# R3 - Sistema de usuarios de Matías

Versión MySQL local renovada el 9 de diciembre de 2026. Frontend 5207, API 4100 y MySQL 3308. La versión Aiven se conserva sin modificaciones.

## Uso habitual

Usar la apertura selectiva de R3 del lanzador existente. No volver a inicializar MySQL ni importar el esquema sobre la base existente. Los secretos de conexión y JWT los proporciona el lanzador mediante DPAPI.

- Inicio y elección de navegación: http://localhost:5207/
- Ingreso: /router/login
- Registro: /router/register
- Perfil: /router/profile
- Editar perfil: /router/profile/edit
- Cambiar correo: /router/profile/email
- Cambiar contraseña: /router/settings
- Administración: /router/admin/users
- Detalle y edición: /router/admin/users/:id y /router/admin/users/:id/edit
- Auditoría: /router/admin/audit
- Variante con navegación por estado: /state
- /router/dashboard se conserva como redirección compatible.

La variante useState conserva en /state el ingreso, registro, perfil, edición, correo y contraseña. La administración utiliza las rutas Router compartidas. Las rutas privadas se validan también en la API.

## Cuentas y permisos

El registro público siempre crea usuarios. No existe selección pública de rol ni contraseña administrativa predeterminada. Los usuarios antiguos conservan su nombre completo, ID, correo y hash; pueden ingresar por email y completar apellido y username desde su perfil.

El procedimiento offline server/src/bootstrap-admin.ts requiere elegir explícitamente el ID de una cuenta activa. Solo funciona en MySQL local, se rechaza si existe un administrador activo, revoca sus sesiones y registra la designación en la misma transacción. No es un endpoint HTTP. Con el entorno local seguro ya cargado, ejecutar desde server: npm run bootstrap-admin -- ID. Nunca colocar secretos en argumentos ni archivos BAT.

El administrador gestiona datos permitidos, roles, estado y eliminaciones. No puede quitar al último administrador activo. Las operaciones requieren la versión actual de la cuenta para impedir sobrescrituras de cambios ajenos.

## Sesión y contraseñas

Cookie r3_local_session HttpOnly, SameSite=Strict y JWT de dos horas. El token firmado también debe existir como digest en r3_sessions y la cuenta debe seguir activa. Salir revoca la sesión en MySQL. Cambiar contraseña o correo cierra todas las sesiones de esa cuenta. Cambiar rol/estado también las revoca.

Las contraseñas nuevas admiten 15–128 puntos de código Unicode y usan scrypt nativo N=131072, r=8, p=1. Se admiten frases y no se truncan valores multibyte. Los hashes bcrypt antiguos siguen verificándose; su limitación histórica no se elimina hasta que la persona cambie su contraseña. No se guardan contraseñas ni JWT en localStorage.

El entorno HTTP local necesita COOKIE_SECURE=false y acceso exclusivo por loopback. Para publicar se requiere HTTPS, cookie Secure y una revisión de despliegue. Esta entrega no publica servidores.

## Migraciones y recuperación

Leer database/MIGRACION_RENOVACION.md. La migración es explícita e idempotente y no se ejecuta al abrir el lanzador. Está restringida a las instancias locales autorizadas. Antes de ejecutarla debe existir un volcado recuperable.

## Organización y verificaciones

client/src contiene API, contexto de sesión, componentes, hooks y páginas. server/src separa configuración, validación compartida, seguridad, migración, bootstrap y API. Frontend y backend comparten las mismas reglas puras de validación.

- client: npm run typecheck, npm run lint, npm run build.
- server: npm run typecheck, npm run build.
- server: npm test ejecuta pruebas destructivas exclusivamente en r3_test del MySQL aislado 3318. Esa instancia debe estar preparada; nunca apuntar estas pruebas a datos habituales.
- Los ejecutores de navegador, resultados y capturas se conservan en LANZADORES TRABAJOS/logs/RENOVACION_R3_LOCAL_EVIDENCIAS.
- No se instalaron ni actualizaron dependencias.

No se incorporan OAuth, verificación por correo, recuperación de contraseña olvidada, imágenes de perfil ni exportación de datos personales. No se encontró un enunciado institucional independiente; los README y la documentación académica anterior son referencias de implementación.

