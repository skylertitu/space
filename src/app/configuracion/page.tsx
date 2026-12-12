'use client';

import React, { useState, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Users,
    Shield,
    User,
    ArrowLeft,
    Search,
    Key,
    ToggleLeft,
    Settings,
    WalletCards,
    Zap,
    ChevronDown,
    CreditCard,
    LogOut,
    X,
    Briefcase,
    Loader2,
    Save,
    ExternalLink,
    Copy,
    CheckCircle2,
    Calendar,
    ShieldCheck,
    Mail,
    Lock,
    Download,
    Plus,
    Trash2,
    Globe,
    ArrowUpRight,
    FileText,
    AlertCircle,
    Sparkles,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';

import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEntityRoute } from '@/hooks/useEntityRoute';
import { normalizePlan, PLAN_LABELS, type PlanId } from '@/lib/subscriptions/plans';
import { PLAN_CATALOG_ANNUAL_USD, PLAN_CATALOG_USD } from '@/lib/subscriptions/upgrade-pricing';

// Firebase Imports
import { db, auth, storage } from '@/lib/firebase';
import {
    collection,
    onSnapshot,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    addDoc,
    deleteDoc,
    serverTimestamp,
} from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { signOut, sendPasswordResetEmail, sendEmailVerification } from 'firebase/auth';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import CancelRenewalButton from '@/components/subscriptions/CancelRenewalButton';

interface SidebarItem {
    id: string;
    label: string;
    keywords: string;
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    color: string;
    enterpriseOnly?: boolean;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
    { id: 'profile', label: 'Perfil', keywords: 'perfil informacion personal cuenta correo telefono sitio direccion idioma', icon: User, bg: 'bg-[#6DD58C]', color: 'text-[#00391B]' },
    { id: 'billing', label: 'Plan y facturación', keywords: 'plan facturacion pagos stripe solana suscripcion', icon: WalletCards, bg: 'bg-[#FCAD70]', color: 'text-[#5B2100]' },
    { id: 'security', label: 'Seguridad', keywords: 'seguridad sesion verificacion contraseña password clave google acceso', icon: Shield, bg: 'bg-[#71BCE1]', color: 'text-[#00344F]' },
    { id: 'privacy', label: 'Privacidad y datos', keywords: 'privacidad datos exportar terminos meta lucy notificaciones eliminacion', icon: ToggleLeft, bg: 'bg-[#C589E8]', color: 'text-[#491671]' },
    { id: 'team', label: 'Equipo', keywords: 'equipo personas miembros roles permisos organigrama', icon: Users, bg: 'bg-[#F88CCF]', color: 'text-[#630043]', enterpriseOnly: true },
];

const MESSAGING_FEATURES: Record<PlanId, string[]> = {
    starter: [
        'Bandeja para leer y responder el WhatsApp de esta cuenta',
        'Chatbots que se guardan y se activan en esta cuenta',
        'Conexión del número de empresa',
    ],
    standard: [
        'Todo lo del plan Starter',
        'Campañas de difusión por WhatsApp',
        'Audiencias: contactos, importación y duplicados',
    ],
    pro: [
        'Todos los módulos de mensajería de esta cuenta',
        'Bandeja, chatbots, campañas y contactos',
        'Métricas de envíos, respuestas y fallos',
    ],
    enterprise: [
        'Todos los módulos de mensajería de esta cuenta',
        'El mismo alcance del plan Pro',
        'Pago anual disponible',
    ],
};

