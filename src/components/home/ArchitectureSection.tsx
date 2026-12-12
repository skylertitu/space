'use client';
import { InfoSection } from './InfoSection';
import { MessageSquare, Send, Instagram, Mail, Bot, CheckCircle2 } from 'lucide-react';

const CHANNELS = [
  { name: 'WhatsApp Cloud API', status: 'Oficial Meta', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/25', icon: MessageSquare },
  { name: 'Telegram Bots', status: 'Webhook en vivo', color: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/25', icon: Send },
  { name: 'Instagram Direct', status: 'Sincronizado', color: 'text-pink-400', bg: 'bg-pink-500/10 border-pink-500/25', icon: Instagram },
  { name: 'Messenger & Meta', status: 'Tiempo real', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/25', icon: Bot },
  { name: 'Gmail Workspace', status: 'Multi-cuenta', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/25', icon: Mail },
];

export function ArchitectureSection() {
  const items = [
    {
      title: 'API Oficial de WhatsApp Cloud',
      desc: 'Control automático de ventana de 24 horas, plantillas aprobadas por Meta y validación instantánea de tus números.',
    },
    {
      title: 'Traspaso Humano Instantáneo',
      desc: 'Cuando un cliente necesita atención personalizada, toma el control del chat con un clic y pausa el bot al instante.',
    },
    {
      title: 'Aislamiento Multi-Entorno y Seguridad',
      desc: 'Cada negocio o proyecto opera en su propio entorno aislado con credenciales seguras y verificación de webhooks.',
    },
  ];

  return (
    <InfoSection
      id="integraciones"
      title="Arquitectura pensada para velocidad y control"
      subtitle="Integraciones nativas diseñadas para operar con alta disponibilidad y sin perder un solo mensaje de tus clientes."
      items={items}
      customMedia={
        <div className="w-full h-full p-6 md:p-8 flex flex-col justify-between bg-gradient-to-br from-[#0b0e17] via-[#07090f] to-black">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-blue-400 font-semibold">
                Ecosistema Conectado
              </p>
              <h4 className="text-base md:text-lg font-medium text-white mt-0.5">
                Canales Omnicanal Activos
              </h4>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              En línea
            </span>
          </div>

          <div className="space-y-2.5 my-4">
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              return (
                <div
                  key={ch.name}
                  className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/8 hover:border-white/15 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${ch.bg}`}>
                      <Icon className={`w-4 h-4 ${ch.color}`} />
                    </div>
                    <span className="text-xs md:text-sm font-medium text-white truncate">
                      {ch.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-[11px] text-white/55">{ch.status}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-white/40 pt-3 border-t border-white/10">
            <span>Sincronización Firestore en tiempo real</span>
            <span className="text-blue-400 font-medium">elizmey Engine</span>
          </div>
        </div>
      }
      imageRight={true}
      gradient="from-cyan-500/20 via-blue-500/10 to-transparent"
    />
  );
}
