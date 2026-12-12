'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Zap,
  Globe,
  Users,
  Target,
  Sparkles,
  Activity,
  ArrowRight,
  MessageSquare,
  Bot,
  Megaphone,
  BarChart3,
  Share2,
  RefreshCw,
} from 'lucide-react';

interface FeatureItem {
  title: string;
  desc: string;
}

interface CommonSectionProps {
  id?: string;
  title: string;
  subtitle: string;
  description?: string;
  items: FeatureItem[];
  imageSrc?: string;
  imageClassName?: string;
  customMedia?: React.ReactNode;
  imageRight?: boolean;
  showButton?: boolean;
  buttonText?: string;
  buttonHref?: string;
  gradient?: string;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  // Innovation items
  'Bandeja Omnicanal Unificada': MessageSquare,
  'Chatbots Inteligentes 24/7': Bot,
  'Difusiones Masivas Programadas': Megaphone,
  'Audiencias y CRM Integrado': Users,
  // Philosophy items
  'Conecta tus canales oficiales': Share2,
  'Diseña flujos visuales sin código': Sparkles,
  'Escala con métricas en tiempo real': BarChart3,
  // Architecture items
  'API Oficial de WhatsApp Cloud': Zap,
  'Traspaso Humano Instantáneo': RefreshCw,
  'Aislamiento Multi-Entorno y Seguridad': ShieldCheck,
  // Fallbacks
  'Alcance Global': Globe,
  'Monitoreo Activo': Activity,
};

export function InfoSection({
  id,
  title,
  subtitle,
  description,
  items,
  imageSrc,
  imageClassName = '',
  customMedia,
  imageRight = true,
  showButton = false,
  buttonText,
  buttonHref = '/login',
  gradient = 'from-blue-500/20 via-purple-500/10 to-transparent',
}: CommonSectionProps) {
  return (
    <section id={id} className="py-24 md:py-36 px-6 md:px-12 bg-black relative overflow-hidden border-t border-white/5">
      {/* Background Glow */}
      <div
        className={`absolute top-1/2 ${
          imageRight ? 'right-0' : 'left-0'
        } -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-br ${gradient} blur-[120px] opacity-30 pointer-events-none`}
      />

      <div
        className={`max-w-[1400px] mx-auto flex flex-col ${
          imageRight ? 'lg:flex-row' : 'lg:flex-row-reverse'
        } items-center gap-14 lg:gap-20`}
      >
        {/* Text Content */}
        <div className="flex-1 space-y-8 z-10">
          <div className="space-y-4">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-3xl md:text-4xl lg:text-5xl font-light text-white tracking-tight leading-[1.12]"
            >
              {title}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-base md:text-lg text-zinc-300 font-light leading-relaxed max-w-xl"
            >
              {subtitle}
            </motion.p>
            {description && (
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 }}
                className="text-sm md:text-base text-zinc-400 font-light leading-relaxed max-w-lg"
              >
                {description}
              </motion.p>
            )}
          </div>

          <div className="flex flex-col gap-5 pt-1">
            {items.map((item, idx) => {
              const Icon = iconMap[item.title] || Target;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + idx * 0.08 }}
                  className="group space-y-1.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-blue-500/40 group-hover:scale-105 transition-all duration-300">
                      <Icon className="w-3.5 h-3.5 text-blue-400" />
                    </div>
                    <h3 className="text-sm md:text-base font-medium text-white tracking-tight">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-zinc-400 leading-relaxed text-xs md:text-sm pl-10 max-w-md font-light">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {showButton && buttonText && (
            <div className="pt-2">
              <Link
                href={buttonHref}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-black text-xs sm:text-sm font-semibold hover:bg-zinc-200 transition-colors"
              >
                <span>{buttonText}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Media Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 w-full"
        >
          <div className="relative group">
            <div className="absolute -inset-8 bg-gradient-to-tr from-blue-500/20 via-purple-500/15 to-cyan-500/15 rounded-[48px] blur-[70px] opacity-40 group-hover:opacity-60 transition-opacity duration-700" />

            <div className="relative aspect-[16/10] lg:aspect-[4/3] rounded-[32px] overflow-hidden border border-white/15 bg-[#07080c] backdrop-blur-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,0.75)]">
              {customMedia ? (
                customMedia
              ) : (
                imageSrc && (
                  <Image
                    src={imageSrc}
                    alt={title}
                    fill
                    className={`object-contain p-8 bg-black transition-transform duration-700 group-hover:scale-105 ${imageClassName}`}
                  />
                )
              )}
              <div className="absolute inset-0 rounded-[32px] border border-white/10 pointer-events-none" />
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
