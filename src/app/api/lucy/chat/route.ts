import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { guardApi } from '@/lib/apiAuth';
import { resolveTenantLucyConfig } from '@/lib/lucy/config';
import { callLucyChat, type LucyMessage } from '@/lib/lucy/client';
import { assertSafeLucyUrl, LucyUrlSecurityError } from '@/lib/lucy/urlGuard';

export const dynamic = 'force-dynamic';

/**
 * POST /api/lucy/chat
 * Punto de entrada unificado para conversar con Lucy IA desde la barra flotante,
 * el editor de chatbots, bandejas o cualquier módulo de la plataforma.
 */
export async function POST(req: Request) {
  const denied = await guardApi(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const {
      userId,
      entityId,
      prompt,
      messages,
      model,
      temperature,
      maxTokens,
      testConnection,
      overrideConfig,
    } = body || {};

    if (overrideConfig?.apiUrl) {
      await assertSafeLucyUrl(String(overrideConfig.apiUrl).trim(), { allowLocalhostInDev: false });
    }

    let config =
      overrideConfig?.apiUrl
        ? {
            apiUrl: String(overrideConfig.apiUrl).trim(),
            apiKey: String(overrideConfig.apiKey || '').trim(),
            model: String(overrideConfig.model || 'lucy-core').trim(),
            source: 'tenant' as const,
          }
        : await resolveTenantLucyConfig(db, userId, entityId);

    if (!config) {
      return NextResponse.json(
        {
          error: 'Lucy IA aún no está conectada. Configura la URL y API Key en Integraciones → Lucy IA o en .env.local.',
          code: 'LUCY_NOT_CONNECTED',
          configured: false,
        },
        { status: 422 }
      );
    }

    const normalizedMessages: LucyMessage[] = Array.isArray(messages) && messages.length > 0
      ? messages
          .filter((m: any) => m && typeof m.content === 'string' && m.content.trim())
          .map((m: any) => ({
            role: m.role === 'system' || m.role === 'assistant' ? m.role : 'user',
            content: String(m.content).trim(),
          }))
      : [
          {
            role: 'system',
            content:
              'Eres Lucy, la inteligencia artificial oficial de elizmey. Respondes en español de forma clara, útil y concisa, especializada en mensajería automática, WhatsApp, chatbots, difusiones y CRM.',
          },
          {
            role: 'user',
            content: testConnection
              ? 'Responde únicamente: Lucy conectada correctamente.'
              : String(prompt || '').trim(),
          },
        ];

    if (!normalizedMessages.some((m) => m.role === 'user' && m.content.length > 0)) {
      return NextResponse.json({ error: 'Escribe un mensaje para Lucy.' }, { status: 400 });
    }

    const result = await callLucyChat({
      config,
      messages: normalizedMessages,
      model: model || config.model,
      temperature: typeof temperature === 'number' ? temperature : 0.4,
      maxTokens: typeof maxTokens === 'number' ? maxTokens : 1500,
      timeoutMs: testConnection ? 12_000 : undefined,
      metadata: {
        userId: userId || null,
        entityId: entityId || null,
        platform: 'elizmey',
      },
    });

    return NextResponse.json({
      success: true,
      provider: 'lucy',
      reply: result.text,
      model: result.model,
    });
  } catch (error: any) {
    if (error instanceof LucyUrlSecurityError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status: 400 }
      );
    }

    const status = error?.response?.status;
    const remoteMsg =
      error?.response?.data?.error?.message ||
      error?.response?.data?.message ||
      error?.message ||
      'No se pudo conectar con el servidor de Lucy IA.';

    console.error('[api/lucy/chat] error:', status || '', remoteMsg);

    return NextResponse.json(
      {
        error: `Error al comunicarse con Lucy IA: ${String(remoteMsg).slice(0, 200)}`,
        code: 'LUCY_REQUEST_FAILED',
      },
      { status: status && status >= 400 && status < 500 ? status : 502 }
    );
  }
}
