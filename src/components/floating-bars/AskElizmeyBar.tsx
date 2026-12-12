'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import {
    Plus,
    ChevronUp,
    ChevronDown,
    Bot,
    Megaphone,
    MessageSquare,
    Users,
    BarChart3,
    Check,
    SendHorizontal,
    Sparkles,
    X,
    Loader2,
    PlugZap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { LUCY_MODELS } from '@/lib/lucy/constants';

const QUICK_ACTIONS = [
    {
        icon: Bot,
        label: 'Diseñar flujo de chatbot',
        prompt: 'Ayúdame a diseñar un flujo de bienvenida para WhatsApp',
    },
    {
        icon: Megaphone,
        label: 'Redactar difusión masiva',
        prompt: 'Redacta un mensaje de difusión corto y persuasivo para clientes',
    },
    {
        icon: MessageSquare,
        label: 'Responder consulta de cliente',
        prompt: 'Sugiere una respuesta cálida y profesional para un cliente interesado',
    },
    {
        icon: Users,
        label: 'Segmentar audiencias CRM',
        prompt: '¿Qué etiquetas recomiendas para organizar mis contactos en Audiencias?',
    },
    {
        icon: BarChart3,
        label: 'Resumir métricas',
        prompt: '¿Qué métricas clave debo revisar hoy en mi operación omnicanal?',
    },
];