const ActiveSubCard = ({
    details,
    userId,
    entityId,
    onSubscriptionChange,
}: {
    details: any;
    userId: string;
    entityId?: string | null;
    onSubscriptionChange: () => void;
}) => {
    const router = useRouter();
    const expiresAtDate = details.expiresAt ? new Date(details.expiresAt) : null;
    const expiresAtStr = expiresAtDate ? expiresAtDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sin fecha';

    const annual = details.billingCycle === 'annual';
    const periodDays = annual ? 365 : 30;
    const daysRemaining = expiresAtDate ? Math.max(0, Math.ceil((expiresAtDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;
    const daysElapsed = Math.max(0, periodDays - daysRemaining);
    const progressPercent = Math.min(100, Math.max(0, (daysElapsed / periodDays) * 100));

    const planId = normalizePlan(details.plan);
    const planName = planId ? PLAN_LABELS[planId] : (details.plan || 'Plan');
    const isEnterprise = planId === 'enterprise';
    const cancelAtPeriodEnd = !!details.cancelAtPeriodEnd;
    const canUpgrade = !isEnterprise;

    const catalogPrice = planId ? (annual ? PLAN_CATALOG_ANNUAL_USD[planId] : PLAN_CATALOG_USD[planId]) : null;
    const displayPrice = typeof details.priceUSD === 'number' ? details.priceUSD : catalogPrice;
    const features = planId ? MESSAGING_FEATURES[planId] : [
        'Bandeja, chatbots y número de esta cuenta',
        'Campañas y audiencias según el plan contratado',
    ];

    const handleCopySignature = () => {
        if (details.paymentSignature) {
            navigator.clipboard.writeText(details.paymentSignature);
            toast.success('Firma de pago copiada al portapapeles');
        }
    };

    const isCard = details.paymentMethod === 'card_stripe' || details.paymentMethod === 'card';

    return (
        <div className="w-full max-w-2xl bg-gradient-to-b from-[#1C1D21] to-[#121316] border border-white/5 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/5">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                        <ShieldCheck className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-xl font-semibold tracking-wide text-white">Plan {planName}</h3>
                            <span className="px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase tracking-wider rounded-full animate-pulse">
                                Activo
                            </span>
                            {cancelAtPeriodEnd && (
                                <span className="px-2.5 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold uppercase tracking-wider rounded-full">
                                    Sin renovación
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                            {isCard
                                ? 'La tarjeta se cobra sola antes de vencer. Cubre la mensajería de esta cuenta.'
                                : 'Pagado con Solana para esta cuenta. Ese pago no se renueva solo.'}
                        </p>
                    </div>
                </div>
                <div className="text-left sm:text-right">
                    <span className="text-2xl font-bold tracking-tight text-white">
                        {displayPrice == null ? '—' : `$${displayPrice.toFixed(2)}`}
                    </span>
                    <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold ml-1">{annual ? '/ año' : '/ mes'}</span>
                </div>
            </div>

            <div className="py-6 border-b border-white/5">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-emerald-400" />
                        <span className="text-sm font-medium text-gray-200">Periodo de esta cuenta</span>
                    </div>
                    <span className="text-sm font-semibold text-emerald-400">{daysRemaining} días restantes</span>
                </div>
                <div className="w-full bg-[#202124] h-2.5 rounded-full overflow-hidden border border-white/5">
                    <div
                        className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000"
                        style={{ width: `${100 - progressPercent}%` }}
                    />
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-2.5 font-medium">
                    <span>Activado: {details.activatedAt ? new Date(details.activatedAt).toLocaleDateString('es-ES') : 'N/A'}</span>
                    <span>Vence el: <span className="text-gray-200 font-semibold">{expiresAtStr}</span></span>
                </div>
            </div>

            <div className="py-6 border-b border-white/5 space-y-4">
                <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest">Detalles de la Transacción</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-[#17181C] border border-white/5 p-4 rounded-2xl flex flex-col justify-between gap-1">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Método de Pago</span>
                        <span className="text-sm font-semibold text-white uppercase tracking-wider flex items-center gap-1.5 mt-1">
                            {isCard ? (
                                <>
                                    <CreditCard className="w-4 h-4 text-blue-400" /> Tarjeta (Stripe)
                                </>
                            ) : (
                                <>Solana ({String(details.paymentMethod || 'SOL').toUpperCase()})</>
                            )}
                        </span>
                    </div>
                    <div className="bg-[#17181C] border border-white/5 p-4 rounded-2xl flex flex-col justify-between gap-1 relative group">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                            {isCard ? 'ID de Pago Stripe' : 'Firma de Pago (Signature)'}
                        </span>
                        <div className="flex items-center justify-between gap-2 mt-1">
                            <span className="text-xs text-gray-300 font-mono">
                                {isCard
                                    ? (details.stripePaymentIntentId ? `${details.stripePaymentIntentId.slice(0, 12)}...` : 'Stripe Auto')
                                    : (details.paymentSignature ? `${details.paymentSignature.slice(0, 8)}...${details.paymentSignature.slice(-8)}` : 'N/A')}
                            </span>
                            {details.paymentSignature && !isCard && (
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={handleCopySignature}
                                        className="p-1 hover:bg-white/5 rounded text-gray-400 hover:text-white transition-colors"
                                        title="Copiar firma"
                                    >
                                        <Copy className="w-3.5 h-3.5" />
                                    </button>
                                    <a
                                        href={`https://solscan.io/tx/${details.paymentSignature}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-1 hover:bg-white/5 rounded text-gray-400 hover:text-white transition-colors"
                                        title="Ver en Solscan"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="pt-6 space-y-4">
                <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest">Qué incluye en mensajería</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {features.map((feature, i) => (
                        <div key={i} className="flex items-start gap-2.5 text-sm text-gray-200">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span className="leading-snug">{feature}</span>
                        </div>
                    ))}
                </div>
            </div>

            {cancelAtPeriodEnd && (
                <p className="mt-6 text-xs text-amber-300/80 leading-relaxed">
                    Renovación cancelada. Acceso hasta el vencimiento. Los pagos en blockchain no se reembolsan.
                </p>
            )}

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-white/5">
                <div className="text-xs text-white/40 max-w-sm">
                    {canUpgrade
                        ? 'Para cambiar de plan, elige uno y paga con tarjeta o con Solana. El precio lo fija el servidor.'
                        : 'Este es el plan más alto. El precio y el periodo los fija el servidor.'}
                </div>
                <div className="flex flex-wrap gap-2 justify-end">
                    {canUpgrade && (
                        <button
                            type="button"
                            onClick={() => router.push('/subscriptions/upgrade')}
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-full text-xs font-semibold uppercase tracking-wider text-white transition-all"
                        >
                            Cambiar plan
                        </button>
                    )}
                    {!cancelAtPeriodEnd && (
                        <CancelRenewalButton
                            userId={userId}
                            entityId={entityId}
                            expiresAt={details.expiresAt}
                            onSuccess={onSubscriptionChange}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

const CONFIG_TAB_IDS = new Set(SIDEBAR_ITEMS.map((item) => item.id));

function ConfigurationPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { currentUser, loading: authLoading, activeEntity, activeEntityRoute, setActiveEntity } = useAuth();
    const { language, setLanguage } = useLanguage();
    const { firestoreId, routeSegment, entityType, entityName } = useEntityRoute();
    const entityId = firestoreId || activeEntity || '';
    const resolvedSlug = routeSegment || activeEntityRoute || entityId || 'personal';

    const [activeTab, setActiveTab] = useState('profile');
    const [searchQuery, setSearchQuery] = useState('');
    const [entities, setEntities] = useState<any[]>([]);
    const [subDetails, setSubDetails] = useState<any>(null);
    const [loadingSub, setLoadingSub] = useState(true);

    // Privacy Settings State
    const [privacyPrefs, setPrivacyPrefs] = useState({
        lucyContextEnabled: true,
        emailNotifications: true,
    });
    const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);

    // Team State (Enterprise only)
    const [teamMembers, setTeamMembers] = useState<Array<{ id: string; name: string; email: string; role: string; status: string }>>([]);
    const [newMemberName, setNewMemberName] = useState('');
    const [newMemberEmail, setNewMemberEmail] = useState('');
    const [newMemberRole, setNewMemberRole] = useState('Agente');
    const [isAddingMember, setIsAddingMember] = useState(false);

    // Security & Password State
    const [sendingReset, setSendingReset] = useState(false);
    const [sendingVerify, setSendingVerify] = useState(false);
    const [resetSentAt, setResetSentAt] = useState<string | null>(null);

    const fetchSubDetails = React.useCallback(async () => {
        if (!currentUser || !entityId) return;
        setLoadingSub(true);
        try {
            const entitySubRef = doc(db, `users/${currentUser.uid}/entities/${entityId}/subscriptions/current`);
            const entitySubSnap = await getDoc(entitySubRef);
            setSubDetails(entitySubSnap.exists() ? entitySubSnap.data() : null);
        } catch (err) {
            console.error('Error fetching sub details:', err);
        } finally {
            setLoadingSub(false);
        }
    }, [currentUser, entityId]);

    React.useEffect(() => {
        if (!authLoading && !currentUser) {
            router.replace('/login');
            return;
        }
        fetchSubDetails();
    }, [fetchSubDetails, authLoading, currentUser, router]);

    React.useEffect(() => {
        const tab = searchParams.get('tab');
        if (tab && CONFIG_TAB_IDS.has(tab)) {
            setActiveTab(tab);
        }
    }, [searchParams]);

    const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
        subscriptions: true,
    });

    const hasActiveSubscription =
        !!subDetails &&
        subDetails.status === 'active' &&
        (subDetails.expiresAt ? new Date(subDetails.expiresAt) > new Date() : true);

    // Profile Settings State
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [profileData, setProfileData] = useState({
        contactEmail: '',
        phone: '',
        website: '',
        address: ''
    });

    React.useEffect(() => {
        if (currentUser) {
            const q = collection(db, `users/${currentUser.uid}/entities`);
            const unsubscribe = onSnapshot(q, (snapshot) => {
                const ents = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
                setEntities(ents);
            });
            return () => unsubscribe();
        }
    }, [currentUser]);

    const currentEntity = entities.find((e) => e.id === entityId);
    const isPersonal = entityType === 'persona' || currentEntity?.type === 'persona' || entityId === 'life' || entityId === 'personal';

    // Redirect off Team tab if user switches to Personal profile
    React.useEffect(() => {
        if (isPersonal && activeTab === 'team') {
            setActiveTab('profile');
        }
    }, [isPersonal, activeTab]);

    // Subscribe to team members for enterprise entities
    React.useEffect(() => {
        if (!currentUser || !entityId || isPersonal) return;
        const teamRef = collection(db, `users/${currentUser.uid}/entities/${entityId}/team_members`);
        const unsubscribe = onSnapshot(teamRef, (snap) => {
            const list = snap.docs.map((d) => {
                const data = d.data();
                return {
                    id: d.id,
                    name: String(data.name || ''),
                    email: String(data.email || ''),
                    role: String(data.role || 'Agente'),
                    status: String(data.status || 'Invitado'),
                };
            });
            setTeamMembers(list);
        }, () => {});
        return () => unsubscribe();
    }, [currentUser, entityId, isPersonal]);

    // Load profile & privacy settings
    React.useEffect(() => {
        if (!currentUser || !entityId) return;
        const fetchSettings = async () => {
            const [profileSnap, privacySnap] = await Promise.all([
                getDoc(doc(db, `users/${currentUser.uid}/entities/${entityId}/settings/profile`)).catch(() => null),
                getDoc(doc(db, `users/${currentUser.uid}/entities/${entityId}/settings/privacy`)).catch(() => null),
            ]);
            if (profileSnap?.exists()) {
                const d = profileSnap.data();
                setProfileData({
                    contactEmail: d.contactEmail || '',
                    phone: d.phone || '',
                    website: d.website || '',
                    address: d.address || '',
                });
            } else {
                setProfileData({ contactEmail: '', phone: '', website: '', address: '' });
            }
            if (privacySnap?.exists()) {
                const p = privacySnap.data();
                setPrivacyPrefs({
                    lucyContextEnabled: p.lucyContextEnabled ?? true,
                    emailNotifications: p.emailNotifications ?? true,
                });
            }
        };
        fetchSettings();
    }, [currentUser, entityId]);

    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !currentUser || !entityId) return;

        setIsUploadingPhoto(true);
        try {
            const imageRef = storageRef(storage, `users/${currentUser.uid}/entities/${entityId}/avatar_${Date.now()}`);
            await uploadBytes(imageRef, file);
            const url = await getDownloadURL(imageRef);

            const rootRef = doc(db, `users/${currentUser.uid}/entities/${entityId}`);
            await updateDoc(rootRef, { logoUrl: url });

            toast.success('Foto de la cuenta actualizada');
        } catch (error) {
            console.error('Storage upload error', error);
            toast.error('Error al subir la imagen al Servidor');
        } finally {
            setIsUploadingPhoto(false);
        }
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !entityId) return;
        setIsSavingProfile(true);
        try {
            const ref = doc(db, `users/${currentUser.uid}/entities/${entityId}/settings/profile`);
            await setDoc(ref, {
                ...profileData,
                updatedAt: new Date().toISOString()
            }, { merge: true });
            toast.success('Datos de la cuenta guardados');
        } catch (error: any) {
            console.error('Error saving profile', error);
            toast.error('Error al actualizar datos');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handleTogglePrivacy = async (key: keyof typeof privacyPrefs) => {
        if (!currentUser || !entityId) return;
        const next = { ...privacyPrefs, [key]: !privacyPrefs[key] };
        setPrivacyPrefs(next);
        setIsSavingPrivacy(true);
        try {
            await setDoc(
                doc(db, `users/${currentUser.uid}/entities/${entityId}/settings/privacy`),
                { ...next, updatedAt: new Date().toISOString() },
                { merge: true }
            );
            toast.success('Preferencia de privacidad actualizada');
        } catch (err) {
            console.error('Privacy update error:', err);
            toast.error('No se pudo guardar la preferencia');
        } finally {
            setIsSavingPrivacy(false);
        }
    };

    const handleExportAccountData = () => {
        const payload = {
            exportedAt: new Date().toISOString(),
            account: {
                entityId,
                name: accountName,
                type: isPersonal ? 'personal' : 'empresa',
                ownerEmail: currentUser?.email || '',
                ownerName: currentUser?.displayName || '',
            },
            profile: profileData,
            privacy: privacyPrefs,
            ...(isPersonal ? {} : { teamMembers }),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `datos_cuenta_${resolvedSlug}_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success('Archivo de datos descargado');
    };

    const handleSendPasswordReset = async () => {
        if (!currentUser?.email) {
            toast.error('No hay un correo asociado a esta sesión.');
            return;
        }
        setSendingReset(true);
        try {
            await sendPasswordResetEmail(auth, currentUser.email);
            setResetSentAt(new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }));
            toast.success(`Enlace enviado a ${currentUser.email}`);
        } catch (err: any) {
            console.error('Password reset error:', err);
            toast.error('No se pudo enviar el enlace de restablecimiento.');
        } finally {
            setSendingReset(false);
        }
    };

    const handleSendVerification = async () => {
        if (!currentUser) return;
        setSendingVerify(true);
        try {
            await sendEmailVerification(currentUser);
            toast.success(`Correo de verificación enviado a ${currentUser.email}`);
        } catch (err) {
            console.error('Email verification error:', err);
            toast.error('No se pudo enviar el correo de verificación.');
        } finally {
            setSendingVerify(false);
        }
    };

    const handleAddTeamMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !entityId) return;
        const name = newMemberName.trim();
        const email = newMemberEmail.trim().toLowerCase();
        if (!name || !email) {
            toast.error('Completa el nombre y el correo electrónico.');
            return;
        }
        if (teamMembers.some((m) => m.email.toLowerCase() === email)) {
            toast.error('Ese correo ya está registrado en el equipo.');
            return;
        }
        setIsAddingMember(true);
        try {
            await addDoc(collection(db, `users/${currentUser.uid}/entities/${entityId}/team_members`), {
                name,
                email,
                role: newMemberRole,
                status: 'Invitado',
                createdAt: serverTimestamp(),
            });
            setNewMemberName('');
            setNewMemberEmail('');
            setNewMemberRole('Agente');
            toast.success(`${name} añadido al equipo`);
        } catch (err) {
            console.error('Add member error:', err);
            toast.error('No se pudo agregar al miembro.');
        } finally {
            setIsAddingMember(false);
        }
    };

    const handleRemoveTeamMember = async (memberId: string, name: string) => {
        if (!currentUser || !entityId) return;
        try {
            await deleteDoc(doc(db, `users/${currentUser.uid}/entities/${entityId}/team_members`, memberId));
            toast.success(`${name} eliminado del equipo`);
        } catch (err) {
            console.error('Delete member error:', err);
            toast.error('No se pudo eliminar el miembro.');
        }
    };

    const handleLogout = async () => {
        await signOut(auth);
        router.push('/login');
    };

    if (authLoading || !currentUser) {
        return (
            <div className="h-screen bg-black flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
            </div>
        );
    }

    const userId = currentUser.uid;
    const accountName = currentEntity?.name || entityName || 'Cuenta';
    const providers = currentUser.providerData.map((p) => p.providerId);
    const usesGoogle = providers.includes('google.com');
    const usesPassword = providers.includes('password');

    const visibleSidebarItems = SIDEBAR_ITEMS.filter((item) => {
        if (item.enterpriseOnly && isPersonal) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return item.label.toLowerCase().includes(q) || item.keywords.includes(q);
    });

    const formatAuthDate = (raw?: string) => {
        if (!raw) return '—';
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return raw;
        return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="h-screen overflow-hidden bg-black text-white selection:bg-blue-500/30 font-sans flex relative">

            {/* Ambient Background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-600/5 blur-[120px] rounded-full mix-blend-screen" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-indigo-600/5 blur-[100px] rounded-full mix-blend-screen" />
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] mix-blend-overlay" />
            </div>

            {/* Left Sidebar */}
            <aside className="w-64 sm:w-72 h-full shrink-0 border-r border-white/5 bg-black/50 backdrop-blur-xl relative z-10 hidden md:flex flex-col">
                <div className="p-6 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                        <Settings className="w-4 h-4 text-white" />
                    </div>
                    <h1 className="text-xl font-medium tracking-wide">Ajustes</h1>
                </div>

                <div className="px-4 pb-3">
                    <button
                        onClick={() => router.push(`/home/${resolvedSlug}`)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-all font-medium"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Volver al menú</span>
                    </button>
                </div>

                <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto no-scrollbar pb-24 mt-3">
                    {visibleSidebarItems.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-full transition-all text-[14px] font-medium ${isActive
                                    ? 'bg-[#3C4043] text-white'
                                    : 'text-[#E8EAED] hover:bg-[#3C4043]/50'
                                    }`}
                            >
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${item.bg}`}>
                                    <item.icon className={`w-4 h-4 ${item.color}`} />
                                </div>
                                <span className="tracking-wide text-left leading-snug truncate">{item.label}</span>
                            </button>
                        );
                    })}
                </nav>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 h-full overflow-y-auto relative z-10">
                {/* Top Right Identity Switcher */}
                <div className="absolute top-6 right-6 sm:top-8 sm:right-8 z-[2000]">
                    <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                            <button className="relative focus:outline-none group">
                                <div className="absolute inset-[-4px] rounded-full border border-blue-500/0 group-hover:border-blue-500/40 transition-all duration-500" />
                                <Avatar className="w-10 h-10 border border-white/10 shadow-2xl transition-transform group-hover:scale-110 active:scale-95">
                                    <AvatarImage src={currentEntity?.logoUrl || (isPersonal ? currentUser?.photoURL || '' : '')} />
                                    <AvatarFallback className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white font-bold text-xs">
                                        {accountName?.[0] || currentUser?.displayName?.[0] || 'U'}
                                    </AvatarFallback>
                                </Avatar>
                            </button>
                        </DropdownMenu.Trigger>

                        <DropdownMenu.Portal>
                            <DropdownMenu.Content
                                align="end"
                                sideOffset={12}
                                className="w-[340px] bg-[#1A1C1E] border border-white/5 rounded-[2rem] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] backdrop-blur-3xl animate-in fade-in slide-in-from-top-4 duration-300 z-[3000] overflow-hidden p-0"
                            >
                                <div className="flex justify-between items-center px-6 pt-6 mb-4">
                                    <div className="flex-1 text-center">
                                        <p className="text-[11px] font-bold text-white/40 tracking-wider lowercase">{currentUser?.email}</p>
                                    </div>
                                    <DropdownMenu.Item className="focus:outline-none cursor-pointer">
                                        <X className="w-5 h-5 text-white/40 hover:text-white transition-colors" />
                                    </DropdownMenu.Item>
                                </div>

                                <div className="flex flex-col items-center px-8 pb-6 text-center border-b border-white/5">
                                    <div className="relative mb-4">
                                        <Avatar className="w-20 h-20 border border-white/10 shadow-2xl">
                                            <AvatarImage src={currentEntity?.logoUrl || (isPersonal ? currentUser?.photoURL || '' : '')} />
                                            <AvatarFallback className="bg-neutral-800 text-xl font-bold uppercase">
                                                {accountName?.[0] || currentUser?.displayName?.[0] || 'U'}
                                            </AvatarFallback>
                                        </Avatar>
                                    </div>
                                    <h3 className="text-xl font-light text-white mb-2">Hola, {currentUser?.displayName?.split(' ')[0] || 'bienvenido'}</h3>
                                    <p className="text-xs text-blue-400 font-medium">Cuenta activa: {accountName}</p>
                                </div>

                                <div className="max-h-[200px] overflow-y-auto no-scrollbar p-2">
                                    <p className="text-[9px] font-bold text-white/30 tracking-widest uppercase px-4 py-2">Cambiar cuenta</p>
                                    {entities.map(ent => (
                                        <DropdownMenu.Item
                                            key={ent.id}
                                            onSelect={() => {
                                                setActiveEntity(ent.id, ent.slug || ent.id);
                                                router.push(`/home/${ent.slug || ent.id}/ajustes`);
                                            }}
                                            className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 cursor-pointer outline-none transition-all group"
                                        >
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${entityId === ent.id ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-white/50 group-hover:bg-white/10'}`}>
                                                {ent.type === 'persona' ? <User className="w-4 h-4" /> : <Briefcase className="w-4 h-4" />}
                                            </div>
                                            <div className="flex-1 text-left">
                                                <span className={`block text-sm font-medium ${entityId === ent.id ? 'text-white' : 'text-white/70 group-hover:text-white'}`}>{ent.name || ent.id}</span>
                                                <span className="block text-[10px] text-white/30 uppercase tracking-widest">{ent.type === 'persona' ? 'Personal' : 'Empresa'}</span>
                                            </div>
                                        </DropdownMenu.Item>
                                    ))}
                                </div>

                                <div className="p-2 border-t border-white/5 bg-black/20">
                                    <DropdownMenu.Item
                                        onClick={handleLogout}
                                        className="w-full bg-white/[0.03] hover:bg-red-500/10 rounded-xl flex items-center gap-4 cursor-pointer outline-none transition-all px-4 py-3 group"
                                    >
                                        <LogOut className="w-5 h-5 text-white/40 group-hover:text-red-500" />
                                        <span className="text-[11px] font-bold text-white/60 group-hover:text-red-500">Cerrar sesión</span>
                                    </DropdownMenu.Item>
                                </div>
                            </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                </div>

                {/* Mobile Navigation Pills */}
                <div className="md:hidden px-4 pt-5 pb-2 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/5">
                    <button
                        onClick={() => router.push(`/home/${resolvedSlug}`)}
                        className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 text-xs text-gray-300"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Menú
                    </button>
                    {visibleSidebarItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeTab === item.id ? 'bg-blue-600 text-white' : 'bg-white/5 text-gray-300'}`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                <div className="max-w-5xl mx-auto px-6 pt-10 pb-36 md:pt-14 lg:px-12">

                    {/* Header Avatar & Search */}
                    <div className="flex flex-col items-center mb-12">
                        <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleImageUpload} />
                        <motion.div
                            onClick={() => fileInputRef.current?.click()}
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={`w-24 h-24 rounded-full bg-gradient-to-br from-gray-800 to-gray-900 border border-white/10 p-1 mb-5 relative group cursor-pointer ${isUploadingPhoto ? 'animate-pulse' : ''}`}
                        >
                            <div className="w-full h-full rounded-full bg-black flex items-center justify-center overflow-hidden relative">
                                {(() => {
                                    const photoUrl = currentEntity?.logoUrl || (isPersonal ? currentUser?.photoURL : null);
                                    if (photoUrl) {
                                        return <img src={photoUrl} alt="Foto de la cuenta" className="w-full h-full object-cover" />;
                                    }
                                    return (
                                        <div className="text-3xl font-light text-white/50 tracking-widest uppercase">
                                            {accountName?.[0] || 'E'}
                                        </div>
                                    );
                                })()}
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                                    {isUploadingPhoto ? (
                                        <Loader2 className="w-6 h-6 animate-spin text-white/80" />
                                    ) : (
                                        <span className="text-[10px] font-bold text-white/80 uppercase tracking-widest text-center px-2 leading-tight">Cambiar<br />foto</span>
                                    )}
                                </div>
                            </div>
                        </motion.div>

                        <h2 className="text-3xl font-light mb-1.5 tracking-wide">{accountName}</h2>
                        <p className="text-[11px] uppercase tracking-[0.2em] text-blue-400 font-bold mb-8">
                            {isPersonal ? 'Perfil personal · no requiere plan' : 'Cuenta de empresa · plan de mensajería'}
                        </p>

                        {/* Search Bar */}
                        <div className="w-full max-w-2xl relative group">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                            <input
                                type="text"
                                placeholder="Buscar en ajustes (perfil, plan, seguridad, privacidad...)"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-12 pr-6 text-sm text-white focus:outline-none focus:border-blue-500/50 focus:bg-white/10 transition-all font-light placeholder:text-gray-500"
                            />
                        </div>
                    </div>

                    {/* Dynamic Tab Content */}
                    <AnimatePresence mode="wait">
                        {/* TAB 1: PERFIL */}
                        {activeTab === 'profile' && (
                            <motion.div
                                key="profile"
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -16 }}
                                transition={{ duration: 0.25 }}
                                className="w-full max-w-4xl mx-auto space-y-8"
                            >
                                <div>
                                    <h3 className="text-xl font-medium text-white mb-2">Datos de la cuenta</h3>
                                    <p className="text-sm text-gray-400 leading-relaxed font-light">
                                        Datos de contacto y preferencias de <span className="text-white font-medium">{accountName}</span>. Se guardan solo en esta cuenta.
                                    </p>
                                </div>

                                <form onSubmit={handleSaveProfile} className="space-y-6">
                                    <div className="p-6 sm:p-8 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl space-y-6">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold uppercase tracking-widest text-gray-400">Email de Contacto Privado</label>
                                                <input
                                                    type="email"
                                                    value={profileData.contactEmail}
                                                    onChange={e => setProfileData({ ...profileData, contactEmail: e.target.value })}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3.5 text-sm focus:border-blue-500/50 focus:outline-none transition-colors"
                                                    placeholder="ceo@empresa.com"
                                                />
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold uppercase tracking-widest text-gray-400">Teléfono (WhatsApp/Llamadas)</label>
                                                <input
                                                    type="tel"
                                                    value={profileData.phone}
                                                    onChange={e => setProfileData({ ...profileData, phone: e.target.value })}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3.5 text-sm focus:border-blue-500/50 focus:outline-none transition-colors"
                                                    placeholder="+1 (555) 000-0000"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold uppercase tracking-widest text-gray-400">Website Oficial</label>
                                            <input
                                                type="url"
                                                value={profileData.website}
                                                onChange={e => setProfileData({ ...profileData, website: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3.5 text-sm focus:border-blue-500/50 focus:outline-none transition-colors"
                                                placeholder="https://elizmey.system"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold uppercase tracking-widest text-gray-400">Dirección de Operaciones</label>
                                            <textarea
                                                rows={3}
                                                value={profileData.address}
                                                onChange={e => setProfileData({ ...profileData, address: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3.5 text-sm focus:border-blue-500/50 focus:outline-none transition-colors resize-none"
                                                placeholder="Dirección comercial o de oficina..."
                                            />
                                        </div>

                                        <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <Globe className="w-4 h-4 text-blue-400" />
                                                <div>
                                                    <p className="text-sm font-medium text-white">Idioma de la plataforma</p>
                                                    <p className="text-xs text-gray-400">Aplica a los textos generales de la interfaz.</p>
                                                </div>
                                            </div>
                                            <div className="inline-flex rounded-xl bg-black/50 border border-white/10 p-1">
                                                <button
                                                    type="button"
                                                    onClick={() => { setLanguage('es'); toast.success('Idioma cambiado a Español'); }}
                                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${language === 'es' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
                                                >
                                                    Español
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => { setLanguage('en'); toast.success('Language switched to English'); }}
                                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${language === 'en' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
                                                >
                                                    English
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={isSavingProfile}
                                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2"
                                        >
                                            {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                            <span>{isSavingProfile ? 'Guardando...' : 'Guardar Información'}</span>
                                        </button>
                                    </div>
                                </form>
                            </motion.div>
                        )}

                        {/* TAB 2: PLAN Y FACTURACIÓN */}
                        {activeTab === 'billing' && (
                            <motion.div
                                key="billing"
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -16 }}
                                transition={{ duration: 0.25 }}
                                className="w-full max-w-4xl mx-auto space-y-8"
                            >
                                <div className="mb-8">
                                    <h3 className="text-xl font-medium text-white mb-2">Plan y facturación</h3>
                                    <p className="text-sm text-gray-400 leading-relaxed font-light">
                                        {isPersonal
                                            ? 'Un perfil personal no paga plan. El número, los bots y las campañas viven en una cuenta de empresa.'
                                            : 'Este plan es de esta cuenta. La tarjeta se renueva sola. El pago con Solana cubre solo el periodo comprado.'}
                                    </p>
                                </div>

                                <div className="flex flex-col gap-4">
                                    <div className="flex flex-col rounded-[24px] bg-[#202124] transition-colors border border-transparent hover:border-white/5 overflow-hidden">
                                        <div
                                            onClick={() => {
                                                setExpandedModules((p) => ({ ...p, subscriptions: !p.subscriptions }));
                                            }}
                                            className="flex items-center justify-between p-6 cursor-pointer hover:bg-[#2A2B2E] transition-colors"
                                        >
                                            <div className="flex items-start gap-5">
                                                <div className="mt-1">
                                                    <Zap className="w-6 h-6 text-green-400" />
                                                </div>
                                                <div>
                                                    <h4 className="text-[15px] font-medium text-white mb-1">Plan de esta cuenta</h4>
                                                    <p className="text-sm text-gray-400 leading-relaxed max-w-2xl">
                                                        {isPersonal
                                                            ? 'El perfil personal queda libre.'
                                                            : hasActiveSubscription
                                                                ? 'Vigente para la bandeja, los bots y las campañas de esta cuenta.'
                                                                : 'Sin un plan vigente, el menú de esta cuenta queda bloqueado. Los datos se conservan.'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="px-4 flex items-center gap-3">
                                                {!loadingSub && !hasActiveSubscription && !isPersonal && (
                                                    <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                                                        Activar
                                                    </span>
                                                )}
                                                <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${expandedModules.subscriptions ? 'rotate-180' : ''}`} />
                                            </div>
                                        </div>

                                        <AnimatePresence>
                                            {expandedModules.subscriptions && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="p-6 pt-0 md:pl-[84px]">
                                                        {loadingSub ? (
                                                            <div className="flex items-center gap-3 text-gray-400 py-4">
                                                                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                                                                <span className="text-sm font-medium">Cargando detalles de suscripción...</span>
                                                            </div>
                                                        ) : isPersonal ? (
                                                            <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#1A1C1E] p-8">
                                                                <h4 className="text-lg font-medium text-white mb-2">Perfil personal libre</h4>
                                                                <p className="text-sm text-gray-400 mb-6">
                                                                    No hace falta un plan. Para conectar un número de empresa, crear bots y lanzar campañas, usa una cuenta de empresa.
                                                                </p>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => router.push('/home')}
                                                                    className="px-8 py-3 bg-white/10 hover:bg-white/15 text-white text-sm font-semibold rounded-full transition-all"
                                                                >
                                                                    Ver mis cuentas
                                                                </button>
                                                            </div>
                                                        ) : hasActiveSubscription && userId ? (
                                                            <ActiveSubCard
                                                                details={subDetails}
                                                                userId={userId}
                                                                entityId={entityId}
                                                                onSubscriptionChange={fetchSubDetails}
                                                            />
                                                        ) : (
                                                            <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#1A1C1E] p-8 text-center">
                                                                <CreditCard className="w-10 h-10 text-blue-400 mx-auto mb-4" />
                                                                <h4 className="text-lg font-medium text-white mb-2">Esta cuenta no tiene un plan vigente</h4>
                                                                <p className="text-sm text-gray-400 mb-6">
                                                                    Starter cubre la bandeja y los chatbots. Standard suma campañas y audiencias. Pro y Enterprise abren todos los módulos de mensajería. Se paga con tarjeta o con Solana.
                                                                </p>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => router.push(`/subscriptions?entityId=${encodeURIComponent(entityId)}`)}
                                                                    className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-full transition-all"
                                                                >
                                                                    Elegir plan
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* TAB 3: SEGURIDAD (Inicio de sesión + Verificación + Contraseña fusionados) */}
                        {activeTab === 'security' && (
                            <motion.div
                                key="security"
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -16 }}
                                transition={{ duration: 0.25 }}
                                className="w-full max-w-4xl mx-auto space-y-6"
                            >
                                <div>
                                    <h3 className="text-xl font-medium text-white mb-2">Seguridad y acceso</h3>
                                    <p className="text-sm text-gray-400 font-light">
                                        Verificación de correo, método de inicio de sesión, restablecimiento de contraseña y control de sesión.
                                    </p>
                                </div>

                                <div className="rounded-3xl border border-white/10 bg-white/[0.04] divide-y divide-white/5 overflow-hidden">
                                    {/* Correo y verificación */}
                                    <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                                                <Mail className="w-5 h-5 text-blue-400" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="text-sm font-medium text-white">Correo de acceso</h4>
                                                    {currentUser.emailVerified ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                            Verificado
                                                        </span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                            Sin verificar
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-400 mt-1">{currentUser.email}</p>
                                            </div>
                                        </div>
                                        {!currentUser.emailVerified && (
                                            <button
                                                type="button"
                                                onClick={handleSendVerification}
                                                disabled={sendingVerify}
                                                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white disabled:opacity-50 transition-colors"
                                            >
                                                {sendingVerify ? 'Enviando...' : 'Enviar verificación'}
                                            </button>
                                        )}
                                    </div>

                                    {/* Proveedores */}
                                    <div className="p-6 flex items-start gap-4">
                                        <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0">
                                            <ShieldCheck className="w-5 h-5 text-cyan-400" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-medium text-white">Método de inicio de sesión</h4>
                                            <p className="text-xs text-gray-400 mt-1">
                                                {usesGoogle && usesPassword
                                                    ? 'Google + Correo y contraseña'
                                                    : usesGoogle
                                                        ? 'Inicio de sesión con Google (OAuth 2.0)'
                                                        : 'Correo y contraseña'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Contraseña (fusionado aquí) */}
                                    <div className="p-6 space-y-4">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                            <div className="flex items-start gap-4">
                                                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                                                    <Lock className="w-5 h-5 text-indigo-400" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-medium text-white">Contraseña</h4>
                                                    <p className="text-xs text-gray-400 mt-1">
                                                        Envía un enlace seguro a <span className="text-gray-200">{currentUser.email}</span> para crear o cambiar tu contraseña.
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleSendPasswordReset}
                                                disabled={sendingReset}
                                                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white transition-all inline-flex items-center gap-2 shrink-0"
                                            >
                                                {sendingReset ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Key className="w-3.5 h-3.5" />}
                                                {sendingReset ? 'Enviando...' : 'Restablecer contraseña'}
                                            </button>
                                        </div>

                                        {usesGoogle && !usesPassword && (
                                            <div className="rounded-2xl bg-blue-500/10 border border-blue-500/20 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-200">
                                                <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                                                <span>Inicias sesión con Google. Si solicitas el enlace, también podrás usar contraseña directa.</span>
                                            </div>
                                        )}

                                        {resetSentAt && (
                                            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                                                <CheckCircle2 className="w-4 h-4" />
                                                Enlace enviado hoy a las {resetSentAt}. Revisa tu bandeja de entrada.
                                            </p>
                                        )}
                                    </div>

                                    {/* Registro de actividad */}
                                    <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                        <div className="rounded-2xl bg-black/40 border border-white/5 p-4">
                                            <span className="text-gray-500 uppercase tracking-wider text-[10px]">Último inicio de sesión</span>
                                            <p className="text-white font-medium mt-1">{formatAuthDate(currentUser.metadata.lastSignInTime)}</p>
                                        </div>
                                        <div className="rounded-2xl bg-black/40 border border-white/5 p-4">
                                            <span className="text-gray-500 uppercase tracking-wider text-[10px]">Cuenta creada</span>
                                            <p className="text-white font-medium mt-1">{formatAuthDate(currentUser.metadata.creationTime)}</p>
                                        </div>
                                    </div>

                                    {/* UID + Cerrar sesión */}
                                    <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-black/20">
                                        <div className="flex items-center gap-2 text-xs text-gray-400">
                                            <span>ID de usuario:</span>
                                            <code className="px-2 py-1 rounded bg-white/5 text-gray-200 font-mono text-[11px]">{userId}</code>
                                            <button
                                                type="button"
                                                onClick={() => { navigator.clipboard.writeText(userId); toast.success('ID copiado'); }}
                                                className="p-1 text-gray-400 hover:text-white"
                                                title="Copiar UID"
                                            >
                                                <Copy className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 text-xs font-medium transition-colors"
                                        >
                                            <LogOut className="w-3.5 h-3.5" />
                                            Cerrar sesión en este dispositivo
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* TAB 4: PRIVACIDAD Y DATOS */}
                        {activeTab === 'privacy' && (
                            <motion.div
                                key="privacy"
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -16 }}
                                transition={{ duration: 0.25 }}
                                className="w-full max-w-4xl mx-auto space-y-6"
                            >
                                <div>
                                    <h3 className="text-xl font-medium text-white mb-2">Privacidad y datos</h3>
                                    <p className="text-sm text-gray-400 font-light">
                                        Controla el contexto de Lucy IA, tus notificaciones, la exportación de datos y las políticas legales requeridas por Meta.
                                    </p>
                                </div>

                                <div className="rounded-3xl border border-white/10 bg-white/[0.04] divide-y divide-white/5 overflow-hidden">
                                    {[
                                        {
                                            key: 'lucyContextEnabled' as const,
                                            title: 'Contexto inteligente para Lucy IA',
                                            desc: 'Permite que Lucy utilice el contexto de esta cuenta para redactar respuestas y sugerir flujos.',
                                            icon: Sparkles,
                                        },
                                        {
                                            key: 'emailNotifications' as const,
                                            title: 'Notificaciones por correo',
                                            desc: 'Recibe alertas sobre renovaciones, campañas completadas y eventos de seguridad.',
                                            icon: Mail,
                                        },
                                    ].map((pref) => {
                                        const active = privacyPrefs[pref.key];
                                        return (
                                            <div key={pref.key} className="p-6 flex items-center justify-between gap-4">
                                                <div className="flex items-start gap-4">
                                                    <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                                                        <pref.icon className="w-4 h-4 text-purple-300" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-medium text-white">{pref.title}</h4>
                                                        <p className="text-xs text-gray-400 mt-0.5">{pref.desc}</p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isSavingPrivacy}
                                                    onClick={() => handleTogglePrivacy(pref.key)}
                                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${active ? 'bg-blue-600' : 'bg-white/15'}`}
                                                >
                                                    <span
                                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${active ? 'translate-x-6' : 'translate-x-1'}`}
                                                    />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex items-center justify-between gap-4">
                                        <div>
                                            <h4 className="text-sm font-medium text-white">Descargar tus datos</h4>
                                            <p className="text-xs text-gray-400 mt-0.5">Exporta el perfil y preferencias de esta cuenta en JSON.</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleExportAccountData}
                                            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 shrink-0"
                                        >
                                            <Download className="w-3.5 h-3.5" /> Exportar
                                        </button>
                                    </div>

                                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col justify-center gap-2">
                                        <h4 className="text-sm font-medium text-white">Documentos legales</h4>
                                        <div className="flex flex-wrap gap-3 text-xs text-blue-400">
                                            <button type="button" onClick={() => router.push('/privacy')} className="hover:underline inline-flex items-center gap-1">
                                                <FileText className="w-3 h-3" /> Privacidad
                                            </button>
                                            <button type="button" onClick={() => router.push('/terms')} className="hover:underline inline-flex items-center gap-1">
                                                <FileText className="w-3 h-3" /> Términos
                                            </button>
                                            <button type="button" onClick={() => router.push('/data-deletion')} className="hover:underline inline-flex items-center gap-1 text-rose-400">
                                                <Trash2 className="w-3 h-3" /> Eliminación de datos
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* TAB 5: EQUIPO (Solo cuentas de Empresa) */}
                        {activeTab === 'team' && !isPersonal && (
                            <motion.div
                                key="team"
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -16 }}
                                transition={{ duration: 0.25 }}
                                className="w-full max-w-4xl mx-auto space-y-6"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h3 className="text-xl font-medium text-white mb-1">Equipo</h3>
                                        <p className="text-sm text-gray-400 font-light">
                                            Gestiona los colaboradores registrados en <span className="text-white font-medium">{accountName}</span>.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => router.push(`/home/${resolvedSlug}/organigrama`)}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white shrink-0"
                                    >
                                        Ver organigrama <ArrowUpRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <form onSubmit={handleAddTeamMember} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                                    <h4 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">Agregar miembro al equipo</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                        <input
                                            type="text"
                                            value={newMemberName}
                                            onChange={(e) => setNewMemberName(e.target.value)}
                                            placeholder="Nombre completo"
                                            className="sm:col-span-4 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-blue-500/50 focus:outline-none"
                                        />
                                        <input
                                            type="email"
                                            value={newMemberEmail}
                                            onChange={(e) => setNewMemberEmail(e.target.value)}
                                            placeholder="correo@empresa.com"
                                            className="sm:col-span-4 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-blue-500/50 focus:outline-none"
                                        />
                                        <select
                                            value={newMemberRole}
                                            onChange={(e) => setNewMemberRole(e.target.value)}
                                            className="sm:col-span-2 bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:border-blue-500/50 focus:outline-none"
                                        >
                                            <option value="Administrador">Admin</option>
                                            <option value="Agente">Agente</option>
                                            <option value="Analista">Analista</option>
                                        </select>
                                        <button
                                            type="submit"
                                            disabled={isAddingMember}
                                            className="sm:col-span-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            {isAddingMember ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                            Agregar
                                        </button>
                                    </div>
                                </form>

                                <div className="rounded-3xl border border-white/10 bg-white/[0.03] divide-y divide-white/5 overflow-hidden">
                                    <div className="p-5 flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3.5 min-w-0">
                                            <Avatar className="w-10 h-10 border border-white/10">
                                                <AvatarImage src={currentUser.photoURL || ''} />
                                                <AvatarFallback className="bg-blue-600 text-xs font-bold">
                                                    {currentUser.displayName?.[0] || currentUser.email?.[0] || 'U'}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-white truncate">{currentUser.displayName || accountName}</p>
                                                <p className="text-xs text-gray-400 truncate">{currentUser.email}</p>
                                            </div>
                                        </div>
                                        <span className="px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-500/30 shrink-0">
                                            Propietario
                                        </span>
                                    </div>

                                    {teamMembers.map((member) => (
                                        <div key={member.id} className="p-5 flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-semibold text-white shrink-0">
                                                    {member.name?.[0]?.toUpperCase() || '?'}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-white truncate">{member.name}</p>
                                                    <p className="text-xs text-gray-400 truncate">{member.email}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 shrink-0">
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-white/5 border border-white/10 text-gray-300">
                                                    {member.role}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveTeamMember(member.id, member.name)}
                                                    className="p-2 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                    title="Eliminar miembro"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                </div>
            </main>
        </div>
    );
}

export default function ConfigurationPage() {
    return (
        <Suspense fallback={<motion.div className="h-screen bg-black" />}>
            <ConfigurationPageContent />
        </Suspense>
    );
}
