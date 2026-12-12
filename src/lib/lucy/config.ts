import type { Firestore } from 'firebase-admin/firestore';
import { hasAdminCredentials } from '@/lib/firebase-admin';
import { LUCY_DEFAULT_MODEL, LUCY_MODELS } from './constants';

export { LUCY_DEFAULT_MODEL, LUCY_MODELS };

export interface LucyConfig {
  apiUrl: string;
  apiKey: string;
  model: string;
  source: 'tenant' | 'env';
}

export function getEnvLucyConfig(): LucyConfig | null {
  const apiUrl = (process.env.LUCY_API_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.LUCY_API_KEY || '').trim();
  const model = (process.env.LUCY_MODEL || LUCY_DEFAULT_MODEL).trim();

  if (!apiUrl) return null;

  return {
    apiUrl,
    apiKey,
    model,
    source: 'env',
  };
}

/**
 * Resuelve la configuración de Lucy IA para una entidad.
 * Prioridad:
 * 1. Firestore: users/{userId}/entities/{entityId}/integrations/lucy (Connected)
 * 2. Variables de entorno del servidor: LUCY_API_URL + LUCY_API_KEY + LUCY_MODEL
 */
export async function resolveTenantLucyConfig(
  db: Firestore | null,
  userId?: string | null,
  entityId?: string | null
): Promise<LucyConfig | null> {
  if (db && userId && entityId && hasAdminCredentials()) {
    try {
      const snap = await db
        .doc(`users/${userId}/entities/${entityId}/integrations/lucy`)
        .get();

      if (snap.exists) {
        const data = snap.data() || {};
        if (data.status === 'Connected') {
          const apiUrl = String(data.apiUrl || data.endpoint || process.env.LUCY_API_URL || '')
            .trim()
            .replace(/\/+$/, '');
          const apiKey = String(data.apiKey || process.env.LUCY_API_KEY || '').trim();
          const model = String(data.model || process.env.LUCY_MODEL || LUCY_DEFAULT_MODEL).trim();

          if (apiUrl) {
            return {
              apiUrl,
              apiKey,
              model,
              source: 'tenant',
            };
          }
        }
      }
    } catch (err) {
      console.warn('[LucyConfig] Firestore lookup failed:', err);
    }
  }

  return getEnvLucyConfig();
}
