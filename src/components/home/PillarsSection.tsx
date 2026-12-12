'use client';
import { motion } from 'framer-motion';
import { MessageSquare, Bot, BarChart3 } from 'lucide-react';

export function PillarsSection() {
  const items = [
    {
      title: 'Omnicanalidad Real',
      desc: 'Responde mensajes de WhatsApp, Telegram, Messenger e Instagram desde una bandeja unificada sin cambiar de pestaña ni perder contexto.',
      icon: MessageSquare,
      iconColor: 'text-blue-400',
    },
    {
      title: 'Automatización Inteligente',
      desc: 'Activa chatbots visuales y campañas de difusión programadas que atienden prospectos, envían recordatorios y reactivan clientes 24/7.',
      icon: Bot,
      iconColor: 'text-purple-400',
    },
    {
      title: 'Analítica Accionable',
      desc: 'Mide en vivo el volumen de chats, el desempeño de cada difusión y el crecimiento de tu base de contactos CRM para decidir con datos.',
      icon: BarChart3,
      iconColor: 'text-emerald-400',
    },
  ];

  return (
    <section className="py-24 md:py-36 px-4 md:px-8 bg-transparent border-t border-white/5">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="w-full max-w-[1400px] mx-auto"
      >
        <div className="text-center mb-16 md:mb-24 max-w-3xl mx-auto">
          <h2 className="text-3xl lg:text-5xl font-light font-sans text-white mb-5 tracking-tight">
            Todo tu ecosistema de comunicación en un solo lugar
          </h2>
          <p className="text-zinc-400 text-base md:text-lg font-light leading-relaxed">
            Diseñado para equipos modernos que necesitan responder más rápido, automatizar procesos repetitivos y convertir conversaciones en ventas.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center border-t border-white/10 pt-12">
          {items.map((col, i) => {
            const Icon = col.icon;
            return (
              <div
                key={i}
                className="flex flex-col items-center p-6 rounded-3xl bg-white/[0.02] border border-white/5 hover:border-white/15 transition-colors"
              >
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6">
                  <Icon className={`w-6 h-6 ${col.iconColor}`} />
                </div>
                <h3 className="text-xl md:text-2xl font-light font-sans text-white mb-3">
                  {col.title}
                </h3>
                <p className="text-zinc-400 leading-relaxed text-sm max-w-xs mx-auto font-sans font-light">
                  {col.desc}
                </p>
              </div>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}
