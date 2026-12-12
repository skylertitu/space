'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Globe, Heart, Mail } from 'lucide-react';
import { toast } from 'sonner';

const FOOTER_SECTIONS = [
  {
    title: 'Módulos',
    links: [
      { name: 'Chat Omnicanal', href: '#modulos' },
      { name: 'Chatbots Inteligentes', href: '#modulos' },
      { name: 'Difusiones Masivas', href: '#modulos' },
      { name: 'Audiencias y CRM', href: '#modulos' },
      { name: 'Métricas en Tiempo Real', href: '#modulos' },
    ],
  },
  {
    title: 'Canales',
    links: [
      { name: 'WhatsApp Cloud API', href: '#integraciones' },
      { name: 'Telegram Bots', href: '#integraciones' },
      { name: 'Instagram Direct', href: '#integraciones' },
      { name: 'Facebook Messenger', href: '#integraciones' },
      { name: 'Gmail Workspace', href: '#integraciones' },
    ],
  },
  {
    title: 'Plataforma',
    links: [
      { name: 'Iniciar Sesión', href: '/login' },
      { name: 'Crear Cuenta', href: '/login?register=true' },
      { name: 'Cómo funciona', href: '#como-funciona' },
      { name: 'Testimonios', href: '#testimonios' },
    ],
  },
  {
    title: 'Legal y Soporte',
    links: [
      { name: 'Política de Privacidad', href: '/privacy' },
      { name: 'Términos de Servicio', href: '/terms' },
      { name: 'Eliminación de Datos', href: '/data-deletion' },
      { name: 'Contacto y Soporte', href: 'mailto:siomeyromero@gmail.com' },
    ],
  },
];

export default function Footer() {
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      toast.error('Ingresa un correo electrónico válido.');
      return;
    }
    toast.success('¡Suscripción registrada! Recibirás las novedades de elizmey.');
    setEmail('');
  };

  return (
    <footer className="bg-black text-white pt-20 pb-12 overflow-hidden border-t border-white/10 font-sans w-full relative z-10">
      <div className="w-full max-w-[1400px] mx-auto px-6 md:px-12">
        {/* Fila superior: Marca + Newsletter */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-10 mb-16 pb-14 border-b border-white/10">
          <div className="space-y-3 max-w-md">
            <div className="flex items-center gap-3">
              <img
                src="/assets/rai-logo.png"
                alt="elizmey"
                className="w-10 h-10 object-contain"
              />
              <span className="text-2xl font-bold tracking-tight text-white">elizmey</span>
            </div>
            <p className="text-white/50 text-xs sm:text-sm leading-relaxed font-light">
              Plataforma de mensajería automática, chatbots inteligentes y gestión omnicanal diseñada para escalar tu comunicación.
            </p>
          </div>

          <form onSubmit={handleSubscribe} className="flex flex-col gap-3 w-full max-w-[420px]">
            <div>
              <h3 className="text-white text-base font-medium tracking-tight">Novedades</h3>
              <p className="text-white/45 text-xs leading-relaxed font-light mt-0.5">
                Recibe actualizaciones sobre nuevos módulos e integraciones de elizmey.
              </p>
            </div>
            <div className="flex gap-2 w-full">
              <input
                suppressHydrationWarning
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Tu correo electrónico"
                className="bg-white/5 border border-white/10 rounded-full px-5 py-2.5 text-xs focus:outline-none focus:border-blue-500/50 flex-grow transition-colors placeholder:text-white/30 text-white"
              />
              <button
                type="submit"
                suppressHydrationWarning
                className="bg-white text-black rounded-full px-6 py-2.5 text-xs font-semibold hover:bg-zinc-200 active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                Suscribirme
              </button>
            </div>
          </form>
        </div>

        {/* Columnas principales */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 mb-16">
          {FOOTER_SECTIONS.map((section) => (
            <div key={section.title} className="flex flex-col gap-4">
              <h3 className="text-white text-sm font-medium tracking-wide">{section.title}</h3>
              <ul className="flex flex-col gap-2.5">
                {section.links.map((link) => (
                  <li key={link.name}>
                    {link.href.startsWith('mailto:') || link.href.startsWith('#') ? (
                      <a
                        href={link.href}
                        className="text-white/55 hover:text-white text-xs sm:text-sm transition-colors font-light"
                      >
                        {link.name}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-white/55 hover:text-white text-xs sm:text-sm transition-colors font-light"
                      >
                        {link.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Fila inferior */}
        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/45">
            <span className="flex items-center gap-1.5">
              © 2026 elizmey — Hecho con <Heart className="w-3 h-3 text-blue-500 fill-current" />
            </span>
            <a
              href="mailto:siomeyromero@gmail.com"
              className="hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              siomeyromero@gmail.com
            </a>
          </div>

          <div className="flex items-center gap-2 text-xs text-white/45">
            <Globe size={14} />
            <span>Español</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
