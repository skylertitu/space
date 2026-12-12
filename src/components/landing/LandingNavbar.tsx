'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, MessageSquare, ArrowRight } from 'lucide-react';

export const LandingNavbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      <motion.nav
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="fixed top-0 left-0 w-full z-[100] px-6 sm:px-10 py-4 bg-transparent"
      >
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-6">
          {/* Logo y Titular de la plataforma */}
          <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity shrink-0">
            <img
              src="/assets/rai-logo.png"
              alt="elizmey"
              className="h-10 w-10 sm:h-11 sm:w-11 object-contain"
            />
            <div className="flex flex-col">
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-none">
                elizmey
              </span>
              <span className="text-[10px] sm:text-[11px] text-blue-400 font-medium tracking-wider uppercase mt-1 flex items-center gap-1">
                <MessageSquare className="w-3 h-3" />
                Mensajería Automática
              </span>
            </div>
          </Link>

          {/* Botones de acción */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <Link href="/login">
              <button
                type="button"
                className="px-5 py-2 text-xs sm:text-sm font-medium text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-full transition-colors cursor-pointer"
              >
                Iniciar Sesión
              </button>
            </Link>
            <Link href="/login?register=true">
              <button
                type="button"
                className="px-5 py-2 text-xs sm:text-sm font-semibold text-black bg-white hover:bg-zinc-200 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Comenzar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>

          {/* Botón menú móvil */}
          <button
            type="button"
            className="sm:hidden p-2 text-white/80 hover:text-white transition-colors cursor-pointer"
            aria-label="Abrir menú"
            onClick={() => setIsMobileMenuOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </motion.nav>

      {/* Menú Móvil */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-2xl sm:hidden flex flex-col p-6"
          >
            <div className="flex justify-between items-center mb-8">
              <div className="flex items-center gap-2.5">
                <img src="/assets/rai-logo.png" alt="elizmey" className="w-8 h-8 object-contain" />
                <span className="text-lg font-bold text-white">elizmey</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 text-white/70 hover:text-white cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex flex-col gap-3 mt-auto pb-6">
              <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                <button
                  type="button"
                  className="w-full py-3.5 text-sm font-medium text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl transition-colors cursor-pointer"
                >
                  Iniciar Sesión
                </button>
              </Link>
              <Link href="/login?register=true" onClick={() => setIsMobileMenuOpen(false)}>
                <button
                  type="button"
                  className="w-full py-3.5 text-sm font-semibold text-black bg-white hover:bg-zinc-200 rounded-2xl transition-colors cursor-pointer"
                >
                  Crear Cuenta Gratis
                </button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
