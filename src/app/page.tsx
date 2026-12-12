'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { HeroAskElizmeyBar } from '@/components/landing/HeroAskElizmeyBar';

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  seed: number;
}

const OrionStardust = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<StarParticle[]>([]);
  const animationFrame = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();

    const particleCount = 120;
    particles.current = Array.from({ length: particleCount }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.1,
      vy: (Math.random() - 0.5) * 0.1,
      size: Math.random() * 1.2 + 0.4,
      seed: Math.random(),
    }));

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        const twinkle = 0.2 + Math.abs(Math.sin(Date.now() * 0.0012 + p.seed * 12)) * 0.35;
        ctx.fillStyle = `rgba(191, 219, 254, ${twinkle})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      animationFrame.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resize);
      if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
    };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 z-[5] pointer-events-none" />;
};

export default function LandingPage() {
  const reduceMotion = !!useReducedMotion();

  return (
    <div className="h-[100svh] bg-black text-white relative flex flex-col selection:bg-blue-500/30 overflow-hidden">
      <LandingNavbar />

      {/* Fondo de la Nebulosa y Constelación de Orión */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src="/assets/orion-bg.jpg"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center scale-[1.03] opacity-85 select-none"
        />
        {/* Viñeta oscura sutil para garantizar contraste perfecto del texto y la barra */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.68) 65%, rgba(0,0,0,0.88) 100%)',
          }}
        />
      </div>

      {/* Destellos estelares sutiles */}
      <OrionStardust />

      {/* Contenido principal centrado más arriba */}
      <section className="relative z-[10] w-full h-full px-5 sm:px-8 md:px-12 xl:px-[76px] flex flex-col items-center justify-center -mt-6 md:-mt-10 gap-7 md:gap-9">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="w-full max-w-4xl flex flex-col items-center text-center"
        >
          <span className="text-blue-300 text-xs md:text-sm tracking-[0.24em] uppercase font-medium mb-3.5 block drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
            Plataforma de Mensajería Automática
          </span>

          <h1 className="text-[2rem] sm:text-4xl md:text-5xl xl:text-6xl font-light tracking-tight text-white mb-4 leading-[1.12] drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]">
            Plataforma de Mensajería
            <br className="hidden sm:block" />{' '}
            y Automatización{' '}
            <span className="bg-gradient-to-r from-blue-300 via-blue-400 to-indigo-400 bg-clip-text text-transparent font-normal">
              Inteligente
            </span>
          </h1>

          <p className="text-xs sm:text-sm md:text-base leading-relaxed text-zinc-200/85 font-light max-w-2xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
            Automatiza tus comunicaciones masivas, chatbots de WhatsApp y bandejas omnicanal desde un centro de mando unificado.
          </p>
        </motion.div>

        {/* Barra de búsqueda interactiva Ask elizmey */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut', delay: 0.15 }}
          className="w-full flex justify-center shrink-0"
        >
          <HeroAskElizmeyBar />
        </motion.div>
      </section>
    </div>
  );
}
