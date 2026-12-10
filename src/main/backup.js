'use strict';

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const Database = require('better-sqlite3');

const SQLITE_MAGIC = Buffer.from('SQLite format 3\0', 'ascii');

function isSqliteFile(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(16);
      const n = fs.readSync(fd, buf, 0, 16, 0);
      return n >= 16 && buf.equals(SQLITE_MAGIC);
    } finally {
      fs.closeSync(fd);
    }
  } catch (e) {
    return false;
  }
}

// Validate a staged copy before touching the open database. The final
// rename stays on the same volume and replaces the live file in one step.
function restoreDatabase(livePath, backupPath, { safetyDir, closeLive } = {}) {
  if (!backupPath || !fs.existsSync(backupPath)) {
    const err = new Error('找不到备份文件');
    err.code = 'ENOENT';
    throw err;
  }
  if (!isSqliteFile(backupPath)) {
    const err = new Error('备份文件不是有效的 SQLite 数据库，已拒绝恢复，当前数据未改动');
    err.code = 'EINVAL';
    throw err;
  }
  const liveExists = fs.existsSync(livePath);
  if (liveExists && fs.realpathSync(livePath) === fs.realpathSync(backupPath)) {
    throw new Error('请选择独立的备份文件，不能恢复正在使用的数据库。');
  }
  if (['-wal', '-journal'].some((suffix) => fs.existsSync(backupPath + suffix))) {
    throw new Error('所选文件有未合并的 SQLite 日志，请选择独立的 TraceHub 备份。');
  }

  const liveDir = path.dirname(livePath);
  const stagingDir = fs.mkdtempSync(path.join(liveDir, '.tracehub-restore-'));
  let safety = null;
  try {
    const staged = path.join(stagingDir, 'hub.sqlite');
    fs.copyFileSync(backupPath, staged);
    validateBackup(staged);
    if (closeLive) closeLive();
    if (['-wal', '-shm', '-journal'].some((suffix) => fs.existsSync(livePath + suffix))) {
      throw new Error('当前数据库仍有 SQLite 日志，已取消恢复。请退出其他使用此数据库的程序后重试。');
    }
    if (liveExists) {
      const dir = safetyDir || liveDir;
      fs.mkdirSync(dir, { recursive: true });
      safety = path.join(dir, `hub-prerestore-${Date.now()}-${randomUUID()}.sqlite`);
      fs.copyFileSync(livePath, safety, fs.constants.COPYFILE_EXCL);
    }
    fs.renameSync(staged, livePath);
    return { ok: true, safety };
  } finally {
    try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

function validateBackup(filePath) {
  let db;
  try {
    db = new Database(filePath, { readonly: true, fileMustExist: true });
    if (db.pragma('quick_check(1)', { simple: true }) !== 'ok') throw new Error('integrity check failed');
    db.prepare('SELECT url, visit_time, browser, profile FROM visits LIMIT 0').get();
    db.prepare('SELECT key, value FROM meta LIMIT 0').get();
  } catch (err) {
    throw new Error('所选文件不是有效的 TraceHub SQLite 备份，当前数据未改动。', { cause: err });
  } finally {
    if (db) db.close();
  }
}

module.exports = { isSqliteFile, restoreDatabase, SQLITE_MAGIC };
