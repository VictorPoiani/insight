#!/usr/bin/env node
// Descriptografa um backup do Insight baixado do R2 e gera o JSON.
// Uso: BACKUP_ENCRYPTION_KEY=... node scripts/backup-decrypt.mjs insight-AAAA.bin saida.json
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const [, , input, output = 'backup.json'] = process.argv;
const keyB64 = process.env.BACKUP_ENCRYPTION_KEY;
if (!input || !keyB64) {
  console.error('Uso: BACKUP_ENCRYPTION_KEY=... node scripts/backup-decrypt.mjs <arquivo.bin> [saida.json]');
  process.exit(1);
}
const file = fs.readFileSync(input);
if (file.subarray(0, 5).toString() !== 'INSB1') throw new Error('Arquivo não é um backup do Insight.');
const key = Buffer.from(keyB64.trim(), 'base64');
const d = crypto.createDecipheriv('aes-256-gcm', key, file.subarray(5, 17));
d.setAuthTag(file.subarray(17, 33));
const gz = Buffer.concat([d.update(file.subarray(33)), d.final()]);
fs.writeFileSync(output, zlib.gunzipSync(gz));
const data = JSON.parse(fs.readFileSync(output, 'utf8'));
console.log(`OK: ${Object.keys(data.tables).length} tabelas, ${data.auth_users.length} contas → ${output}`);
