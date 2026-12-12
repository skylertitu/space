"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
    Search, 
    Table as TableIcon, 
    Calendar as CalendarIcon, 
    Plus, 
    MoreHorizontal, 
    Megaphone, 
    ChevronDown, 
    Loader2, 
    Clock, 
    Users,
    ArrowLeft,
    SlidersHorizontal,
    BarChart3,
    Check,
    X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useEntityRoute } from "@/hooks/useEntityRoute";
import { toast } from "sonner";

// Modularized Component Imports
import BroadcastsTable from "./components/BroadcastsTable";
import DeleteBroadcastModal from "./components/DeleteBroadcastModal";
import CampaignResults from "./components/CampaignResults";
import LaunchConfirmModal from "./components/LaunchConfirmModal";
import CreateBroadcastAside from "./components/CreateBroadcastAside";

// Firestore + campaign backend
import { db } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";
import type { Broadcast, BroadcastRecipient } from "./lib/types";
import {
    createBroadcast,
    subscribeBroadcasts,
    subscribeRecipients,
    deleteBroadcast as deleteBroadcastDoc,
    renameBroadcast,
    launchBroadcast,
    finalizeBroadcast,
} from "./lib/broadcastService";
import { broadcastScheduleIsDue } from "@/lib/broadcast/scheduleDue";

export type { Broadcast } from "./lib/types";

type SortColumn = "status" | "broadcastTime" | "name";
type SortOrder = "asc" | "desc" | null;

