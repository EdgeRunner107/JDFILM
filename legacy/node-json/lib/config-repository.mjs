import { readFile, mkdir, open, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { validateConfig } from '../public/config-schema.js';

export class ConfigError extends Error {
  constructor(message, status = 500, errors = []) { super(message); this.status = status; this.errors = errors; }
}
// Replace this factory with another implementation of loadConfig/saveConfig for a future DB.
export function createConfigRepository({ filePath, defaultsPath }) {
  const file = resolve(filePath);
  let queue = Promise.resolve();
  let initializing;
  async function readValid(path) {
    let config;
    try { config = JSON.parse(await readFile(path, 'utf8')); }
    catch (err) { if (err.code === 'ENOENT') throw err; throw new ConfigError('설정 파일을 읽을 수 없습니다. 원본을 보존한 상태로 JSON 파일을 복구하세요.'); }
    const errors = validateConfig(config);
    if (errors.length) throw new ConfigError('저장된 설정이 손상되었습니다. 백업 또는 내보낸 JSON으로 복구하세요.', 500, errors);
    return config;
  }
  async function loadConfig() {
    if (initializing) await initializing;
    try { return await readValid(file); }
    catch (err) {
      if (err.code !== 'ENOENT') throw err;
      if (!initializing) initializing = (async () => {
        const initial = await readValid(defaultsPath);
        await mkdir(dirname(file), { recursive: true });
        try {
          const handle = await open(file, 'wx', 0o600);
          try { await handle.writeFile(JSON.stringify(initial, null, 2) + '\n'); await handle.sync(); } finally { await handle.close(); }
        } catch (e) { if (e.code !== 'EEXIST') throw new ConfigError('설정 파일을 초기화할 수 없습니다. 저장 경로의 쓰기 권한을 확인하세요.'); }
      })();
      try { await initializing; } finally { initializing = undefined; }
      return readValid(file);
    }
  }
  function saveConfig(config, expectedRevision) {
    const operation = queue.then(async () => {
      const errors = validateConfig(config);
      if (errors.length) throw new ConfigError('입력값을 확인하세요.', 422, errors);
      const previous = await loadConfig();
      if (expectedRevision !== previous.revision || config.revision !== expectedRevision) throw new ConfigError('다른 편집 내용이 먼저 저장되었습니다. 초안을 내보낸 후 저장된 설정을 다시 불러오세요.', 409);
      const next = { ...config, revision: previous.revision + 1, updatedAt: new Date().toISOString() };
      const temporary = `${file}.${randomUUID()}.tmp`;
      try {
        const handle = await open(temporary, 'wx', 0o600);
        try { await handle.writeFile(JSON.stringify(next, null, 2) + '\n'); await handle.sync(); } finally { await handle.close(); }
        // Backup errors also prevent reporting success; the original stays intact.
        const backupTemp = `${temporary}.bak`;
        try {
          const backup = await open(backupTemp, 'wx', 0o600);
          try { await backup.writeFile(JSON.stringify(previous, null, 2) + '\n'); await backup.sync(); } finally { await backup.close(); }
          await rename(backupTemp, `${file}.bak`);
        } finally { await unlink(backupTemp).catch(() => {}); }
        await rename(temporary, file);
      } catch { throw new ConfigError('파일 저장에 실패했습니다. 쓰기 권한과 디스크 공간을 확인하세요. 기존 설정은 유지됩니다.'); }
      finally { await unlink(temporary).catch(() => {}); }
      return next;
    });
    queue = operation.catch(() => {});
    return operation;
  }
  return { loadConfig, saveConfig };
}
