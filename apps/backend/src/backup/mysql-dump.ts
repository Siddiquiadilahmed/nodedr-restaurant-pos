import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

interface Conn {
  args: string[];
  env: NodeJS.ProcessEnv;
  database: string;
}

// Builds mysql/mysqldump connection args from DATABASE_URL. The password goes
// through MYSQL_PWD so it never appears in the process list.
function connection(): Conn {
  const url = new URL(process.env.DATABASE_URL!);
  const args = [
    '-h',
    decodeURIComponent(url.hostname),
    '-P',
    url.port || '3306',
    '-u',
    decodeURIComponent(url.username),
  ];
  return {
    args,
    env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) },
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
  };
}

/** Full logical dump (schema + data) to a .sql file via mysqldump. */
export async function dumpDatabase(outFile: string): Promise<void> {
  const c = connection();
  await execFileAsync(
    'mysqldump',
    [
      ...c.args,
      '--single-transaction',
      '--no-tablespaces',
      '--routines',
      '--default-character-set=utf8mb4',
      '--result-file',
      outFile,
      c.database,
    ],
    { env: c.env, maxBuffer: 1024 * 1024 * 64 },
  );
}

/** Restores a dump made by dumpDatabase(); it drops/recreates each table. */
export async function restoreDatabase(dumpFile: string): Promise<void> {
  const c = connection();
  await execFileAsync(
    'mysql',
    [
      ...c.args,
      '--default-character-set=utf8mb4',
      c.database,
      '-e',
      `source ${dumpFile.replaceAll('\\', '/')}`,
    ],
    { env: c.env, maxBuffer: 1024 * 1024 * 64 },
  );
}
