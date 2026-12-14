/**
 * Archivo: migrate.ts
 * Proyecto: R3 local.
 * Propósito: migración idempotente de la copia MySQL local; no se ejecuta contra Aiven.
 */
import { pool } from './configuracion/baseDatos.js';
import { env } from './configuracion/entorno.js';
import type { RowDataPacket } from 'mysql2';
export async function migrate() {
  if(!['127.0.0.1','localhost'].includes(env.db.host)||![3308,3318].includes(env.db.port)||!['sistema_usuarios_r3','r3_restore','r3_test'].includes(env.db.database))throw new Error('Esta migración solo admite la instancia local o su copia aislada.');
  const c = await pool.getConnection();
  try {
    const [[lock]] = await c.query<RowDataPacket[]>("SELECT GET_LOCK(CONCAT(DATABASE(), ':r3-migration'), 15) AS acquired");
    if (!lock.acquired) throw new Error('Otra migración está en curso');
    const [collisions] = await c.query<RowDataPacket[]>("SELECT 1 FROM users GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1 LIMIT 1");
    if (collisions.length) throw new Error('Hay correos equivalentes. Resolver las colisiones antes de migrar.');
    const [cols] = await c.query<RowDataPacket[]>("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users'");
    const present = new Set(cols.map(row => row.COLUMN_NAME));
    const additions: Record<string,string> = {
      last_name: 'VARCHAR(50) NULL', username: 'VARCHAR(30) CHARACTER SET ascii COLLATE ascii_general_ci NULL',
      bio: "VARCHAR(300) NOT NULL DEFAULT ''", role: "ENUM('user','admin') NOT NULL DEFAULT 'user'",
      is_active: 'BOOLEAN NOT NULL DEFAULT TRUE', version: 'INT UNSIGNED NOT NULL DEFAULT 1',
      email_key: 'VARCHAR(160) GENERATED ALWAYS AS (LOWER(TRIM(email))) STORED',
      updated_at: 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
    };
    for (const [name, definition] of Object.entries(additions)) if (!present.has(name)) await c.query('ALTER TABLE users ADD COLUMN ' + name + ' ' + definition);
    const [indexes] = await c.query<RowDataPacket[]>("SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users'");
    const keys = new Set(indexes.map(row => row.INDEX_NAME));
    if (!keys.has('uq_r3_username')) await c.query('ALTER TABLE users ADD UNIQUE KEY uq_r3_username(username)');
    if (!keys.has('uq_r3_email_key')) await c.query('ALTER TABLE users ADD UNIQUE KEY uq_r3_email_key(email_key)');
    if (!keys.has('idx_r3_access')) await c.query('ALTER TABLE users ADD KEY idx_r3_access(role,is_active,id)');
    await c.query("CREATE TABLE IF NOT EXISTS r3_sessions (token_hash CHAR(64) PRIMARY KEY,user_id INT UNSIGNED NOT NULL,expires_at DATETIME NOT NULL,revoked_at DATETIME NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,INDEX(user_id,revoked_at)) ENGINE=InnoDB");
    await c.query("CREATE TABLE IF NOT EXISTS r3_audit (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,actor_id INT UNSIGNED NULL,target_id INT UNSIGNED NULL,action VARCHAR(60) NOT NULL,result VARCHAR(20) NOT NULL DEFAULT 'success',created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX(created_at,id)) ENGINE=InnoDB");
    await c.query("CREATE TABLE IF NOT EXISTS r3_guard (id TINYINT PRIMARY KEY) ENGINE=InnoDB");
    await c.query('INSERT IGNORE INTO r3_guard VALUES (1)');
    console.log('Migración local completada. Cuentas e identificadores conservados.');
  } finally {
    await c.query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':r3-migration'))").catch(() => undefined);
    c.release();
  }
}
if (/\/migrate\.(ts|js)$/.test(process.argv[1]?.replaceAll('\\','/')??'')) {
  migrate().then(() => pool.end()).catch(() => { console.error('Migración detenida. Revisá el esquema y las colisiones.'); process.exitCode = 1; void pool.end(); });
}

