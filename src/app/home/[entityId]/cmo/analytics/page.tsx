'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    collection,
    getCountFromServer,
    getDocs,
    limit,
    orderBy,
    query,
    where,
} from 'firebase/firestore';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import {
    Activity,
    ArrowUpRight,
    Bot,
    Clock,
    Download,
    MessageSquare,
    RefreshCw,
    Send,
    Sparkles,
    User,
    Users,
    AlertTriangle,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useEntityRoute } from '@/hooks/useEntityRoute';
import { cn } from '@/lib/utils';

type RangeKey = '7d' | '30d' | '90d' | 'all';

const RANGE_OPTIONS: { key: RangeKey; label: string; days: number | null; description: string }[] = [
    { key: '7d', label: '7 días', days: 7, description: 'Últimos 7 días' },
    { key: '30d', label: '30 días', days: 30, description: 'Últimos 30 días' },
    { key: '90d', label: '90 días', days: 90, description: 'Últimos 90 días' },
    { key: 'all', label: 'Todo', days: null, description: 'Histórico completo' },
];

type ReplySample = { ms: number; bot: boolean };

type CampaignRow = {
    id: string;
    name: string;
    rawStatus: string;
    status: string;
    sent: number;
    replied: number;
    failed: number;
};

type DailyPoint = {
    dateKey: string;
    label: string;
    entrantes: number;
    respuestas: number;
};

type Summary = {
    conversations: number;
    waiting: number;
    humanReplies: number;
    botReplies: number;
    medianAll: number | null;
    medianHuman: number | null;
    medianBot: number | null;
    contacts: number;
    stageProspecting: number;
    stageInProgress: number;
    stageClosed: number;
    sent: number;
    delivered: number;
    read: number;
    replied: number;
    failed: number;
    campaigns: CampaignRow[];
    whatsapp: number;
    messenger: number;
    instagram: number;
    telegram: number;
    timeline: DailyPoint[];
    incomingMessages: number;
    outgoingMessages: number;
};

const EMPTY: Summary = {
    conversations: 0,
    waiting: 0,
    humanReplies: 0,
    botReplies: 0,
    medianAll: null,
    medianHuman: null,
    medianBot: null,
    contacts: 0,
    stageProspecting: 0,
    stageInProgress: 0,
    stageClosed: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    replied: 0,
    failed: 0,
    campaigns: [],
    whatsapp: 0,
    messenger: 0,
    instagram: 0,
    telegram: 0,
    timeline: [],
    incomingMessages: 0,
    outgoingMessages: 0,
};

function toMillis(value: unknown): number | null {
    if (value == null) return null;
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'number' && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value;
    if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isNaN(parsed) ? null : parsed;
    }
    if (typeof value === 'object') {
        const stamp = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
        if (typeof stamp.toDate === 'function') {
            const date = stamp.toDate();
            return date instanceof Date ? date.getTime() : null;
        }
        const seconds = stamp.seconds ?? stamp._seconds;
        if (typeof seconds === 'number') return seconds * 1000;
    }
    return null;
}

