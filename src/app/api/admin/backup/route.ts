import { NextRequest, NextResponse } from 'next/server';
import zlib from 'node:zlib';
import { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { encryptBackup } from '@/lib/backup/crypto';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const KEEP = 8; // ~2 meses de cópias semanais
const PAGE = 1000;

function r2() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID!.trim()}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

/**
 * Backup completo do banco (tabelas públicas + contas), comprimido e criptografado,
 * salvo no R2. Cron semanal da Vercel (Bearer CRON_SECRET) ou admin logado.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const isCron = Boolean(secret) && req.headers.get('authorization') === `Bearer ${secret}`;
  if (!isCron) {
    const supabase = await createServerSupabase();
    const { data: isAdmin } = await supabase.rpc('is_insight_admin');
    if (!isAdmin) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  const key = process.env.BACKUP_ENCRYPTION_KEY;
  const prefixSecret = process.env.BACKUP_PREFIX;
  if (!key || !prefixSecret) return NextResponse.json({ error: 'Backup não configurado.' }, { status: 500 });

  const started = Date.now();
  const admin = createAdminClient();
  const { data: tables, error: tErr } = await admin.rpc('backup_table_list');
  if (tErr || !Array.isArray(tables)) return NextResponse.json({ error: 'Falha ao listar tabelas.' }, { status: 500 });

  const dump: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  const failed: string[] = [];
  for (const t of tables as string[]) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin.from(t).select('*').range(from, from + PAGE - 1);
      if (error) {
        failed.push(t);
        break;
      }
      rows.push(...(data || []));
      if (!data || data.length < PAGE) break;
    }
    dump[t] = rows;
    counts[t] = rows.length;
  }

  // contas (auth): necessárias para religar perfis numa restauração
  const users: unknown[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    users.push(
      ...data.users.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        email_confirmed_at: u.email_confirmed_at,
        user_metadata: u.user_metadata,
        app_metadata: u.app_metadata,
      }))
    );
    if (data.users.length < 1000) break;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const json = Buffer.from(JSON.stringify({ version: 1, created_at: new Date().toISOString(), tables: dump, auth_users: users }));
  const body = encryptBackup(zlib.gzipSync(json, { level: 9 }), key);
  const prefix = `_backups/${prefixSecret.trim()}/`;
  const objectKey = `${prefix}insight-${stamp}.bin`;

  const s3 = r2();
  const bucket = process.env.R2_BUCKET_NAME!.trim();
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: body, ContentType: 'application/octet-stream' }));

  // mantém só as cópias mais recentes
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
  const old = (listed.Contents || [])
    .filter((o) => o.Key)
    .sort((a, b) => String(b.Key).localeCompare(String(a.Key)))
    .slice(KEEP);
  if (old.length) {
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: old.map((o) => ({ Key: o.Key! })) } }));
  }

  return NextResponse.json({
    ok: failed.length === 0,
    file: objectKey.replace(prefixSecret.trim(), '…'),
    bytes: body.length,
    tables: Object.keys(counts).length,
    rows: Object.values(counts).reduce((a, b) => a + b, 0),
    users: users.length,
    failed,
    removed_old: old.length,
    ms: Date.now() - started,
  });
}
