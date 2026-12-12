/**
 * Style-only rewriter for flow outbound text.
 * Never chooses the next node — only rephrases an already-approved message.
 */
import crypto from 'crypto';
import { callLucyText } from '@/lib/lucy/client';
import { getEnvLucyConfig, type LucyConfig } from '@/lib/lucy/config';

export type HumanizeTone = 'warm' | 'formal' | 'cercano';

export type HumanizeOutboundParams = {
    approvedText: string;
    tone?: HumanizeTone | string;
    botId?: string;
    nodeId?: string | null;
    contactName?: string | null;
    lastUserText?: string | null;
    recentTurns?: Array<{ sender?: string; text?: string }>;
    timeoutMs?: number;
    lucyConfig?: LucyConfig | null;
};

const DEFAULT_TIMEOUT_MS = 1800;
const cache = new Map<string, string>();
const CACHE_MAX = 200;

function cacheKey(params: HumanizeOutboundParams): string {
    const base = [
        params.botId || '',
        params.nodeId || '',
        params.tone || 'warm',
        params.approvedText,
        params.contactName || '',
    ].join('|');
    return crypto.createHash('sha1').update(base).digest('hex');
}

function remember(key: string, value: string) {
    if (cache.size >= CACHE_MAX) {
        const first = cache.keys().next().value;
        if (first) cache.delete(first);
    }
    cache.set(key, value);
}

function buildPrompt(params: HumanizeOutboundParams): string {
    const tone = params.tone || 'warm';
    const toneHint =
        tone === 'formal'
            ? 'Tono formal y profesional, sin ser frío.'
            : tone === 'cercano'
              ? 'Tono cercano y conversacional, como un asesor amable por WhatsApp.'
              : 'Tono cálido y humano, natural para WhatsApp.';

    const recent = (params.recentTurns || [])
        .slice(-4)
        .map((m) => `${m.sender === 'user' || m.sender === 'contact' ? 'Usuario' : 'Agente'}: ${String(m.text || '').slice(0, 160)}`)
        .join('\n');

    return `Eres un reescritor de tono. NO eres un agente libre.

Tu ÚNICA tarea: reformular el MENSAJE APROBADO para que suene más humano, manteniendo exactamente la misma intención, datos y pregunta.

Reglas estrictas:
- Conserva hechos, precios, nombres, ciudades, enlaces y variables ya resueltas.
- No añadas preguntas nuevas, ofertas, tips ni CTAs extras.
- No respondas al usuario fuera de este mensaje; no inventes respuestas a temas ajenos.
- Longitud similar (±30%).
- Mismo idioma que el mensaje aprobado.
- Devuelve SOLO el texto final, sin comillas ni explicación.

Estilo: ${toneHint}
${params.contactName ? `Nombre del contacto (si ayuda a saludar, úsalo con naturalidad solo si el original ya saluda o pide nombre): ${params.contactName}` : ''}
${params.lastUserText ? `Último mensaje del usuario (contexto breve, no lo contestes aparte): ${String(params.lastUserText).slice(0, 200)}` : ''}
${recent ? `Turnos recientes:\n${recent}` : ''}

MENSAJE APROBADO:
${params.approvedText}`;
}

function sanitizeResult(original: string, candidate: string): string | null {
    const cleaned = candidate
        .replace(/^["'«»]+|["'«»]+$/g, '')
        .replace(/^Texto final:\s*/i, '')
        .trim();
    if (!cleaned) return null;
    if (cleaned.length > original.length * 2.2 + 40) return null;
    // Reject if model clearly went off-script with meta commentary
    if (/^(claro|por supuesto|como ia|no puedo)/i.test(cleaned) && cleaned.length > original.length * 1.5) {
        return null;
    }
    return cleaned;
}

/**
 * Returns a humanized version of approvedText via Lucy IA, or the original on any failure/timeout.
 */
export async function humanizeOutboundText(params: HumanizeOutboundParams): Promise<string> {
    const approved = String(params.approvedText || '').trim();
    if (!approved) return params.approvedText || '';

    const key = cacheKey(params);
    const hit = cache.get(key);
    if (hit) return hit;

    const lucyConfig = params.lucyConfig || getEnvLucyConfig();
    if (!lucyConfig) {
        console.warn('[humanizeOutbound] Lucy IA no configurada — usando texto original');
        return params.approvedText;
    }

    const timeoutMs = params.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const prompt = buildPrompt(params);

    try {
        const raw = await callLucyText(prompt, lucyConfig, {
            systemPrompt: 'Eres Lucy, reescritora de tono para mensajes de WhatsApp en elizmey. Devuelve solo el texto final.',
            timeoutMs,
            temperature: 0.45,
            maxTokens: 320,
        });

        const safe = sanitizeResult(approved, raw);
        if (!safe) {
            console.warn('[humanizeOutbound] Salida vacía de Lucy IA — usando texto original');
            return params.approvedText;
        }
        console.log(
            `[humanizeOutbound] lucy ok bot=${params.botId || '-'} node=${params.nodeId || '-'} ` +
                `orig=${approved.slice(0, 40)}… → ${safe.slice(0, 40)}…`
        );
        remember(key, safe);
        return safe;
    } catch (err: any) {
        console.warn(
            `[humanizeOutbound] Lucy fallback a texto original: ${err?.code || err?.message || err}`
        );
        return params.approvedText;
    }
}

export function shouldHumanizeOutbound(options: {
    humanizeToneEnabled?: boolean;
    content?: string;
    skipHumanize?: boolean;
    type?: string;
}): boolean {
    if (!options.humanizeToneEnabled) return false;
    if (options.skipHumanize) return false;
    const content = String(options.content || '').trim();
    if (!content) return false;
    const type = options.type;
    if (!type || type === 'text' || type === 'quick_reply' || type === 'list') return true;
    // captions for media still pass type=image etc. with content — allow those
    if (['image', 'video', 'audio', 'document'].includes(String(type))) return true;
    return false;
}
