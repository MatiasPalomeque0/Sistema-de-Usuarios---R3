# Migración local de R3 — 9 de diciembre de 2026

## Punto de partida

users tenía id INT UNSIGNED, name VARCHAR(100), email VARCHAR(160), password_hash VARCHAR(255), created_at TIMESTAMP, PRIMARY KEY(id) y UNIQUE(email). Dos cuentas originales. No existían roles, apellidos separados ni username.

No se interpreta automáticamente el nombre completo anterior como nombre y apellido. No se reemplazan sus IDs, emails, hashes ni fechas. No se generan usernames ficticios para personas existentes.

## Cambios aditivos

server/src/migrate.ts toma GET_LOCK por esquema, comprueba colisiones de LOWER(TRIM(email)) y agrega únicamente lo faltante:

- last_name nullable y username ASCII nullable. UNIQUE(username), con comparación sin distinguir mayúsculas. Varios NULL permiten completar las cuentas antiguas sin inventar identificadores.
- bio de hasta 300 caracteres, role ENUM(user,admin) con valor user, is_active activo y version para concurrencia.
- email_key generado con LOWER(TRIM(email)), restricción UNIQUE e índice de acceso por rol/estado/ID.
- updated_at con actualización automática.
- r3_sessions con hash del token, FK a users, expiración y revocación.
- r3_audit con IDs de responsable y afectado, acción, resultado y fecha. Sin hashes, contraseñas, tokens ni FK que borre el historial al eliminar una cuenta.
- r3_guard contiene una fila usada como exclusión mutua transaccional para cambios de cuentas.

La comparación de email conserva la collation MySQL existente, además de la normalización a minúsculas y trim. Las comprobaciones previas no sustituyen a los índices UNIQUE. Si hay colisiones se detiene la migración antes del DDL. Los usernames nuevos se normalizan a minúsculas. No hay namespace de usernames reservado necesario para las rutas, que utilizan IDs numéricos; el rol nunca se infiere del nombre.

## Evidencia y aplicación

Se exportó el esquema habitual con mysqldump y se restauró en r3_restore de una instancia nueva y aislada en 3318. Antes de modificar la instancia habitual se compararon todos los valores originales mediante SHA-256 y se aplicó dos veces la migración sobre la restauración. Después de migrar se volvieron a comparar explícitamente los cinco campos originales. El resultado fue idéntico.

La migración se aplicó a sistema_usuarios_r3 en 3308 con credenciales administrativas temporales en el entorno del proceso. No se modificó el lanzador ni se almacenaron esas credenciales en scripts. Las pruebas destructivas usan r3_test, nunca las cuentas habituales. Aiven no recibió migraciones.

## Transacciones y consistencia

MySQL hace commit implícito del DDL. Por eso no se presenta el cambio de esquema como una transacción reversible de una sola pieza. Cada paso es idempotente, se comprueba la existencia de columnas/índices y no se elimina información.

En el uso normal las altas, modificaciones, revocaciones administrativas y auditoría sí comparten una transacción InnoDB. El bloqueo de r3_guard precede a la consulta de permisos actuales y al conteo del último administrador. Las modificaciones y eliminaciones comprueban version. Un fallo en auditoría revierte la operación.

## Recuperación y reversión

Respaldo inicial: C:/Users/matia/AppData/Local/Trabajos_Lanzadores_Definitivos/Respaldos/R3-Renovacion-20261209-1796850273456/sistema_usuarios_r3.sql. Los manifiestos y comprobantes de restauración están junto al respaldo y en la carpeta de evidencia.

1. Conservar un nuevo volcado completo de la versión actual antes de cualquier reversión.
2. Restaurar el volcado elegido en otro esquema/instancia aislada, nunca encima de la base habitual como primer paso.
3. Comparar estructura, cantidad de filas e integridad de todos los registros. Las pruebas de esta entrega verificaron esa restauración.
4. Antes de nuevas escrituras posteriores a la renovación, el volcado inicial permite recuperar exactamente el estado anterior junto con las copias originales del código.
5. Después de crear cuentas o cambiar contraseñas en la versión renovada, restaurar solo el volcado inicial perdería esos cambios. No hacerlo automáticamente. Priorizar una corrección hacia adelante o una recuperación del volcado actual, con conciliación explícita de los cambios.
6. El código antiguo verifica solo bcrypt. Las contraseñas nuevas scrypt no pueden convertirse en bcrypt sin conocerlas. No degradar el código de autenticación sin conservar soporte para ambos algoritmos.
7. No ejecutar DROP de las columnas nuevas ni volver a importar database/schema.sql sobre datos existentes. No hay un rollback destructivo automático.

## Primera administración

Se requiere una cuenta nueva elegida expresamente por el titular. El registro público deja role=user. La designación se realiza offline mediante bootstrap-admin y queda auditada, siempre que no exista otro administrador activo. No se añade una ruta pública de bootstrap ni se establece una contraseña predeterminada. Las cuentas originales mantienen role=user.

## Aiven

Esta migración bloquea hosts remotos y puertos distintos de 3308/3318. Una adaptación futura requerirá aprobación, revisión independiente del esquema remoto y su modelo de roles, copia completa, ensayo aislado y preservación del TLS/CA existentes. No ejecutar esta migración directamente sobre el esquema de Aiven.

