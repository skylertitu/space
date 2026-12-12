'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, X, Lock, Sparkles, KeyRound, Globe, Cpu, PlugZap } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { LUCY_DEFAULT_MODEL, LUCY_MODELS } from '@/lib/lucy/constants';

interface LucyModalProps {
    isOpen: boolean;
    onClose: () => void;
    activeEntity: string;
    currentUser: any;
}

export default function LucyModal({ isOpen, onClose, activeEntity, currentUser }: LucyModalProps) {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [apiUrl, setApiUrl] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [model, setModel] = useState(LUCY_DEFAULT_MODEL);
    const [isLoading, setIsLoading] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);

    useEffect(() => {
        if (!isOpen || !currentUser || !activeEntity) return;
        setInitialLoading(true);

        const configRef = doc(
            db,
            `users/${currentUser.uid}/entities/${activeEntity}/integrations/lucy`
        );

        const unsub = onSnapshot(
            configRef,
            (snap) => {
                if (snap.exists() && snap.data()?.status === 'Connected') {
                    const data = snap.data();
                    setStep(3);
                    setApiUrl(String(data?.apiUrl || ''));
                    setApiKey(String(data?.apiKey || ''));
                    setModel(String(data?.model || LUCY_DEFAULT_MODEL));
                } else {
                    setStep(1);
                    setApiUrl('');
                    setApiKey('');
                    setModel(LUCY_DEFAULT_MODEL);
                }
                setTimeout(() => setInitialLoading(false), 200);
            },
            () => {
                setStep(1);
                setInitialLoading(false);
            }
        );

        return () => unsub();
    }, [isOpen, currentUser, activeEntity]);

    const handleTestConnection = async () => {
        const cleanUrl = apiUrl.trim();
        if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
            toast.error('Ingresa una URL válida de Lucy IA (ej. https://api.lucy.ai/v1/chat/completions).');
            return;
        }
        setIsTesting(true);
        const toastId = toast.loading('Probando conexión con Lucy IA…');
        try {
            const res = await fetch('/api/lucy/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: currentUser?.uid,
                    entityId: activeEntity,
                    testConnection: true,
                    overrideConfig: {
                        apiUrl: cleanUrl,
                        apiKey: apiKey.trim(),
                        model: model.trim() || LUCY_DEFAULT_MODEL,
                    },
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast.error(data.error || 'No se pudo validar el endpoint de Lucy IA.', { id: toastId });
                return;
            }
            toast.success(`Conexión exitosa con Lucy (${data.model || model}).`, { id: toastId });
        } catch (err: any) {
            toast.error(err?.message || 'Error al probar conexión con Lucy IA.', { id: toastId });
        } finally {
            setIsTesting(false);
        }
    };

    const handleConnect = async () => {
        const cleanUrl = apiUrl.trim();
        const key = apiKey.trim();

        if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
            toast.error('Ingresa la URL del servidor o API de Lucy IA (comenzando con http:// o https://).');
            return;
        }

        setIsLoading(true);
        const toastId = toast.loading('Guardando configuración de Lucy IA…');

        try {
            const configRef = doc(
                db,
                `users/${currentUser?.uid}/entities/${activeEntity}/integrations/lucy`
            );

            await setDoc(
                configRef,
                {
                    apiUrl: cleanUrl,
                    apiKey: key,
                    model: model.trim() || LUCY_DEFAULT_MODEL,
                    status: 'Connected',
                    provider: 'lucy',
                    userId: currentUser?.uid,
                    entityId: activeEntity,
                    updatedAt: new Date(),
                },
                { merge: true }
            );

            toast.success('Lucy IA conectada. Todos los chatbots, flujos y asistentes usarán Lucy.', {
                id: toastId,
            });
            setStep(3);
        } catch (error: any) {
            console.error(error);
            toast.error(`Error: ${error.message}`, { id: toastId });
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('¿Desconectar Lucy IA de esta entidad?')) return;
        const toastId = toast.loading('Desconectando Lucy IA…');
        try {
            await deleteDoc(
                doc(db, `users/${currentUser?.uid}/entities/${activeEntity}/integrations/lucy`)
            );
            setStep(1);
            setApiUrl('');
            setApiKey('');
            setModel(LUCY_DEFAULT_MODEL);
            toast.success('Lucy IA desconectada.', { id: toastId });
        } catch {
            toast.error('Error al desconectar.', { id: toastId });
        }
    };

    const maskedKey =
        apiKey.length > 10
            ? `${apiKey.slice(0, 5)}…${apiKey.slice(-4)}`
            : apiKey
              ? '••••••••'
              : 'Sin token (endpoint abierto/local)';

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/65 backdrop-blur-md"
                    />

                    <motion.div
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        className="relative w-full max-w-[95vw] md:max-w-3xl bg-[#0a0a0a] border border-white/10 rounded-[24px] md:rounded-[36px] shadow-2xl overflow-hidden flex flex-col md:flex-row h-auto max-h-[88vh]"
                    >
                        {/* Panel izquierdo */}
                        <div className="hidden md:flex w-[38%] bg-[#0e1220] p-10 flex-col relative overflow-hidden shrink-0 border-r border-white/5">
                            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-blue-500/20 via-indigo-500/10 to-transparent pointer-events-none" />
                            <div className="relative z-10">
                                <div className="w-16 h-16 bg-blue-500/15 border border-blue-400/30 rounded-2xl flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(59,130,246,0.25)]">
                                    <Sparkles className="w-8 h-8 text-blue-400" />
                                </div>
                                <h1 className="text-[32px] font-normal text-white tracking-tight leading-tight mb-3">
                                    Lucy IA
                                </h1>
                                <p className="text-[11px] uppercase tracking-[0.25em] text-blue-400 font-semibold mb-4">
                                    Motor de Inteligencia Oficial
                                </p>
                                <p className="text-[13px] text-white/50 font-light leading-relaxed max-w-[260px]">
                                    Conecta tu instancia o API de Lucy para potenciar el creador de flujos, humanización de mensajes, nodos inteligentes y el asistente global.
                                </p>
                            </div>
                        </div>

                        {/* Panel derecho */}
                        <div className="flex-1 p-6 md:p-10 overflow-y-auto flex flex-col bg-[#0a0a0a] relative">
                            <button
                                onClick={onClose}
                                className="absolute top-5 right-5 p-2 text-neutral-500 hover:text-white transition-colors z-50 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <div className="flex items-center gap-2 mb-6 text-neutral-500 shrink-0">
                                <Lock className="w-3.5 h-3.5" />
                                <span className="text-[9px] font-bold uppercase tracking-[0.2em]">
                                    Integración IA por entidad
                                </span>
                            </div>

                            {initialLoading ? (
                                <div className="flex-1 flex items-center justify-center text-neutral-500 text-sm">
                                    Cargando configuración de Lucy…
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col justify-center">
                                    <AnimatePresence mode="wait">
                                        {step === 1 && (
                                            <motion.div
                                                key="s1"
                                                initial={{ opacity: 0, x: 16 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -16 }}
                                                className="space-y-6"
                                            >
                                                <div className="bg-blue-500/5 border border-blue-500/20 rounded-3xl p-6">
                                                    <h3 className="text-white text-lg font-medium mb-3 flex items-center gap-2">
                                                        <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                                                        Conectar Lucy IA
                                                    </h3>
                                                    <ol className="space-y-2.5 text-[13px] text-white/60 list-decimal list-inside leading-relaxed">
                                                        <li>Ten a mano la URL del endpoint de tu API de <strong>Lucy</strong> (compatible con HTTP JSON / OpenAI).</li>
                                                        <li>Copia tu <strong>API Key / Token</strong> de autenticación de Lucy (opcional si corre en red privada).</li>
                                                        <li>Elige el modelo de Lucy que atenderá tus chatbots y automatizaciones.</li>
                                                    </ol>
                                                </div>
                                                <div className="flex gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={onClose}
                                                        className="flex-1 h-12 bg-white/5 text-white/50 text-[10px] font-bold uppercase tracking-widest rounded-xl hover:text-white cursor-pointer"
                                                    >
                                                        Cancelar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setStep(2)}
                                                        className="flex-[2] h-12 bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-widest text-[11px] rounded-xl cursor-pointer transition-colors"
                                                    >
                                                        Configurar Lucy IA
                                                    </button>
                                                </div>
                                            </motion.div>
                                        )}

                                        {step === 2 && (
                                            <motion.div
                                                key="s2"
                                                initial={{ opacity: 0, x: 16 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -16 }}
                                                className="space-y-5"
                                            >
                                                <div>
                                                    <label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-neutral-400 mb-2">
                                                        <Globe className="w-3.5 h-3.5 text-blue-400" />
                                                        URL del Endpoint de Lucy IA
                                                    </label>
                                                    <input
                                                        type="url"
                                                        autoComplete="off"
                                                        value={apiUrl}
                                                        onChange={(e) => setApiUrl(e.target.value)}
                                                        placeholder="https://api.lucy.tudominio.com/v1/chat/completions"
                                                        className="w-full h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-blue-500/60"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-neutral-400 mb-2">
                                                        <KeyRound className="w-3.5 h-3.5 text-blue-400" />
                                                        API Key / Token de Lucy (opcional en local)
                                                    </label>
                                                    <input
                                                        type="password"
                                                        autoComplete="off"
                                                        value={apiKey}
                                                        onChange={(e) => setApiKey(e.target.value)}
                                                        placeholder="lucy_sk_..."
                                                        className="w-full h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-blue-500/60"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-neutral-400 mb-2">
                                                        <Cpu className="w-3.5 h-3.5 text-blue-400" />
                                                        Modelo de Lucy
                                                    </label>
                                                    <div className="grid grid-cols-2 gap-2 mb-2">
                                                        {LUCY_MODELS.map((m) => (
                                                            <button
                                                                key={m.id}
                                                                type="button"
                                                                onClick={() => setModel(m.id)}
                                                                className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                                                                    model === m.id
                                                                        ? 'bg-blue-500/15 border-blue-500/50 text-white'
                                                                        : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white'
                                                                }`}
                                                            >
                                                                <p className="text-xs font-medium">{m.label}</p>
                                                                <p className="text-[10px] text-white/45">{m.desc}</p>
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={model}
                                                        onChange={(e) => setModel(e.target.value)}
                                                        placeholder="lucy-core"
                                                        className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white/80 text-xs font-mono focus:outline-none focus:border-blue-500/60"
                                                    />
                                                </div>

                                                <div className="flex flex-wrap gap-2.5 pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setStep(1)}
                                                        className="h-11 px-4 bg-white/5 text-white/60 hover:text-white text-[10px] font-bold uppercase tracking-widest rounded-xl cursor-pointer"
                                                    >
                                                        Atrás
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleTestConnection}
                                                        disabled={isTesting || isLoading}
                                                        className="h-11 px-4 bg-white/10 hover:bg-white/15 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                                    >
                                                        <PlugZap className="w-3.5 h-3.5 text-blue-400" />
                                                        {isTesting ? 'Probando…' : 'Probar'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleConnect}
                                                        disabled={isLoading}
                                                        className="flex-1 h-11 bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-widest text-[11px] rounded-xl disabled:opacity-50 cursor-pointer"
                                                    >
                                                        {isLoading ? 'Guardando…' : 'Conectar Lucy'}
                                                    </button>
                                                </div>
                                            </motion.div>
                                        )}

                                        {step === 3 && (
                                            <motion.div
                                                key="s3"
                                                initial={{ opacity: 0, x: 16 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -16 }}
                                                className="space-y-6 text-center"
                                            >
                                                <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                                                    <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                                                </div>
                                                <div>
                                                    <h3 className="text-xl text-white font-medium mb-1">
                                                        Lucy IA activa
                                                    </h3>
                                                    <p className="text-xs text-blue-400 font-mono mb-3">
                                                        Modelo: {model}
                                                    </p>
                                                    <p className="text-xs text-white/50 truncate max-w-md mx-auto">
                                                        {apiUrl}
                                                    </p>
                                                    <p className="font-mono text-[11px] text-neutral-500 mt-1">
                                                        {maskedKey}
                                                    </p>
                                                </div>
                                                <div className="flex flex-col sm:flex-row gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => setStep(2)}
                                                        className="flex-1 h-11 bg-white/5 hover:bg-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl cursor-pointer"
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleDelete}
                                                        className="flex-1 h-11 bg-red-500/10 hover:bg-red-500/15 text-red-400 text-[10px] font-bold uppercase tracking-widest rounded-xl border border-red-500/20 cursor-pointer"
                                                    >
                                                        Desconectar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={onClose}
                                                        className="flex-1 h-11 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl cursor-pointer"
                                                    >
                                                        Listo
                                                    </button>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
