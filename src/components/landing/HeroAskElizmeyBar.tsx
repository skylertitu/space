'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Plus,
    ChevronDown,
    Bot,
    Megaphone,
    MessageSquare,
    Users,
    BarChart3,
    Share2,
    SendHorizontal,
    Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const MODELS = [
    { id: 'Lucy Core', desc: 'Equilibrada y precisa' },
    { id: 'Lucy Flash', desc: 'Respuestas ultrarrápidas' },
    { id: 'Lucy Pro', desc: 'Flujos y campañas complejas' },
    { id: 'Lucy Auto', desc: 'Automatización 24/7' },
] as const;

const QUICK_PROMPTS = [
    {
        icon: Bot,
        label: 'Crear chatbot de WhatsApp',
        prompt: 'Quiero crear un chatbot automático de atención para WhatsApp',
        highlight: true,
    },
    {
        icon: Megaphone,
        label: 'Programar difusión masiva',
        prompt: 'Ayúdame a configurar una campaña de difusión para mis clientes',
    },
    {
        icon: MessageSquare,
        label: 'Unificar bandeja omnicanal',
        prompt: 'Quiero conectar WhatsApp, Instagram y Telegram en un solo chat',
    },
    {
        icon: Share2,
        label: 'Conectar integraciones Meta',
        prompt: 'Guíame para vincular mi número oficial de WhatsApp Cloud API',
    },
    {
        icon: Users,
        label: 'Segmentar audiencias CRM',
        prompt: 'Quiero organizar mis contactos con etiquetas y filtros automáticos',
    },
    {
        icon: BarChart3,
        label: 'Analizar métricas en vivo',
        prompt: 'Muéstrame cómo medir conversiones y tiempos de respuesta',
    },
];

export function HeroAskElizmeyBar() {
    const router = useRouter();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [selectedModel, setSelectedModel] = useState<(typeof MODELS)[number]['id']>('Lucy Core');
    const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
    const [inputValue, setInputValue] = useState('');

    const containerRef = useRef<HTMLDivElement>(null);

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

    const handleSubmit = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        router.push('/login');
    };

    const handleQuickSelect = (prompt: string) => {
        setInputValue(prompt);
        setIsMenuOpen(false);
    };

    return (
        <div ref={containerRef} className="relative w-full max-w-3xl">
            <form
                onSubmit={handleSubmit}
                className="relative w-full h-14 md:h-[66px] bg-white/[0.06] hover:bg-white/[0.09] backdrop-blur-2xl rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.65)] flex items-center pl-3 md:pl-4 pr-2 md:pr-2.5 gap-1.5 md:gap-2 transition-colors border border-white/10 focus-within:border-blue-500/40"
            >
                {/* Botón de acciones rápidas (+) */}
                <div className="relative shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            setIsMenuOpen(!isMenuOpen);
                            setIsModelMenuOpen(false);
                        }}
                        className={cn(
                            'w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-90 cursor-pointer',
                            isMenuOpen && 'bg-white/15 text-white'
                        )}
                        title="Acciones rápidas"
                        aria-label="Acciones rápidas"
                    >
                        <Plus className={cn('w-5 h-5 transition-transform duration-200', isMenuOpen && 'rotate-45')} />
                    </button>

                    {/* Menú desplegable de sugerencias */}
                    <AnimatePresence>
                        {isMenuOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: -8, scale: 0.96, filter: 'blur(6px)' }}
                                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                                exit={{ opacity: 0, y: -6, scale: 0.96, filter: 'blur(4px)' }}
                                transition={{ type: 'spring', damping: 25, stiffness: 380 }}
                                className="absolute top-full mt-3 left-0 w-72 bg-[#0d0e12]/95 border border-white/15 backdrop-blur-3xl rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] p-2 z-[60]"
                            >
                                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-white/40">
                                    Acciones rápidas
                                </p>
                                <div className="space-y-0.5">
                                    {QUICK_PROMPTS.map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <button
                                                key={item.label}
                                                type="button"
                                                onClick={() => handleQuickSelect(item.prompt)}
                                                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs font-light text-white/80 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                                                    <span className="truncate">{item.label}</span>
                                                </div>
                                                {item.highlight && (
                                                    <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)] shrink-0" />
                                                )}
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
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Pregunta a Lucy o describe tu automatización..."
                    className="flex-1 min-w-0 w-full bg-transparent border-none outline-none focus:ring-0 text-sm md:text-base text-white/95 placeholder:text-white/40 font-normal px-2 selection:bg-blue-600/30"
                />

                {/* Selector de motor IA */}
                <div className="relative shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            setIsModelMenuOpen(!isModelMenuOpen);
                            setIsMenuOpen(false);
                        }}
                        className="flex items-center gap-1 md:gap-1.5 px-2.5 md:px-3 py-1.5 rounded-full shrink-0 hover:bg-white/10 text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer"
                    >
                        <span>{selectedModel}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-white/50" />
                    </button>

                    <AnimatePresence>
                        {isModelMenuOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                                className="absolute top-full mt-3 right-0 w-48 bg-[#0d0e12]/95 border border-white/15 backdrop-blur-3xl rounded-2xl shadow-xl p-1.5 z-50 space-y-0.5"
                            >
                                {MODELS.map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedModel(m.id);
                                            setIsModelMenuOpen(false);
                                        }}
                                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                    >
                                        <div className="flex flex-col">
                                            <span className="font-medium">{m.id}</span>
                                            <span className="text-[10px] text-white/45">{m.desc}</span>
                                        </div>
                                        {selectedModel === m.id && (
                                            <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_6px_rgba(59,130,246,0.8)] shrink-0" />
                                        )}
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Botón blanco: enviar */}
                <button
                    type="submit"
                    aria-label="Hablar con Lucy"
                    title="Hablar con Lucy"
                    className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 border-0 outline-none cursor-pointer"
                >
                    <SendHorizontal className="w-4.5 h-4.5 md:w-5 md:h-5" strokeWidth={2.25} />
                </button>

                {/* Botón azul: ir al acceso */}
                <button
                    type="button"
                    onClick={() => router.push('/login?register=true')}
                    className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 border-0 outline-none cursor-pointer shadow-[0_0_20px_rgba(37,99,235,0.45)]"
                    title="Activar Lucy IA"
                    aria-label="Activar Lucy IA"
                >
                    <Sparkles className="w-4.5 h-4.5 md:w-5 md:h-5" />
                </button>
            </form>
        </div>
    );
}
