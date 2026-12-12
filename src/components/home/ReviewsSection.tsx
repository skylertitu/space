'use client';
import { Star } from 'lucide-react';

const REVIEWS = [
  {
    name: 'Sofía Mendoza',
    role: 'Directora Comercial',
    initial: 'S',
    color: 'bg-emerald-600',
    text: 'Conectar WhatsApp Cloud API y automatizar las respuestas iniciales redujo nuestro tiempo de espera de horas a segundos.',
    time: 'Hace 2 días',
  },
  {
    name: 'Diego Herrera',
    role: 'Fundador de Agencia',
    initial: 'D',
    color: 'bg-blue-600',
    text: 'Manejar todos los entornos de clientes desde una sola plataforma con chatbots y difusiones nos ahorra más de 15 horas a la semana.',
    time: 'Hace 5 días',
  },
  {
    name: 'Elena Morales',
    role: 'Líder de Operaciones',
    initial: 'E',
    color: 'bg-purple-600',
    text: 'La bandeja omnicanal es rapidísima y el traspaso de bot a agente humano funciona sin fricción. Nuestro equipo la adoptó el primer día.',
    time: 'Hace 1 semana',
  },
  {
    name: 'Carlos Villalobos',
    role: 'E-commerce Manager',
    initial: 'C',
    color: 'bg-rose-600',
    text: 'Las campañas de difusión segmentadas por etiquetas en Audiencias multiplicaron nuestras recompra de clientes inactivos.',
    time: 'Hace 2 semanas',
  },
  {
    name: 'Ana Lucía Silva',
    role: 'Gerente de Soporte',
    initial: 'A',
    color: 'bg-amber-600',
    text: 'El simulador de chatbots nos permite validar cada flujo antes de activarlo con clientes reales. Cero errores en producción.',
    time: 'Hace 3 semanas',
  },
  {
    name: 'Martín Quiroga',
    role: 'Growth Lead',
    initial: 'M',
    color: 'bg-indigo-600',
    text: 'Centralizar WhatsApp, Instagram y Telegram en elizmey nos dio visibilidad total de métricas y conversiones en tiempo real.',
    time: 'Hace 1 mes',
  },
];

export function ReviewsSection() {
  return (
    <section
      id="testimonios"
      className="py-24 md:py-36 bg-black border-t border-white/5 relative overflow-hidden"
    >
      <div className="w-full max-w-[1400px] mx-auto px-6 md:px-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-14 md:mb-16 gap-6">
          <div>
            <span className="text-blue-400 text-xs uppercase tracking-[0.2em] font-medium block mb-2">
              Testimonios
            </span>
            <h2 className="text-2xl lg:text-4xl font-light font-sans text-white mb-3 tracking-tight">
              Lo que opinan los equipos que usan elizmey
            </h2>
            <p className="text-zinc-400 text-sm md:text-base font-light leading-relaxed max-w-xl">
              Empresas y creadores que ya automatizan su atención, chatbots y campañas masivas cada día.
            </p>
          </div>
        </div>
      </div>

      <div className="w-full relative group">
        <style suppressHydrationWarning>{`
          @keyframes marqueeSocial {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .animate-marquee-social {
            display: flex;
            width: max-content;
            animation: marqueeSocial 55s linear infinite;
          }
          .group:hover .animate-marquee-social {
            animation-play-state: paused;
          }
        `}</style>

        <div className="animate-marquee-social flex gap-5 px-6 md:px-12">
          {[...REVIEWS, ...REVIEWS].map((review, idx) => (
            <div
              key={idx}
              className="w-[300px] sm:w-[370px] md:w-[410px] shrink-0 bg-white/[0.04] border border-white/10 hover:border-blue-500/30 transition-colors rounded-[24px] p-6 flex flex-col justify-between backdrop-blur-xl select-none"
            >
              <div>
                <div className="flex items-center gap-3.5 mb-4">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm ${review.color} shadow-inner shrink-0`}
                  >
                    {review.initial}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-white font-medium text-sm truncate">{review.name}</h3>
                    <p className="text-white/45 text-[11px] truncate">{review.role}</p>
                  </div>
                </div>

                <p className="text-zinc-300 leading-relaxed text-xs md:text-sm font-light">
                  &ldquo;{review.text}&rdquo;
                </p>
              </div>

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-white/5">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={13} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-zinc-500 text-[11px]">{review.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
