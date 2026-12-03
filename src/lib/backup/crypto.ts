import crypto from 'node:crypto';

/**
 * Formato do arquivo de backup: "INSB1" + iv(12) + tag(16) + dados(AES-256-GCM sobre JSON gzip).
 * A chave (BACKUP_ENCRYPTION_KEY) tem 32 bytes em base64.
 */
const MAGIC = Buffer.from('INSB1');

function keyFrom(b64: string): Buffer {
  const key = Buffer.from(b64.trim(), 'base64');
  if (key.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY deve ter 32 bytes em base64.');
  return key;
}

export function encryptBackup(gz: Buffer, keyB64: string): Buffer {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyFrom(keyB64), iv);
  const data = Buffer.concat([c.update(gz), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), data]);
}

export function decryptBackup(file: Buffer, keyB64: string): Buffer {
  if (!file.subarray(0, 5).equals(MAGIC)) throw new Error('Arquivo não é um backup do Insight.');
  const iv = file.subarray(5, 17);
  const tag = file.subarray(17, 33);
  const d = crypto.createDecipheriv('aes-256-gcm', keyFrom(keyB64), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(file.subarray(33)), d.final()]);
}
