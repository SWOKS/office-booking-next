import { pool, type UserCredentialsRow } from './db';
import { hashPassword, isPasswordHash } from './passwords';

async function migratePasswords() {
  const client = await pool.connect();
  let migrated = 0;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<Pick<UserCredentialsRow, 'id' | 'password'>>(
      'SELECT id, password FROM users ORDER BY id FOR UPDATE',
    );
    for (const { id, password } of rows) {
      if (isPasswordHash(password)) continue;
      const hash = await hashPassword(password, { legacyTrim: true });
      await client.query<never, [hash: string, id: number]>('UPDATE users SET password = $1 WHERE id = $2', [hash, id]);
      migrated++;
    }
    await client.query('COMMIT');
    console.log(`Пароли переведены на scrypt: ${migrated}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

migratePasswords()
  .catch(() => {
    console.error('Миграция паролей не выполнена. Проверьте конфигурацию PostgreSQL и права пользователя');
    process.exitCode = 1;
  })
  .finally(() => pool.end());