export function AskElizmeyBar() {
    const router = useRouter();
    const { currentUser, activeEntity, activeEntityRoute } = useAuth();
    const [isExpanded, setIsExpanded] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [selectedModel, setSelectedModel] = useState<string>(LUCY_MODELS[0].id);
    const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [lucyReply, setLucyReply] = useState<{ text: string; isError?: boolean; notConnected?: boolean } | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const selectedModelMeta = LUCY_MODELS.find((m) => m.id === selectedModel) || LUCY_MODELS[0];

    useEffect(() => {
        if (isExpanded) {
            setTimeout(() => inputRef.current?.focus(), 200);
        }
    }, [isExpanded]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsMenuOpen(false);
                setIsModelMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSendToLucy = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const prompt = inputValue.trim();
        if (!prompt || isSending) return;

        setIsSending(true);
        setLucyReply(null);

        try {
            const res = await fetch('/api/lucy/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: currentUser?.uid,
                    entityId: activeEntity || 'personal',
                    prompt,
                    model: selectedModel,
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setLucyReply({
                    text: data.error || 'No se pudo conectar con Lucy IA.',
                    isError: true,
                    notConnected: data.code === 'LUCY_NOT_CONNECTED',
                });
                return;
            }

            setLucyReply({ text: data.reply || 'Sin respuesta de Lucy.' });
            setInputValue('');
        } catch (err: any) {
            setLucyReply({
                text: err?.message || 'Error de conexión al consultar a Lucy IA.',
                isError: true,
            });
        } finally {
            setIsSending(false);
        }
    };

    const goToIntegrations = () => {
        const seg = activeEntityRoute || activeEntity || 'personal';
        setIsExpanded(false);
        setLucyReply(null);
        router.push(`/home/${seg}/integrations`);
    };

    return (
        <div
            ref={containerRef}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[4000] flex flex-col items-center justify-center select-none pointer-events-auto"
        >
            {/* Panel compacto de respuesta de Lucy IA */}
            <AnimatePresence>
                {isExpanded && lucyReply && (
                    <motion.div
                        initial={{ opacity: 0, y: 12, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.96 }}
                        className="mb-3 w-[92vw] max-w-2xl bg-[#0d0f16]/95 border border-white/15 backdrop-blur-3xl rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] p-4 text-white"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
                                <Sparkles className="w-4 h-4" />
                                <span>Lucy IA</span>
                                <span className="text-[10px] text-white/40 font-normal">· {selectedModelMeta.label}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLucyReply(null)}
                                className="p-1 text-white/40 hover:text-white rounded-lg cursor-pointer"
                                aria-label="Cerrar respuesta"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <p className={cn('mt-2 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap select-text', lucyReply.isError ? 'text-amber-300/90' : 'text-white/85')}>
                            {lucyReply.text}
                        </p>
                        {lucyReply.notConnected && (
                            <button
                                type="button"
                                onClick={goToIntegrations}
                                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium transition-colors cursor-pointer"
                            >
                                <PlugZap className="w-3.5 h-3.5" />
                                Ir a Integraciones → Lucy IA
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
                {!isExpanded ? (
                    <motion.button
                        key="trigger-arrow"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10, transition: { duration: 0.1 } }}
                        whileHover={{ scale: 1.15, y: -2 }}
                        whileTap={{ scale: 0.95 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        onClick={() => setIsExpanded(true)}
                        className="flex items-center justify-center p-2 text-white/60 hover:text-white transition-colors cursor-pointer outline-none group"
                        title="Abrir Lucy IA"
                    >
                        <ChevronUp className="w-4.5 h-4.5 text-white/60 group-hover:text-white transition-colors" />
                    </motion.button>
                ) : (
                    <motion.form
                        key="pill-bar"
                        onSubmit={handleSendToLucy}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20, transition: { duration: 0.12, ease: 'easeIn' } }}
                        transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
                        className="relative w-[92vw] max-w-2xl h-14 bg-[#0b0d14]/85 hover:bg-[#0e111a]/90 border border-white/10 backdrop-blur-2xl rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.7)] flex items-center px-3 gap-2 transition-colors"
                    >
                        {/* Botón acciones rápidas (+) */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMenuOpen(!isMenuOpen);
                                    setIsModelMenuOpen(false);
                                }}
                                className={cn(
                                    'w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-90 cursor-pointer',
                                    isMenuOpen && 'bg-white/15 text-white'
                                )}
                                title="Acciones rápidas de Lucy"
                            >
                                <Plus className={cn('w-5 h-5 transition-transform duration-200', isMenuOpen && 'rotate-45')} />
                            </button>

                            <AnimatePresence>
                                {isMenuOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 12, scale: 0.94 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                                        transition={{ type: 'spring', damping: 25, stiffness: 380 }}
                                        className="absolute bottom-12 left-0 w-64 bg-[#0d0f16]/95 border border-white/15 backdrop-blur-3xl rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] p-1.5 z-[60]"
                                    >
                                        <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-white/40">
                                            Preguntar a Lucy IA
                                        </p>
                                        <div className="space-y-0.5">
                                            {QUICK_ACTIONS.map((item) => {
                                                const Icon = item.icon;
                                                return (
                                                    <button
                                                        key={item.label}
                                                        type="button"
                                                        onClick={() => {
                                                            setInputValue(item.prompt);
                                                            setIsMenuOpen(false);
                                                            inputRef.current?.focus();
                                                        }}
                                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-light text-white/80 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                                                    >
                                                        <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                                                        <span className="truncate">{item.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Input central */}
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder="Pregunta a Lucy…"
                            className="flex-1 bg-transparent border-none outline-none focus:ring-0 text-sm text-white/95 placeholder:text-white/40 font-light px-2 selection:bg-blue-600/30"
                        />

                        {/* Selector de modelo Lucy */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsModelMenuOpen(!isModelMenuOpen);
                                    setIsMenuOpen(false);
                                }}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/10 text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer"
                            >
                                <span>{selectedModelMeta.label}</span>
                                <ChevronDown className="w-3.5 h-3.5 text-white/50" />
                            </button>

                            <AnimatePresence>
                                {isModelMenuOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        className="absolute bottom-11 right-0 w-48 bg-[#0d0f16]/95 border border-white/15 backdrop-blur-3xl rounded-2xl shadow-xl p-1.5 z-50 space-y-0.5"
                                    >
                                        {LUCY_MODELS.map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedModel(m.id);
                                                    setIsModelMenuOpen(false);
                                                }}
                                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                            >
                                                <div>
                                                    <p className="font-medium">{m.label}</p>
                                                    <p className="text-[10px] text-white/45">{m.desc}</p>
                                                </div>
                                                {selectedModel === m.id && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Botón enviar a Lucy */}
                        <button
                            type="submit"
                            disabled={isSending || !inputValue.trim()}
                            className="w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 border-0 outline-none cursor-pointer shadow-[0_0_16px_rgba(37,99,235,0.45)]"
                            title="Enviar a Lucy IA"
                            aria-label="Enviar a Lucy IA"
                        >
                            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />}
                        </button>

                        {/* Botón ocultar barra */}
                        <button
                            type="button"
                            onClick={() => {
                                setIsExpanded(false);
                                setIsMenuOpen(false);
                                setIsModelMenuOpen(false);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all active:scale-90 cursor-pointer outline-none shrink-0 group"
                            title="Ocultar barra de Lucy"
                        >
                            <ChevronDown className="w-4.5 h-4.5 text-white/50 group-hover:text-white transition-colors" />
                        </button>
                    </motion.form>
                )}
            </AnimatePresence>
        </div>
    );
}
