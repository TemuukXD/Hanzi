import * as SQLite from 'expo-sqlite';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { initUserProgressSchema, type SqlExecutor } from './hanzi-queries';

const DICT_ASSET = require('../../assets/hanzi.db');
const DICT_FILENAME = 'hanzi-v1.db';
const PROGRESS_DB_NAME = 'user_progress.db';

let dbPromise: Promise<SqlExecutor> | null = null;

async function ensureDictionaryFile(): Promise<string> {
  const dbDir = new Directory(Paths.document, 'SQLite');
  if (!dbDir.exists) {
    dbDir.create({ intermediates: true, idempotent: true });
  }

  const targetFile = new File(dbDir, DICT_FILENAME);
  if (!targetFile.exists) {
    const asset = Asset.fromModule(DICT_ASSET);
    await asset.downloadAsync();
    if (!asset.localUri) {
      throw new Error('Failed to resolve bundled hanzi.db asset URI');
    }
    const sourceUri = asset.localUri.startsWith('file://')
      ? asset.localUri
      : `file://${asset.localUri}`;
    const sourceFile = new File(sourceUri);
    sourceFile.copy(targetFile);
  }

  return decodeURIComponent(targetFile.uri.replace(/^file:\/\//, ''));
}

async function openAppDatabase(): Promise<SqlExecutor> {
  const dictPath = await ensureDictionaryFile();
  const db = await SQLite.openDatabaseAsync(PROGRESS_DB_NAME);
  await db.execAsync(`ATTACH DATABASE '${dictPath.replace(/'/g, "''")}' AS dict;`);

  const executor: SqlExecutor = {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: (sql, params = []) => db.runAsync(sql, params),
    getFirstAsync: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.getFirstAsync<T>(sql, params),
    getAllAsync: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.getAllAsync<T>(sql, params),
  };

  await initUserProgressSchema(executor);
  return executor;
}

export function getHanziDatabase(): Promise<SqlExecutor> {
  if (!dbPromise) {
    dbPromise = openAppDatabase();
  }
  return dbPromise;
}
