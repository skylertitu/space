'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

export function CTASection() {
  return (
    <section className="py-24 md:py-36 px-6 md:px-12 relative overflow-hidden bg-black border-t border-white/5">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-600/15 blur-[130px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="w-full max-w-4xl mx-auto text-center relative z-10"
      >
        <span className="text-blue-400 text-xs uppercase tracking-[0.22em] font-medium block mb-4">
          Comienza Hoy
        </span>
        <h2 className="text-3xl sm:text-4xl lg:text-6xl font-light font-sans text-white mb-6 tracking-tight leading-[1.1]">
          Automatiza tu mensajería con{' '}
          <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent font-normal">
            elizmey
          </span>
        </h2>
        <p className="text-zinc-300 text-base md:text-lg font-light leading-relaxed mb-10 max-w-2xl mx-auto">
          Unifica tus canales, crea chatbots inteligentes y programa campañas de difusión en minutos desde tu propio centro de mando.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/login?register=true"
            className="px-8 py-4 bg-white text-black font-semibold text-sm rounded-full hover:bg-zinc-200 transition-all w-full sm:w-auto inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Crear Cuenta Gratis</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="px-8 py-4 bg-white/5 border border-white/15 text-white font-medium text-sm rounded-full hover:bg-white/10 transition-colors w-full sm:w-auto inline-flex items-center justify-center cursor-pointer"
          >
            Iniciar Sesión
          </Link>
        </div>

        <div className="mt-20 md:mt-24 flex justify-center">
          <div className="w-44 h-44 md:w-56 md:h-56 relative rounded-full overflow-hidden shadow-[0_0_60px_rgba(59,130,246,0.2)] border border-white/10 group bg-black p-4">
            <img
              src="/assets/rai-logo-circular.png"
              alt="elizmey Logo"
              className="w-full h-full object-contain rounded-full group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        </div>
      </motion.div>
    </section>
  );
}