export default function BroadcastsListPage() {
    const router = useRouter();
    const { currentUser } = useAuth();
    const { firestoreId: entityId, routeSegment } = useEntityRoute();

    // Layout states
    const [isRightSidebarOpen, setIsRightSidebarOpen] = useState<boolean>(false);
    const [sidebarMode, setSidebarMode] = useState<"create" | "view" | "edit">("create");
    const [viewMode, setViewMode] = useState<"Table" | "Calendar">("Table");
    const [selectedFilter, setSelectedFilter] = useState<string>("All");
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [isFilterMenuOpen, setIsFilterMenuOpen] = useState<boolean>(false);
    const [isStatsMenuOpen, setIsStatsMenuOpen] = useState<boolean>(false);
    const filterPopoverRef = useRef<HTMLDivElement>(null);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
    const [sortOrder, setSortOrder] = useState<SortOrder>(null);

    // Row Actions Dropdown state
    const [activeRowMenuId, setActiveRowMenuId] = useState<string | null>(null);

    // Modal target states
    const [deleteTarget, setDeleteTarget] = useState<Broadcast | null>(null);
    const [launchTarget, setLaunchTarget] = useState<Broadcast | null>(null);
    const [launching, setLaunching] = useState(false);
    const [resultsBroadcast, setResultsBroadcast] = useState<Broadcast | null>(null);
    const [resultsRecipients, setResultsRecipients] = useState<BroadcastRecipient[]>([]);
    const [resultsRecipientsLoading, setResultsRecipientsLoading] = useState(false);

    // Selected campaign for viewing
    const [selectedCampaignForEdit, setSelectedCampaignForEdit] = useState<Broadcast | null>(null);

    // Data table state (loaded from Firestore)
    const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);

    // Tenant path
    const tenantPath = currentUser?.uid && entityId
        ? `users/${currentUser.uid}/entities/${entityId}`
        : "";

    // Subscribe to persisted broadcasts (realtime).
    useEffect(() => {
        if (!tenantPath) return;
        const unsub = subscribeBroadcasts(tenantPath, setBroadcasts);
        return () => unsub();
    }, [tenantPath]);

    // Auto-close campaigns stuck in "Sending" when every recipient is already sent/failed.
    const finalizeTriedRef = useRef<Set<string>>(new Set());
    useEffect(() => {
        if (!currentUser?.uid || !entityId) return;
        broadcasts
            .filter((b) => b.status === "Sending")
            .forEach((b) => {
                if (finalizeTriedRef.current.has(b.id)) return;
                finalizeTriedRef.current.add(b.id);
                finalizeBroadcast(currentUser.uid!, entityId, b.id).catch(() => {
                    finalizeTriedRef.current.delete(b.id);
                });
            });
    }, [broadcasts, currentUser?.uid, entityId]);

    // Si la hora programada ya pasó, la campaña sale sola. Una a la vez.
    const dueLaunchRef = useRef<Set<string>>(new Set());
    const dueLaunchingRef = useRef(false);
    useEffect(() => {
        if (!currentUser?.uid || !entityId || dueLaunchingRef.current) return;
        const due = broadcasts.find(
            (b) =>
                b.status === "Scheduled" &&
                broadcastScheduleIsDue(b.scheduleAt || b.broadcastTime) &&
                !dueLaunchRef.current.has(b.id)
        );
        if (!due) return;
        dueLaunchRef.current.add(due.id);
        dueLaunchingRef.current = true;
        launchBroadcast(currentUser.uid, entityId, due.id)
            .then((result) => {
                if (result.ok) toast.success(`Campaña programada en envío: ${due.name}`);
                else dueLaunchRef.current.delete(due.id);
            })
            .catch(() => {
                dueLaunchRef.current.delete(due.id);
            })
            .finally(() => {
                dueLaunchingRef.current = false;
            });
    }, [broadcasts, currentUser?.uid, entityId]);

    // Row menu & filter popover click outside listener
    const rowMenuRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (rowMenuRef.current && !rowMenuRef.current.contains(event.target as Node)) {
                const isToggle = (event.target as HTMLElement).closest(".actions-toggle-btn");
                if (!isToggle) setActiveRowMenuId(null);
            }
            if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target as Node)) {
                setIsFilterMenuOpen(false);
                setIsStatsMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Subscribe to results recipients list (if results view is open)
    useEffect(() => {
        if (!tenantPath || !resultsBroadcast) {
            setResultsRecipients([]);
            setResultsRecipientsLoading(false);
            return;
        }
        setResultsRecipientsLoading(true);
        const unsub = subscribeRecipients(tenantPath, resultsBroadcast.id, (list) => {
            setResultsRecipients(list);
            setResultsRecipientsLoading(false);
        });
        return () => unsub();
    }, [tenantPath, resultsBroadcast]);

    // Sorting implementation
    const handleSort = (column: SortColumn) => {
        if (sortColumn === column) {
            if (sortOrder === "asc") setSortOrder("desc");
            else if (sortOrder === "desc") {
                setSortColumn(null);
                setSortOrder(null);
            } else setSortOrder("asc");
        } else {
            setSortColumn(column);
            setSortOrder("asc");
        }
    };

    // Filter categories (Spanish labels, preserving internal status values)
    const categories = [
        { name: "All", label: "Todas", dotColor: "bg-blue-500" },
        { name: "Draft", label: "Borrador", dotColor: "bg-neutral-400" },
        { name: "Scheduled", label: "Programadas", dotColor: "bg-amber-500" },
        { name: "Sending", label: "Enviando", dotColor: "bg-emerald-500" },
        { name: "Completed", label: "Completadas", dotColor: "bg-green-500" },
        { name: "Failed", label: "Fallidas", dotColor: "bg-rose-500" }
    ];
    const activeCategory = categories.find((c) => c.name === selectedFilter) || categories[0];

    // Filter and Sort Broadcasts
    const aggregateStats = useMemo(() => {
        const totals = { campaigns: broadcasts.length, recipients: 0, replied: 0, failed: 0, completed: 0 };
        broadcasts.forEach((b) => {
            totals.recipients += b.stats?.total ?? b.recipients ?? 0;
            totals.replied += b.stats?.replied ?? 0;
            totals.failed += b.stats?.failed ?? 0;
            if (b.status === "Completed") totals.completed += 1;
        });
        return totals;
    }, [broadcasts]);

    const processedBroadcasts = useMemo(() => {
        let list = [...broadcasts];

        // Search filter
        if (searchQuery.trim() !== "") {
            const query = searchQuery.toLowerCase();
            list = list.filter(b => 
                (b.name || "").toLowerCase().includes(query) ||
                (b.labels || "").toLowerCase().includes(query)
            );
        }

        // Status tab filter
        if (selectedFilter !== "All") {
            list = list.filter(b => b.status === selectedFilter);
        }

        // Sort
        if (sortColumn && sortOrder) {
            list.sort((a, b) => {
                let valA = a[sortColumn] || "";
                let valB = b[sortColumn] || "";

                if (sortColumn === "broadcastTime") {
                    const timeA = a.broadcastTime ? new Date(a.broadcastTime).getTime() : 0;
                    const timeB = b.broadcastTime ? new Date(b.broadcastTime).getTime() : 0;
                    return sortOrder === "asc" ? timeA - timeB : timeB - timeA;
                }

                valA = valA.toString().toLowerCase();
                valB = valB.toString().toLowerCase();

                if (valA < valB) return sortOrder === "asc" ? -1 : 1;
                if (valA > valB) return sortOrder === "asc" ? 1 : -1;
                return 0;
            });
        }

        return list;
    }, [broadcasts, searchQuery, selectedFilter, sortColumn, sortOrder]);

    const calendarGroups = useMemo(() => {
        const groups = new Map<string, Broadcast[]>();
        processedBroadcasts.forEach((broadcast) => {
            const raw = broadcast.scheduleAt || (broadcast.broadcastTime && broadcast.broadcastTime !== "-" ? broadcast.broadcastTime : "");
            const parsed = raw ? Date.parse(String(raw).includes("T") ? String(raw) : String(raw).replace(" ", "T")) : NaN;
            const key = Number.isNaN(parsed)
                ? "Sin fecha"
                : new Date(parsed).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
            const list = groups.get(key) || [];
            list.push(broadcast);
            groups.set(key, list);
        });
        return Array.from(groups.entries());
    }, [processedBroadcasts]);

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "Draft":
                return <Badge className="bg-[#1b1c24] text-neutral-400 border-white/5 hover:bg-[#1b1c24]">Draft</Badge>;
            case "Scheduled":
                return <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/10">Scheduled</Badge>;
            case "Sending":
                return <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/10 animate-pulse">Sending</Badge>;
            case "Completed":
                return <Badge className="bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/10">Completed</Badge>;
            case "Failed":
                return <Badge className="bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/10">Failed</Badge>;
            default:
                return <Badge className="bg-neutral-800 text-neutral-400">{status}</Badge>;
        }
    };

    // Action handlers
    const handleOpenAddSidebar = () => {
        setSelectedCampaignForEdit(null);
        setSidebarMode("create");
        setIsRightSidebarOpen(true);
    };

    const handleViewBroadcast = (broadcast: Broadcast) => {
        setSelectedCampaignForEdit(broadcast);
        setSidebarMode("view");
        setIsRightSidebarOpen(true);
        setActiveRowMenuId(null);
    };

    const EDITABLE_STATUSES = ["Draft", "Scheduled"];

    const handleEditBroadcast = (broadcast: Broadcast) => {
        if (!EDITABLE_STATUSES.includes(broadcast.status)) {
            toast.error("Solo puedes editar campañas en borrador o programadas.");
            return;
        }
        setSelectedCampaignForEdit(broadcast);
        setSidebarMode("edit");
        setIsRightSidebarOpen(true);
        setActiveRowMenuId(null);
    };

    const handleClone = async (broadcast: Broadcast) => {
        setActiveRowMenuId(null);
        if (!tenantPath || !broadcast.segmentConfig || !broadcast.message) {
            toast.error("No se puede clonar esta campaña.");
            return;
        }
        try {
            await createBroadcast(tenantPath, {
                name: `${broadcast.name} (Copia)`,
                labels: broadcast.labels,
                channel: broadcast.channel,
                segment: broadcast.segment,
                segmentConfig: broadcast.segmentConfig,
                message: broadcast.message,
                botId: broadcast.botId,
                botName: broadcast.botName,
                deliverySpeed: broadcast.deliverySpeed,
                sendImmediately: true,
                scheduleAt: null,
            });
            toast.success("Campaña clonada.");
        } catch (e: any) {
            toast.error(`Error al clonar: ${e.message}`);
        }
    };

    const handleDeleteClick = (broadcast: Broadcast) => {
        setDeleteTarget(broadcast);
        setActiveRowMenuId(null);
    };

    const confirmDelete = async () => {
        if (deleteTarget && tenantPath) {
            try {
                await deleteBroadcastDoc(tenantPath, deleteTarget.id);
                toast.success("Campaña eliminada.");
            } catch (e: any) {
                toast.error(`Error al eliminar: ${e.message}`);
            }
            setDeleteTarget(null);
        }
    };

    const handleRequestLaunch = (broadcast: Broadcast) => {
        setActiveRowMenuId(null);
        setLaunchTarget(broadcast);
    };

    const confirmLaunch = async () => {
        if (!launchTarget || !currentUser?.uid) return;
        setLaunching(true);
        try {
            const result = await launchBroadcast(currentUser.uid, entityId, launchTarget.id);
            if (result.ok) {
                toast.success(
                    `Campaña iniciada: ${result.summary?.sent || 0} enviados, ${result.summary?.failed || 0} fallidos.`
                );
                setLaunchTarget(null);
            } else {
                toast.error(result.error || "Error al iniciar la campaña.");
            }
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setLaunching(false);
        }
    };

    const handleResumeBroadcast = async (broadcast: Broadcast) => {
        if (!currentUser?.uid) return;
        setActiveRowMenuId(null);
        toast.loading("Reanudando campaña...", { id: `resume-${broadcast.id}` });
        try {
            const result = await launchBroadcast(currentUser.uid, entityId, broadcast.id, {
                resume: true,
            });
            if (result.ok) {
                toast.success(
                    `Campaña reanudada: ${result.summary?.sent || 0} enviados, ${result.summary?.failed || 0} fallidos.`,
                    { id: `resume-${broadcast.id}` }
                );
            } else {
                toast.error(result.error || "No se pudo reanudar.", { id: `resume-${broadcast.id}` });
            }
        } catch (e: any) {
            toast.error(e.message, { id: `resume-${broadcast.id}` });
        }
    };

    const handleRetryFailed = async (broadcast: Broadcast) => {
        if (!currentUser?.uid) return;
        setActiveRowMenuId(null);
        toast.loading("Reintentando envíos fallidos...", { id: `retry-${broadcast.id}` });
        try {
            const result = await launchBroadcast(currentUser.uid, entityId, broadcast.id, {
                retryFailed: true,
            });
            if (result.ok) {
                toast.success(
                    `Reintento: ${result.summary?.sent || 0} enviados, ${result.summary?.failed || 0} fallidos.`,
                    { id: `retry-${broadcast.id}` }
                );
            } else {
                toast.error(result.error || "No se pudo reintentar.", { id: `retry-${broadcast.id}` });
            }
        } catch (e: any) {
            toast.error(e.message, { id: `retry-${broadcast.id}` });
        }
    };

    const handleViewResults = (broadcast: Broadcast) => {
        setActiveRowMenuId(null);
        setResultsBroadcast(broadcast);
    };

    const handleRename = async (broadcast: Broadcast, name: string) => {
        if (!tenantPath) return;
        try {
            await renameBroadcast(tenantPath, broadcast.id, name);
        } catch (e: any) {
            toast.error(`Error al renombrar: ${e.message}`);
        }
    };

    const handleCreateSuccess = (message: string) => {
        toast.success(message);
        setIsRightSidebarOpen(false);
    };

    return (
        <div className="flex h-screen w-full max-w-full bg-[#07080a] text-white font-outfit font-normal antialiased tracking-tight overflow-hidden">
            {/* Main Content Area */}
            <main className="flex-1 flex flex-col p-6 overflow-hidden relative">
                {/* Page Title Header */}
                <div className="mb-4 shrink-0">
                    <h1 className="text-2xl sm:text-3xl font-normal text-white tracking-tight">
                        Difusiones
                    </h1>
                </div>

                {/* Header Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 shrink-0">
                    {/* Buscador unificado con iconos integrados de Resumen y Filtrado por estado */}
                    <div ref={filterPopoverRef} className="relative flex-1 max-w-lg">
                        <div className="relative flex items-center bg-white/[0.03] border border-white/10 focus-within:border-violet-500/60 focus-within:ring-1 focus-within:ring-violet-500/30 rounded-xl transition-all">
                            <Search className="ml-3 w-4 h-4 text-neutral-500 shrink-0" />
                            <input
                                type="text"
                                placeholder="Buscar campañas..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="flex-1 min-w-0 bg-transparent border-none outline-none px-2.5 py-2.5 text-xs text-white placeholder:text-neutral-500"
                            />

                            {/* Chip compacto cuando hay un filtro de estado activo */}
                            {selectedFilter !== "All" && (
                                <span className="mr-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-[11px] text-violet-200 shrink-0">
                                    <span className={cn("w-1.5 h-1.5 rounded-full", activeCategory.dotColor)} />
                                    <span>{activeCategory.label}</span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedFilter("All")}
                                        className="text-violet-300/70 hover:text-white cursor-pointer"
                                        title="Quitar filtro"
                                        aria-label="Quitar filtro"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </span>
                            )}

                            {/* Separador sutil */}
                            <div className="h-4 w-px bg-white/10 mx-1 shrink-0" />

                            {/* Botón Resumen de métricas */}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsStatsMenuOpen((v) => !v);
                                    setIsFilterMenuOpen(false);
                                }}
                                title="Resumen de campañas"
                                aria-label="Resumen de campañas"
                                className={cn(
                                    "p-1.5 mr-0.5 rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1 text-[11px]",
                                    isStatsMenuOpen
                                        ? "bg-white/10 text-white"
                                        : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                )}
                            >
                                <BarChart3 className="w-3.5 h-3.5" />
                                <span className="hidden md:inline font-mono text-[10px] text-neutral-300 tabular-nums">
                                    {aggregateStats.campaigns}
                                </span>
                            </button>

                            {/* Botón Filtro por estado / categoría */}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsFilterMenuOpen((v) => !v);
                                    setIsStatsMenuOpen(false);
                                }}
                                title="Filtrar por estado"
                                aria-label="Filtrar por estado"
                                className={cn(
                                    "p-1.5 mr-1.5 rounded-lg transition-colors cursor-pointer shrink-0 relative",
                                    isFilterMenuOpen || selectedFilter !== "All"
                                        ? "bg-violet-500/20 text-violet-300"
                                        : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                )}
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                {selectedFilter !== "All" && (
                                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-violet-400" />
                                )}
                            </button>
                        </div>

                        {/* Popover: Filtrar por estado */}
                        {isFilterMenuOpen && (
                            <div className="absolute right-0 top-full mt-2 w-60 bg-[#0e1017]/95 border border-white/10 backdrop-blur-2xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-2 z-50">
                                <div className="flex items-center justify-between px-2.5 py-1.5 mb-1 border-b border-white/5">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                                        Filtrar por estado
                                    </span>
                                    {selectedFilter !== "All" && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedFilter("All");
                                                setIsFilterMenuOpen(false);
                                            }}
                                            className="text-[10px] text-violet-400 hover:text-violet-300 cursor-pointer"
                                        >
                                            Limpiar
                                        </button>
                                    )}
                                </div>
                                <div className="space-y-0.5">
                                    {categories.map((cat) => {
                                        const count = broadcasts.filter((b) => cat.name === "All" || b.status === cat.name).length;
                                        const active = selectedFilter === cat.name;
                                        return (
                                            <button
                                                key={cat.name}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedFilter(cat.name);
                                                    setIsFilterMenuOpen(false);
                                                }}
                                                className={cn(
                                                    "w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer",
                                                    active
                                                        ? "bg-violet-500/15 text-white font-medium"
                                                        : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
                                                )}
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span className={cn("w-2 h-2 rounded-full", cat.dotColor)} />
                                                    <span>{cat.label}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] text-neutral-400 bg-white/5 px-1.5 py-0.5 rounded-full font-mono tabular-nums">
                                                        {count}
                                                    </span>
                                                    {active && <Check className="w-3.5 h-3.5 text-violet-400" />}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Popover: Resumen de métricas */}
                        {isStatsMenuOpen && (
                            <div className="absolute right-0 top-full mt-2 w-72 bg-[#0e1017]/95 border border-white/10 backdrop-blur-2xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-3 z-50">
                                <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400 px-1 mb-2.5">
                                    Resumen de Difusiones
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { label: "Campañas", value: aggregateStats.campaigns, accent: "text-white" },
                                        { label: "Destinatarios", value: aggregateStats.recipients, accent: "text-blue-300" },
                                        { label: "Completadas", value: aggregateStats.completed, accent: "text-emerald-400" },
                                        { label: "Respuestas", value: aggregateStats.replied, accent: "text-violet-300" },
                                        { label: "Fallos", value: aggregateStats.failed, accent: "text-rose-400" },
                                    ].map((s) => (
                                        <div
                                            key={s.label}
                                            className="px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5 flex flex-col"
                                        >
                                            <span className="text-[10px] text-neutral-500">{s.label}</span>
                                            <span className={cn("text-base font-medium tabular-nums mt-0.5", s.accent)}>
                                                {s.value}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/5">
                            <button
                                onClick={() => setViewMode("Table")}
                                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-normal transition-all ${
                                    viewMode === "Table"
                                        ? "bg-white/10 text-violet-300 font-medium"
                                        : "text-neutral-400 hover:text-white"
                                }`}
                            >
                                <TableIcon className="w-3.5 h-3.5" />
                                <span>Tabla</span>
                            </button>
                            <button
                                onClick={() => setViewMode("Calendar")}
                                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-normal transition-all ${
                                    viewMode === "Calendar"
                                        ? "bg-white/10 text-violet-300 font-medium"
                                        : "text-neutral-400 hover:text-white"
                                }`}
                            >
                                <CalendarIcon className="w-3.5 h-3.5" />
                                <span>Calendario</span>
                            </button>
                        </div>

                        <Button 
                            onClick={handleOpenAddSidebar}
                            className="bg-violet-600 hover:bg-violet-500 text-white font-normal text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 active:scale-95 transition-all shadow-md shadow-violet-600/20"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Crear Difusión</span>
                        </Button>
                    </div>
                </div>

                {/* Content / Table Component */}
                <div className="flex-1 overflow-auto custom-scrollbar relative">
                    {viewMode === "Table" ? (
                        <BroadcastsTable 
                            processedBroadcasts={processedBroadcasts}
                            sortColumn={sortColumn}
                            sortOrder={sortOrder}
                            handleSort={handleSort}
                            getStatusBadge={getStatusBadge}
                            handleViewBroadcast={handleViewBroadcast}
                            handleEditBroadcast={handleEditBroadcast}
                            activeRowMenuId={activeRowMenuId}
                            setActiveRowMenuId={setActiveRowMenuId}
                            rowMenuRef={rowMenuRef}
                            handleClone={handleClone}
                            handleDeleteClick={handleDeleteClick}
                    onLaunch={handleRequestLaunch}
                    onResume={handleResumeBroadcast}
                    onRetryFailed={handleRetryFailed}
                    onViewResults={handleViewResults}
                            handleRename={handleRename}
                        />
                    ) : (
                        <div className="space-y-3">
                            {calendarGroups.length === 0 ? (
                                <div className="py-16 text-center text-xs text-neutral-500 border border-white/5 rounded-xl bg-[#0b0c10]/40">
                                    No hay campañas para estas fechas.
                                </div>
                            ) : calendarGroups.map(([day, items]) => (
                                <div key={day} className="rounded-xl border border-white/5 bg-[#0b0c10]/40">
                                    <p className="px-4 py-2 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-white/5">{day}</p>
                                    {items.map((broadcast) => (
                                        <button
                                            key={broadcast.id}
                                            type="button"
                                            onClick={() => handleViewBroadcast(broadcast)}
                                            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs border-t border-white/5 first:border-t-0 hover:bg-white/[0.03]"
                                        >
                                            <span className="text-white">{broadcast.name}</span>
                                            <span className="text-neutral-500">{broadcast.status} · {broadcast.stats?.total ?? broadcast.recipients ?? 0}</span>
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            {/* Campaign Creator / Editor Side panel */}
            <CreateBroadcastAside
                isOpen={isRightSidebarOpen}
                onClose={() => setIsRightSidebarOpen(false)}
                sidebarMode={sidebarMode}
                initialData={selectedCampaignForEdit}
                tenantPath={tenantPath}
                entityId={entityId}
                currentUser={currentUser}
                onSuccess={handleCreateSuccess}
                onRequestEdit={
                    sidebarMode === "view" &&
                    selectedCampaignForEdit &&
                    EDITABLE_STATUSES.includes(selectedCampaignForEdit.status)
                        ? () => setSidebarMode("edit")
                        : undefined
                }
            />

            {/* Custom Delete Confirmation Modal */}
            {deleteTarget && (
                <DeleteBroadcastModal 
                    deleteTarget={deleteTarget}
                    setDeleteTarget={setDeleteTarget}
                    confirmDelete={confirmDelete}
                />
            )}

            {/* Launch confirmation */}
            {launchTarget && (
                <LaunchConfirmModal
                    broadcast={launchTarget}
                    launching={launching}
                    onCancel={() => setLaunchTarget(null)}
                    onConfirm={confirmLaunch}
                />
            )}

            {/* Per-recipient results */}
            {resultsBroadcast && (
                <CampaignResults
                    broadcast={resultsBroadcast}
                    recipients={resultsRecipients}
                    recipientsLoading={resultsRecipientsLoading}
                    tenantPath={tenantPath}
                    onClose={() => setResultsBroadcast(null)}
                    onRetryFailed={() => handleRetryFailed(resultsBroadcast)}
                />
            )}
        </div>
    );
}
