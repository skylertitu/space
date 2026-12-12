import { NextResponse } from 'next/server';
import { hasAdminCredentials } from '@/lib/firebase-admin';

export const dynamic = 'force-dynamic';

function isConfigured(value?: string | null): boolean {
    const clean = (value || '').replace(/["']/g, '').trim();
    if (!clean) return false;
    if (/^(your_|tu_|placeholder|changeme|xxx)/i.test(clean)) return false;
    return true;
}

export interface IntegrationAvailability {
    available: boolean;
    reason?: string;
}

/**
 * GET /api/integrations/availability
 * Devuelve qué integraciones tienen su infraestructura lista en el servidor.
 * No expone ningún secreto: solo banderas booleanas para activar/grisar tarjetas en la UI.
 */
export async function GET() {
    const hasAdmin = hasAdminCredentials();

    const hasMetaAppId = isConfigured(process.env.NEXT_PUBLIC_META_APP_ID);
    const hasMetaAppSecret = isConfigured(process.env.META_APP_SECRET);
    const hasMetaReady = hasMetaAppId && hasMetaAppSecret;

    const hasGmailClientId = isConfigured(process.env.GMAIL_CLIENT_ID);
    const hasGmailClientSecret = isConfigured(process.env.GMAIL_CLIENT_SECRET);
    const hasGmailReady = hasGmailClientId && hasGmailClientSecret && hasAdmin;

    const availability: Record<string, IntegrationAvailability> = {
        whatsapp: {
            available: true,
        },
        telegram: {
            available: true,
        },
        stripe: {
            available: true,
        },
        lucy: {
            available: true,
        },
        messenger: hasMetaReady
            ? { available: true }
            : {
                  available: false,
                  reason: 'Se activará automáticamente al configurar NEXT_PUBLIC_META_APP_ID y META_APP_SECRET.',
              },
        instagram: hasMetaReady
            ? { available: true }
            : {
                  available: false,
                  reason: 'Se activará automáticamente al configurar NEXT_PUBLIC_META_APP_ID y META_APP_SECRET.',
              },
        gmail: hasGmailReady
            ? { available: true }
            : {
                  available: false,
                  reason: !hasGmailClientId || !hasGmailClientSecret
                      ? 'Se activará automáticamente al configurar GMAIL_CLIENT_ID y GMAIL_CLIENT_SECRET.'
                      : 'Falta configurar Firebase Admin en el servidor para guardar la conexión de Gmail.',
              },
        x_twitter: {
            available: false,
            reason: 'Integración oficial con X (OAuth 2.0) en preparación.',
        },
    };

    return NextResponse.json({ availability });
}
