'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { collection, deleteDoc, doc, getDoc, getDocs, runTransaction, setDoc } from 'firebase/firestore';
import { provisionEntityMold, ensureEntityMoldUpToDate } from '@/lib/mold/entityMold';
import { claimEntitySlug, filterRealEntities, generateUniqueEntitySlug, releaseEntitySlug } from '@/lib/entitySlug';

import { usePathname } from 'next/navigation';
import { installApiAuthFetch } from '@/lib/installApiAuthFetch';

// Debe instalarse a nivel de módulo: los hijos hacen fetch en sus efectos antes que este provider.
installApiAuthFetch();

// Evita ejecuciones concurrentes de inicialización para el mismo uid (race condition en React/StrictMode/redirects)
const initInFlightUids = new Set<string>();

interface AuthContextType {
    currentUser: User | null;
    loading: boolean;
    activeEntity: string | null;
    activeEntityRoute: string | null;
    setActiveEntity: (entityId: string, routeSegment?: string) => void;
    loginDemo: () => void;
    logoutDemo: () => void;
    isDemo: boolean;
}

const AuthContext = createContext<AuthContextType>({
    currentUser: null,
    loading: true,
    activeEntity: null,
    activeEntityRoute: null,
    setActiveEntity: () => {},
    loginDemo: () => {},
    logoutDemo: () => {},
    isDemo: false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeEntity, setActiveEntityState] = useState<string | null>(null);
    const [activeEntityRoute, setActiveEntityRoute] = useState<string | null>(null);
    const [isDemo, setIsDemo] = useState(false);
    const pathname = usePathname();

    const loginDemo = () => {
        console.warn('[AuthContext] Demo auth bypass deshabilitado por seguridad.');
    };

    const logoutDemo = () => {
        try {
            localStorage.removeItem('elizmey_demo_mode');
        } catch {}
        setCurrentUser(null);
        setIsDemo(false);
    };

    const setActiveEntity = (entityId: string, routeSegment?: string) => {
        setActiveEntityState(entityId);
        const route = routeSegment || entityId;
        setActiveEntityRoute(route);
        localStorage.setItem('elizmey_active_entity', entityId);
        localStorage.setItem('elizmey_active_entity_route', route);
    };

    useEffect(() => {
        const parts = pathname?.split('/') || [];
        // Entity routes are resolved in EntityRouteResolver (slug → doc id).
        if (parts.length >= 3 && parts[1] === 'home' && parts[2]) {
            return;
        }

        const saved = localStorage.getItem('elizmey_active_entity');
        const savedRoute = localStorage.getItem('elizmey_active_entity_route');
        if (saved) {
            setActiveEntityState(saved);
            setActiveEntityRoute(savedRoute || saved);
        } else {
            setActiveEntityState('life');
            setActiveEntityRoute('life');
        }
    }, [pathname]);

    useEffect(() => {
        try {
            const unsubscribe = onAuthStateChanged(auth, async (user) => {
                if (user) {
                    setIsDemo(false);
                    try {
                        localStorage.removeItem('elizmey_demo_mode');
                    } catch {}

                    // Aislamiento en navegadores compartidos: la entidad activa guardada pertenece a un solo usuario.
                    try {
                        const lastUid = localStorage.getItem('elizmey_last_uid');
                        if (lastUid && lastUid !== user.uid) {
                            localStorage.removeItem('elizmey_active_entity');
                            localStorage.removeItem('elizmey_active_entity_route');
                            setActiveEntityState('life');
                            setActiveEntityRoute('life');
                        }
                        localStorage.setItem('elizmey_last_uid', user.uid);
                    } catch { /* localStorage no disponible */ }

                    // INMEDIATO: Fijar usuario autenticado y liberar loading para que la UI responda al instante
                    setCurrentUser(user);
                    setLoading(false);

                    // Sincronización y provisión en segundo plano (con lock + transacción atómica para evitar entidades duplicadas)
                    (async () => {
                        if (initInFlightUids.has(user.uid)) return;
                        initInFlightUids.add(user.uid);
                        try {
                            const initPromise = (async () => {
                                const userDocRef = doc(db, 'users', user.uid);
                                const isNewUser = await runTransaction(db, async (tx) => {
                                    const snap = await tx.get(userDocRef);
                                    if (snap.exists()) {
                                        tx.update(userDocRef, { lastLogin: new Date() });
                                        return false;
                                    }
                                    tx.set(userDocRef, {
                                        name: user.displayName || 'Unnamed User',
                                        email: user.email,
                                        createdAt: new Date(),
                                        lastLogin: new Date(),
                                    });
                                    return true;
                                });

                                if (isNewUser) {
                                    // Una cuenta nueva comienza únicamente con el perfil Personal ('life').
                                    // Las empresas las crea el usuario manualmente desde el botón "+" en /home.
                                    const initialEntities = [
                                        { id: 'life', name: 'Personal', desc: 'Personal OS', type: 'persona' }
                                    ];
                                    const signedInWithGoogle = user.providerData.some((provider) => provider.providerId === 'google.com');

                                    await Promise.all(initialEntities.map(async (entity) => {
                                        const slug = await generateUniqueEntitySlug(user.uid, entity.name, entity.id);
                                        await Promise.all([
                                            setDoc(doc(db, `users/${user.uid}/entities/${entity.id}`), {
                                                initialized: true,
                                                name: entity.name,
                                                slug,
                                                type: entity.type,
                                                description: entity.desc,
                                                createdAt: new Date()
                                            }, { merge: true }),
                                            setDoc(doc(db, `users/${user.uid}/entities/${entity.id}/settings/general`), {
                                                theme: 'dark'
                                            }, { merge: true }),
                                            setDoc(doc(db, `users/${user.uid}/entities/${entity.id}/integrations/_init`), {
                                                encrypted: false,
                                                updatedAt: new Date()
                                            }, { merge: true })
                                        ]);
                                        await claimEntitySlug(user.uid, entity.id, slug);
                                        await provisionEntityMold(db, user.uid, entity.id);
                                    }));

                                    if (signedInWithGoogle && typeof window !== 'undefined') {
                                        const { queueGmailBootstrap } = await import('@/lib/integrations/gmailAutoConnect');
                                        queueGmailBootstrap({
                                            userId: user.uid,
                                            email: user.email,
                                            entityIds: initialEntities.map((entity) => entity.id),
                                        });
                                    }
                                } else {
                                    // Limpiar automáticamente cualquier "Mi Primera Empresa" auto-sembrada sin suscripción ni personalización
                                    try {
                                        const entitiesSnap = await getDocs(collection(db, `users/${user.uid}/entities`));
                                        const autoSeededCompanies = entitiesSnap.docs.filter((d) => {
                                            const data = d.data();
                                            return (
                                                data.name === 'Mi Primera Empresa' &&
                                                data.type === 'empresa' &&
                                                data.description === 'Business OS' &&
                                                !data.logoUrl
                                            );
                                        });

                                        const removedIds = new Set<string>();
                                        for (const companyDoc of autoSeededCompanies) {
                                            const subSnap = await getDoc(
                                                doc(db, `users/${user.uid}/entities/${companyDoc.id}/subscriptions/current`)
                                            ).catch(() => null);
                                            if (subSnap?.exists()) continue; // Nunca borrar si tiene suscripción
                                            const slug = companyDoc.data().slug;
                                            if (slug) {
                                                await releaseEntitySlug(user.uid, slug).catch(() => {});
                                            }
                                            await deleteDoc(companyDoc.ref).catch(() => {});
                                            removedIds.add(companyDoc.id);
                                        }

                                        const remainingDocs = entitiesSnap.docs.filter((d) => !removedIds.has(d.id));
                                        const realEntities = filterRealEntities(
                                            remainingDocs.map((entityDoc) => ({
                                                id: entityDoc.id,
                                                name: entityDoc.data().name,
                                                slug: entityDoc.data().slug,
                                            }))
                                        );
                                        await Promise.all(
                                            realEntities.map((entity) =>
                                                ensureEntityMoldUpToDate(db, user.uid, entity.id).catch((err) =>
                                                    console.error(`Mold migration failed for entity ${entity.id}:`, err)
                                                )
                                            )
                                        );
                                    } catch (err) {
                                        console.error('Mold migration sweep failed:', err);
                                    }
                                }
                            })();

                            const timeoutPromise = new Promise((_, reject) =>
                                setTimeout(() => reject(new Error('Firestore init timed out')), 4000)
                            );
                            await Promise.race([initPromise, timeoutPromise]);
                        } catch (error) {
                            console.warn("Firestore user sync/provisioning handled (non-blocking):", error);
                        } finally {
                            initInFlightUids.delete(user.uid);
                        }
                    })();
                } else {
                    try {
                        localStorage.removeItem('elizmey_demo_mode');
                    } catch { /* localStorage no disponible */ }
                    setCurrentUser(null);
                    setIsDemo(false);
                    setLoading(false);
                }
                setLoading(false);
            });
            return unsubscribe;
        } catch (err) {
            console.error("AuthContext: Error in onAuthStateChanged setup:", err);
            setLoading(false);
        }
    }, []);

    return (
        <AuthContext.Provider value={{ currentUser, loading, activeEntity, activeEntityRoute, setActiveEntity, loginDemo, logoutDemo, isDemo }}>
            {children}
        </AuthContext.Provider>
    );
};

