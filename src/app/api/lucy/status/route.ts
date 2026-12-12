import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { resolveTenantLucyConfig, LUCY_MODELS } from '@/lib/lucy/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/lucy/status?userId=...&entityId=...
 * Verifica si Lucy IA está configurada para la entidad o a nivel de servidor.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  const entityId = searchParams.get('entityId');

  const config = await resolveTenantLucyConfig(db, userId, entityId);

  return NextResponse.json({
    provider: 'lucy',
    configured: Boolean(config),
    source: config?.source || null,
    model: config?.model || 'lucy-core',
    models: LUCY_MODELS,
  });
}