function asNumber(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

function median(values: number[]): number | null {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function formatDuration(ms: number | null): string {
    if (ms == null || !Number.isFinite(ms) || ms < 0) return '—';
    const minutes = Math.round(ms / 60000);
    if (minutes < 1) return '< 1 min';
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours < 48) return rest ? `${hours} h ${rest} min` : `${hours} h`;
    return `${Math.floor(hours / 24)} d`;
}

function isBroadcast(message: Record<string, unknown>): boolean {
    if (message.isBroadcast === true || message.source === 'broadcast') return true;
    const meta = message.metadata;
    return Boolean(meta && typeof meta === 'object' && (meta as { source?: string }).source === 'broadcast');
}

function isBotReply(message: Record<string, unknown>): boolean {
    if (message.nodeId) return true;
    const id = String(message.messageId || '');
    if (id.startsWith('bot_')) return true;
    const meta = message.metadata;
    if (meta && typeof meta === 'object' && (meta as { nodeId?: string }).nodeId) return true;
    return false;
}

function responseSamples(messages: unknown[], since: number): ReplySample[] {
    const timed = (Array.isArray(messages) ? messages : [])
        .map((item) => {
            const message = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            return { message, at: toMillis(message.timestamp) };
        })
        .filter((item): item is { message: Record<string, unknown>; at: number } => item.at != null)
        .sort((a, b) => a.at - b.at);

    const samples: ReplySample[] = [];
    let waitingSince: number | null = null;
    for (const { message, at } of timed) {
        if (message.sender === 'user') {
            if (at >= since && waitingSince == null) waitingSince = at;
            continue;
        }
        if (message.sender !== 'agent' || isBroadcast(message)) continue;
        if (waitingSince == null) continue;
        samples.push({ ms: Math.max(0, at - waitingSince), bot: isBotReply(message) });
        waitingSince = null;
    }
    return samples;
}

function isWaiting(messages: unknown[]): boolean {
    const timed = (Array.isArray(messages) ? messages : [])
        .map((item) => {
            const message = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            return { message, at: toMillis(message.timestamp) ?? 0 };
        })
        .filter((item) => !isBroadcast(item.message))
        .sort((a, b) => a.at - b.at);
    const last = timed[timed.length - 1];
    return Boolean(last && last.message.sender === 'user');
}

function channelOf(data: Record<string, unknown>): 'whatsapp' | 'messenger' | 'instagram' | 'telegram' {
    const raw = `${data.primary_channel || ''} ${data.channel || ''} ${data.source || ''}`.toLowerCase();
    if (raw.includes('instagram')) return 'instagram';
    if (raw.includes('messenger') || raw.includes('facebook')) return 'messenger';
    if (raw.includes('telegram')) return 'telegram';
    return 'whatsapp';
}

function campaignStatus(status: unknown): { raw: string; label: string } {
    const value = String(status || '').toLowerCase();
    if (value === 'draft') return { raw: 'draft', label: 'Borrador' };
    if (value === 'scheduled') return { raw: 'scheduled', label: 'Programada' };
    if (value === 'sending') return { raw: 'sending', label: 'Enviando' };
    if (value === 'completed') return { raw: 'completed', label: 'Completada' };
    if (value === 'failed') return { raw: 'failed', label: 'Fallida' };
    return { raw: value || 'unknown', label: status ? String(status) : 'Sin estado' };
}

function statusBadgeStyle(rawStatus: string): { dot: string; pill: string } {
    switch (rawStatus) {
        case 'completed':
            return { dot: 'bg-emerald-400', pill: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' };
        case 'sending':
            return { dot: 'bg-blue-400 animate-pulse', pill: 'bg-blue-500/10 text-blue-300 border-blue-500/20' };
        case 'scheduled':
            return { dot: 'bg-amber-400', pill: 'bg-amber-500/10 text-amber-300 border-amber-500/20' };
        case 'failed':
            return { dot: 'bg-rose-400', pill: 'bg-rose-500/10 text-rose-300 border-rose-500/20' };
        default:
            return { dot: 'bg-neutral-400', pill: 'bg-white/5 text-neutral-300 border-white/10' };
    }
}

function rollStats(stats: Record<string, unknown> | undefined) {
    const replied = asNumber(stats?.replied);
    const readOnly = asNumber(stats?.read);
    const deliveredOnly = asNumber(stats?.delivered);
    return {
        sent: asNumber(stats?.sent),
        failed: asNumber(stats?.failed),
        replied,
        read: readOnly + replied,
        delivered: deliveredOnly + readOnly + replied,
    };
}

function formatDayKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function buildTimelineBuckets(range: RangeKey): { buckets: DailyPoint[]; map: Map<string, DailyPoint>; chartSince: number } {
    const days = range === '7d' ? 7 : range === '90d' ? 30 : 14;
    const now = new Date();
    const buckets: DailyPoint[] = [];
    const map = new Map<string, DailyPoint>();

    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = formatDayKey(d);
        const label = d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
        const point: DailyPoint = { dateKey: key, label, entrantes: 0, respuestas: 0 };
        buckets.push(point);
        map.set(key, point);
    }

    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    return { buckets, map, chartSince: startDate.getTime() };
}

export default function AnalyticsPage() {
    const { currentUser } = useAuth();
    const { firestoreId, entityPath } = useEntityRoute();
    const [range, setRange] = useState<RangeKey>('30d');
    const [summary, setSummary] = useState<Summary>(EMPTY);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const activeRange = useMemo(
        () => RANGE_OPTIONS.find((opt) => opt.key === range) || RANGE_OPTIONS[1],
        [range]
    );

    const loadMetrics = useCallback(async (isManual = false) => {
        if (!currentUser?.uid || !firestoreId) return;
        if (isManual) setRefreshing(true);
        else setLoading(true);

        const tenant = `users/${currentUser.uid}/entities/${firestoreId}`;
        const since = activeRange.days != null
            ? Date.now() - activeRange.days * 24 * 60 * 60 * 1000
            : 0;

        try {
            const conversationsRef = collection(db, `${tenant}/conversations`);
            const contactsRef = collection(db, `${tenant}/contacts`);

            const [
                contactsCount,
                prospectingCount,
                inProgressCount,
                closedCount,
                broadcastsSnap,
                conversationsSnap,
            ] = await Promise.all([
                getCountFromServer(contactsRef).catch(() => null),
                getCountFromServer(query(contactsRef, where('stage', '==', 'Prospecting'))).catch(() => null),
                getCountFromServer(query(contactsRef, where('stage', '==', 'In Progress'))).catch(() => null),
                getCountFromServer(query(contactsRef, where('stage', '==', 'Closed'))).catch(() => null),
                getDocs(collection(db, `${tenant}/broadcasts`)).catch(() => null),
                getDocs(query(conversationsRef, orderBy('updatedAt', 'desc'), limit(300))).catch(() =>
                    getDocs(query(conversationsRef, limit(300))).catch(() => null)
                ),
            ]);

            const samples: ReplySample[] = [];
            let conversations = 0;
            let waiting = 0;
            let incomingMessages = 0;
            let outgoingMessages = 0;
            const channels = { whatsapp: 0, messenger: 0, instagram: 0, telegram: 0 };
            const { buckets, map: dayMap, chartSince } = buildTimelineBuckets(range);

            conversationsSnap?.forEach((docSnap) => {
                const data = docSnap.data();
                const messages = Array.isArray(data.messages) ? data.messages : [];
                const updated = toMillis(data.updatedAt) ?? toMillis(data.createdAt);
                const inWindow =
                    since === 0 ||
                    (updated != null && updated >= since) ||
                    messages.some((item) => {
                        const at = toMillis((item as { timestamp?: unknown })?.timestamp);
                        return at != null && at >= since;
                    });

                if (inWindow) {
                    conversations += 1;
                    channels[channelOf(data)] += 1;
                }
                if (isWaiting(messages)) waiting += 1;
                samples.push(...responseSamples(messages, since));

                for (const item of messages) {
                    const msg = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
                    const at = toMillis(msg.timestamp);
                    if (at == null) continue;
                    if (at >= since) {
                        if (msg.sender === 'user') incomingMessages += 1;
                        else if (msg.sender === 'agent' && !isBroadcast(msg)) outgoingMessages += 1;
                    }
                    if (at >= chartSince) {
                        const key = formatDayKey(new Date(at));
                        const bucket = dayMap.get(key);
                        if (bucket) {
                            if (msg.sender === 'user') bucket.entrantes += 1;
                            else if (msg.sender === 'agent' && !isBroadcast(msg)) bucket.respuestas += 1;
                        }
                    }
                }
            });

            let sent = 0;
            let delivered = 0;
            let read = 0;
            let replied = 0;
            let failed = 0;
            const campaigns: (CampaignRow & { created: number })[] = [];

            broadcastsSnap?.forEach((docSnap) => {
                const data = docSnap.data();
                const rolled = rollStats(data.stats);
                const created = toMillis(data.createdAt) ?? toMillis(data.launchedAt);
                const inWindow = since === 0 || created == null || created >= since;
                if (inWindow) {
                    sent += rolled.sent;
                    delivered += rolled.delivered;
                    read += rolled.read;
                    replied += rolled.replied;
                    failed += rolled.failed;
                }
                const st = campaignStatus(data.status);
                campaigns.push({
                    id: docSnap.id,
                    name: String(data.name || 'Campaña'),
                    rawStatus: st.raw,
                    status: st.label,
                    sent: rolled.sent,
                    replied: rolled.replied,
                    failed: rolled.failed,
                    created: created ?? 0,
                });
            });

            campaigns.sort((a, b) => b.created - a.created);

            const human = samples.filter((sample) => !sample.bot);
            const bot = samples.filter((sample) => sample.bot);

            setSummary({
                conversations,
                waiting,
                humanReplies: human.length,
                botReplies: bot.length,
                medianAll: median(samples.map((sample) => sample.ms)),
                medianHuman: median(human.map((sample) => sample.ms)),
                medianBot: median(bot.map((sample) => sample.ms)),
                contacts: contactsCount?.data().count ?? 0,
                stageProspecting: prospectingCount?.data().count ?? 0,
                stageInProgress: inProgressCount?.data().count ?? 0,
                stageClosed: closedCount?.data().count ?? 0,
                sent,
                delivered,
                read,
                replied,
                failed,
                campaigns: campaigns.slice(0, 6).map(({ id, name, rawStatus, status, sent: rowSent, replied: rowReplied, failed: rowFailed }) => ({
                    id,
                    name,
                    rawStatus,
                    status,
                    sent: rowSent,
                    replied: rowReplied,
                    failed: rowFailed,
                })),
                ...channels,
                timeline: buckets,
                incomingMessages,
                outgoingMessages,
            });
        } catch (error) {
            console.error('[metricas]', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [currentUser?.uid, firestoreId, activeRange.days, range]);

    useEffect(() => {
        loadMetrics(false);
    }, [loadMetrics]);

    const handleExportCsv = () => {
        const rows: string[][] = [
            ['Métrica', 'Valor'],
            ['Periodo', activeRange.description],
            ['Conversaciones', String(summary.conversations)],
            ['Esperando respuesta', String(summary.waiting)],
            ['Primera respuesta (mediana)', formatDuration(summary.medianAll)],
            ['Respuestas Equipo Humano', String(summary.humanReplies)],
            ['Primera respuesta Equipo', formatDuration(summary.medianHuman)],
            ['Respuestas Lucy / Bot', String(summary.botReplies)],
            ['Primera respuesta Bot', formatDuration(summary.medianBot)],
            ['Contactos CRM', String(summary.contacts)],
            ['Prospección', String(summary.stageProspecting)],
            ['En Progreso', String(summary.stageInProgress)],
            ['Cerrados', String(summary.stageClosed)],
            ['WhatsApp', String(summary.whatsapp)],
            ['Messenger', String(summary.messenger)],
            ['Instagram', String(summary.instagram)],
            ['Telegram', String(summary.telegram)],
            ['Campañas - Enviados', String(summary.sent)],
            ['Campañas - Entregados', String(summary.delivered)],
            ['Campañas - Leídos', String(summary.read)],
            ['Campañas - Respuestas', String(summary.replied)],
            ['Campañas - Fallos', String(summary.failed)],
        ];

        const csvContent = rows
            .map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(','))
            .join('\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `metricas_${range}_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const show = (value: number) => (loading ? '—' : value.toLocaleString('es-ES'));
    const replyRate = summary.sent > 0 ? Math.round((summary.replied / summary.sent) * 100) : 0;
    const deliveryRate = summary.sent > 0 ? Math.round((summary.delivered / summary.sent) * 100) : 0;
    const conversionRate = summary.contacts > 0 ? Math.round((summary.stageClosed / summary.contacts) * 100) : 0;

    const totalReplies = summary.humanReplies + summary.botReplies;
    const humanPct = totalReplies > 0 ? Math.round((summary.humanReplies / totalReplies) * 100) : 0;
    const botPct = totalReplies > 0 ? 100 - humanPct : 0;

    const totalChannels = summary.whatsapp + summary.messenger + summary.instagram + summary.telegram;
    const channelItems = [
        { key: 'whatsapp', label: 'WhatsApp', value: summary.whatsapp, bar: 'bg-emerald-500', dot: 'bg-emerald-400', text: 'text-emerald-300' },
        { key: 'messenger', label: 'Messenger', value: summary.messenger, bar: 'bg-blue-500', dot: 'bg-blue-400', text: 'text-blue-300' },
        { key: 'instagram', label: 'Instagram', value: summary.instagram, bar: 'bg-fuchsia-500', dot: 'bg-fuchsia-400', text: 'text-fuchsia-300' },
        { key: 'telegram', label: 'Telegram', value: summary.telegram, bar: 'bg-sky-500', dot: 'bg-sky-400', text: 'text-sky-300' },
    ];

    const funnelMax = Math.max(summary.sent, summary.failed, 1);
    const funnel = [
        { label: 'Enviados', value: summary.sent, pct: summary.sent > 0 ? 100 : 0, color: 'bg-blue-500', text: 'text-blue-300' },
        { label: 'Entregados', value: summary.delivered, pct: summary.sent > 0 ? Math.round((summary.delivered / summary.sent) * 100) : 0, color: 'bg-cyan-400', text: 'text-cyan-300' },
        { label: 'Leídos', value: summary.read, pct: summary.sent > 0 ? Math.round((summary.read / summary.sent) * 100) : 0, color: 'bg-violet-400', text: 'text-violet-300' },
        { label: 'Respondieron', value: summary.replied, pct: summary.sent > 0 ? Math.round((summary.replied / summary.sent) * 100) : 0, color: 'bg-emerald-400', text: 'text-emerald-300' },
        { label: 'Fallos', value: summary.failed, pct: summary.sent > 0 ? Math.round((summary.failed / summary.sent) * 100) : 0, color: 'bg-rose-500', text: 'text-rose-300' },
    ];

    const pipelineTotal = summary.stageProspecting + summary.stageInProgress + summary.stageClosed;
    const hasChartActivity = summary.timeline.some((p) => p.entrantes > 0 || p.respuestas > 0);

    return (
        <div className="flex h-screen w-full max-w-full bg-[#07080a] text-white font-outfit font-normal antialiased tracking-tight overflow-hidden">
            <main className="flex-1 flex flex-col px-5 sm:px-8 pt-5 pb-28 overflow-y-auto custom-scrollbar">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6 shrink-0">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl sm:text-3xl font-medium text-white tracking-tight">Métricas</h1>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.04] border border-white/10 text-neutral-400">
                                {activeRange.description}
                            </span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-500">
                            Rendimiento de atención omnicanal, base de contactos y campañas de difusión.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* Range Selector */}
                        <div className="inline-flex items-center rounded-xl bg-[#0e1015] border border-white/[0.07] p-1">
                            {RANGE_OPTIONS.map((opt) => (
                                <button
                                    key={opt.key}
                                    onClick={() => setRange(opt.key)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
                                        range === opt.key
                                            ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                                            : 'text-neutral-400 hover:text-white'
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={() => loadMetrics(true)}
                            disabled={refreshing || loading}
                            title="Actualizar métricas"
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#0e1015] border border-white/[0.07] hover:border-white/15 text-neutral-300 hover:text-white text-xs transition-all disabled:opacity-50"
                        >
                            <RefreshCw className={cn('w-3.5 h-3.5', (refreshing || loading) && 'animate-spin')} />
                            <span className="hidden sm:inline">Actualizar</span>
                        </button>

                        <button
                            onClick={handleExportCsv}
                            disabled={loading}
                            title="Exportar resumen CSV"
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#0e1015] border border-white/[0.07] hover:border-white/15 text-neutral-300 hover:text-white text-xs transition-all disabled:opacity-50"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Exportar</span>
                        </button>
                    </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 shrink-0">
                    {/* KPI 1: Conversaciones */}
                    <div className="group rounded-2xl border border-white/[0.06] bg-gradient-to-b from-[#0e1017] to-[#0a0b0f] p-5 hover:border-blue-500/25 transition-all">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">Conversaciones</span>
                            <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                                <MessageSquare className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-3xl font-semibold text-white tabular-nums">{show(summary.conversations)}</span>
                            <Link
                                href={entityPath('omnichannel')}
                                className="inline-flex items-center gap-0.5 text-[11px] text-neutral-500 hover:text-blue-400 transition-colors"
                            >
                                Bandeja <ArrowUpRight className="w-3 h-3" />
                            </Link>
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px]">
                            {summary.waiting > 0 ? (
                                <span className="inline-flex items-center gap-1.5 text-amber-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                    {show(summary.waiting)} esperando respuesta
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-emerald-400/90">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    Al día · 0 en espera
                                </span>
                            )}
                        </div>
                    </div>

                    {/* KPI 2: Primera Respuesta */}
                    <div className="group rounded-2xl border border-white/[0.06] bg-gradient-to-b from-[#0e1017] to-[#0a0b0f] p-5 hover:border-violet-500/25 transition-all">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">Primera respuesta</span>
                            <div className="w-8 h-8 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                                <Clock className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-3xl font-semibold text-white tabular-nums">
                                {loading ? '—' : formatDuration(summary.medianAll)}
                            </span>
                            <span className="text-[10px] text-neutral-500">Mediana</span>
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
                            <span>Equipo: <strong className="text-neutral-200 font-medium">{loading ? '—' : formatDuration(summary.medianHuman)}</strong></span>
                            <span>Lucy: <strong className="text-violet-300 font-medium">{loading ? '—' : formatDuration(summary.medianBot)}</strong></span>
                        </div>
                    </div>

                    {/* KPI 3: Contactos CRM */}
                    <div className="group rounded-2xl border border-white/[0.06] bg-gradient-to-b from-[#0e1017] to-[#0a0b0f] p-5 hover:border-emerald-500/25 transition-all">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">Contactos CRM</span>
                            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                                <Users className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-3xl font-semibold text-white tabular-nums">{show(summary.contacts)}</span>
                            <Link
                                href={entityPath('audiencias')}
                                className="inline-flex items-center gap-0.5 text-[11px] text-neutral-500 hover:text-emerald-400 transition-colors"
                            >
                                Audiencias <ArrowUpRight className="w-3 h-3" />
                            </Link>
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
                            <span>Cerrados: <strong className="text-emerald-300 font-medium">{show(summary.stageClosed)}</strong></span>
                            <span>Conversión: <strong className="text-white font-medium">{loading ? '—' : `${conversionRate}%`}</strong></span>
                        </div>
                    </div>

                    {/* KPI 4: Campañas */}
                    <div className="group rounded-2xl border border-white/[0.06] bg-gradient-to-b from-[#0e1017] to-[#0a0b0f] p-5 hover:border-cyan-500/25 transition-all">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">Envíos de Campañas</span>
                            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                                <Send className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-3xl font-semibold text-white tabular-nums">{show(summary.sent)}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                {loading ? '—' : `${replyRate}% resp.`}
                            </span>
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
                            <span>Entrega: <strong className="text-cyan-300 font-medium">{loading ? '—' : `${deliveryRate}%`}</strong></span>
                            {summary.failed > 0 ? (
                                <span className="inline-flex items-center gap-1 text-rose-400">
                                    <AlertTriangle className="w-3 h-3" /> {show(summary.failed)} fallos
                                </span>
                            ) : (
                                <span>Fallos: <strong className="text-neutral-300 font-medium">0</strong></span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Activity Chart + Channels & CRM Pipeline */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6 shrink-0">
                    {/* Area Chart */}
                    <section className="lg:col-span-8 rounded-2xl border border-white/[0.06] bg-[#0b0c10]/70 p-5 flex flex-col">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-blue-400" />
                                    <h2 className="text-sm font-medium text-white">Actividad de mensajería</h2>
                                </div>
                                <p className="mt-0.5 text-[11px] text-neutral-500">
                                    Mensajes recibidos vs respuestas enviadas (excluye envíos masivos de campaña).
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 text-neutral-300">
                                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                                    Entrantes ({show(summary.incomingMessages)})
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-neutral-300">
                                    <span className="w-2 h-2 rounded-full bg-violet-500" />
                                    Respuestas ({show(summary.outgoingMessages)})
                                </span>
                            </div>
                        </div>

                        <div className="relative h-56 w-full mt-auto">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={summary.timeline} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="gradEntrantes" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="gradRespuestas" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fill: '#737373', fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                        minTickGap={16}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        tick={{ fill: '#737373', fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#0e1017',
                                            borderColor: 'rgba(255,255,255,0.1)',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                            color: '#fff',
                                        }}
                                        labelStyle={{ color: '#a3a3a3', marginBottom: '4px' }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="entrantes"
                                        name="Entrantes"
                                        stroke="#3b82f6"
                                        strokeWidth={2}
                                        fill="url(#gradEntrantes)"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="respuestas"
                                        name="Respuestas"
                                        stroke="#8b5cf6"
                                        strokeWidth={2}
                                        fill="url(#gradRespuestas)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>

                            {!loading && !hasChartActivity && (
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <div className="px-3.5 py-2 rounded-xl bg-[#0e1017]/90 border border-white/10 text-[11px] text-neutral-400 backdrop-blur-sm">
                                        Sin actividad en este periodo · Se poblará automáticamente al recibir mensajes
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Channels + CRM Pipeline */}
                    <section className="lg:col-span-4 rounded-2xl border border-white/[0.06] bg-[#0b0c10]/70 p-5 flex flex-col justify-between gap-5">
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="text-sm font-medium text-white">Canales activos</h2>
                                <span className="text-[11px] text-neutral-500 tabular-nums">{show(totalChannels)} chats</span>
                            </div>
                            <div className="space-y-3">
                                {channelItems.map((ch) => {
                                    const pct = totalChannels > 0 ? Math.round((ch.value / totalChannels) * 100) : 0;
                                    return (
                                        <div key={ch.key}>
                                            <div className="flex items-center justify-between text-xs mb-1">
                                                <span className="inline-flex items-center gap-2 text-neutral-300">
                                                    <span className={cn('w-2 h-2 rounded-full', ch.dot)} />
                                                    {ch.label}
                                                </span>
                                                <span className="tabular-nums text-neutral-400">
                                                    <strong className="text-white font-medium">{show(ch.value)}</strong>
                                                    <span className="ml-1.5 text-[10px] text-neutral-500">{pct}%</span>
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                                                <div
                                                    className={cn('h-full rounded-full transition-all duration-500', ch.bar)}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* CRM Pipeline Mini Breakdown */}
                        <div className="pt-4 border-t border-white/[0.06]">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-neutral-300">Pipeline de contactos</span>
                                <span className="text-[10px] text-neutral-500">{show(summary.contacts)} total</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-white/[0.05] overflow-hidden flex">
                                {pipelineTotal > 0 ? (
                                    <>
                                        <div
                                            className="h-full bg-orange-400"
                                            style={{ width: `${(summary.stageProspecting / pipelineTotal) * 100}%` }}
                                            title={`Prospección: ${summary.stageProspecting}`}
                                        />
                                        <div
                                            className="h-full bg-blue-500"
                                            style={{ width: `${(summary.stageInProgress / pipelineTotal) * 100}%` }}
                                            title={`En Progreso: ${summary.stageInProgress}`}
                                        />
                                        <div
                                            className="h-full bg-emerald-400"
                                            style={{ width: `${(summary.stageClosed / pipelineTotal) * 100}%` }}
                                            title={`Cerrados: ${summary.stageClosed}`}
                                        />
                                    </>
                                ) : null}
                            </div>
                            <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10px]">
                                <div className="flex items-center gap-1.5 text-neutral-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                                    Prosp. <strong className="text-neutral-200 tabular-nums">{show(summary.stageProspecting)}</strong>
                                </div>
                                <div className="flex items-center gap-1.5 text-neutral-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    Progreso <strong className="text-neutral-200 tabular-nums">{show(summary.stageInProgress)}</strong>
                                </div>
                                <div className="flex items-center gap-1.5 text-neutral-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    Cerrado <strong className="text-neutral-200 tabular-nums">{show(summary.stageClosed)}</strong>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Human vs Lucy/Bot + Campaign Funnel */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6 shrink-0">
                    {/* Atención: Persona vs Bot/Lucy */}
                    <section className="rounded-2xl border border-white/[0.06] bg-[#0b0c10]/70 p-5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-sm font-medium text-white">Quién respondió</h2>
                                    <p className="mt-0.5 text-[11px] text-neutral-500">
                                        Comparativa entre atención manual del equipo y respuestas automatizadas de Lucy / Bot.
                                    </p>
                                </div>
                                <span className="text-[11px] text-neutral-500 tabular-nums">{show(totalReplies)} resp.</span>
                            </div>

                            {/* Split Bar */}
                            <div className="mt-4">
                                <div className="flex items-center justify-between text-[11px] mb-1.5">
                                    <span className="text-blue-300 font-medium">Equipo ({humanPct}%)</span>
                                    <span className="text-violet-300 font-medium">Lucy / Bot ({botPct}%)</span>
                                </div>
                                <div className="h-2.5 w-full rounded-full bg-white/[0.05] overflow-hidden flex">
                                    {totalReplies > 0 && (
                                        <>
                                            <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${humanPct}%` }} />
                                            <div className="h-full bg-violet-500 transition-all duration-500" style={{ width: `${botPct}%` }} />
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                                        <User className="w-3.5 h-3.5 text-blue-400" />
                                        Equipo humano
                                    </span>
                                    <span className="text-[10px] text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-full">
                                        {humanPct}%
                                    </span>
                                </div>
                                <p className="text-2xl font-semibold text-white tabular-nums">{show(summary.humanReplies)}</p>
                                <p className="mt-1 text-[11px] text-neutral-500">
                                    1.ª respuesta: <span className="text-neutral-300">{loading ? '—' : formatDuration(summary.medianHuman)}</span>
                                </p>
                            </div>

                            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                                        <Bot className="w-3.5 h-3.5 text-violet-400" />
                                        Lucy / Chatbot
                                    </span>
                                    <span className="text-[10px] text-violet-300 bg-violet-500/10 px-2 py-0.5 rounded-full">
                                        {botPct}%
                                    </span>
                                </div>
                                <p className="text-2xl font-semibold text-white tabular-nums">{show(summary.botReplies)}</p>
                                <p className="mt-1 text-[11px] text-neutral-500">
                                    1.ª respuesta: <span className="text-neutral-300">{loading ? '—' : formatDuration(summary.medianBot)}</span>
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Embudo de Campañas */}
                    <section className="rounded-2xl border border-white/[0.06] bg-[#0b0c10]/70 p-5">
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-sm font-medium text-white">Embudo de campañas</h2>
                            <span className="text-[11px] text-emerald-300 font-medium tabular-nums">
                                {loading ? '—' : `${replyRate}% tasa de respuesta`}
                            </span>
                        </div>
                        <p className="text-[11px] text-neutral-500">
                            {loading
                                ? 'Calculando envíos...'
                                : `${summary.replied.toLocaleString('es-ES')} respuestas de ${summary.sent.toLocaleString('es-ES')} mensajes enviados.`}
                        </p>

                        <div className="mt-4 space-y-3.5">
                            {funnel.map((row) => (
                                <div key={row.label}>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="text-neutral-300">{row.label}</span>
                                        <div className="flex items-center gap-2 tabular-nums">
                                            <span className={cn('text-[10px] font-medium', row.text)}>{row.pct}%</span>
                                            <span className="text-white font-medium min-w-[2.5rem] text-right">{show(row.value)}</span>
                                        </div>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.05]">
                                        <div
                                            className={cn('h-full rounded-full transition-all duration-500', row.color)}
                                            style={{ width: row.value <= 0 ? '0%' : `${Math.max(3, Math.round((row.value / funnelMax) * 100))}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Recent Campaigns Table */}
                <section className="shrink-0">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-sm font-medium text-white">Últimas campañas</h2>
                        <Link
                            href={entityPath('broadcast')}
                            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                        >
                            Ir a Difusiones <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-white/[0.06] bg-[#0b0c10]/70">
                        <table className="w-full text-left text-xs min-w-[560px]">
                            <thead className="bg-white/[0.02] text-[10px] uppercase tracking-[0.14em] text-neutral-500 border-b border-white/[0.05]">
                                <tr>
                                    <th className="px-5 py-3.5 font-medium">Campaña</th>
                                    <th className="px-5 py-3.5 font-medium">Estado</th>
                                    <th className="px-5 py-3.5 text-right font-medium">Enviados</th>
                                    <th className="px-5 py-3.5 text-right font-medium">Respuestas</th>
                                    <th className="px-5 py-3.5 text-right font-medium">Tasa Resp.</th>
                                    <th className="px-5 py-3.5 text-right font-medium">Fallos</th>
                                </tr>
                            </thead>
                            <tbody>
                                {summary.campaigns.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-10 text-center">
                                            {loading ? (
                                                <span className="text-neutral-500">Cargando campañas...</span>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center gap-2.5">
                                                    <Sparkles className="w-5 h-5 text-neutral-600" />
                                                    <p className="text-neutral-400 text-xs">Esta cuenta todavía no tiene campañas de difusión.</p>
                                                    <Link
                                                        href={entityPath('broadcast')}
                                                        className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
                                                    >
                                                        Crear primera difusión
                                                    </Link>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ) : (
                                    summary.campaigns.map((campaign) => {
                                        const badge = statusBadgeStyle(campaign.rawStatus);
                                        const rowRate = campaign.sent > 0 ? Math.round((campaign.replied / campaign.sent) * 100) : 0;
                                        return (
                                            <tr key={campaign.id} className="border-t border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                                <td className="px-5 py-3.5 font-medium text-neutral-100">{campaign.name}</td>
                                                <td className="px-5 py-3.5">
                                                    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px]', badge.pill)}>
                                                        <span className={cn('w-1.5 h-1.5 rounded-full', badge.dot)} />
                                                        {campaign.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right tabular-nums text-neutral-200">{campaign.sent.toLocaleString('es-ES')}</td>
                                                <td className="px-5 py-3.5 text-right tabular-nums text-emerald-300">{campaign.replied.toLocaleString('es-ES')}</td>
                                                <td className="px-5 py-3.5 text-right tabular-nums text-neutral-300">{rowRate}%</td>
                                                <td className={cn('px-5 py-3.5 text-right tabular-nums', campaign.failed > 0 ? 'text-rose-400' : 'text-neutral-500')}>
                                                    {campaign.failed.toLocaleString('es-ES')}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}
