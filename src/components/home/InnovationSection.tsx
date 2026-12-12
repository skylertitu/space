'use client';
import { InfoSection } from './InfoSection';

export function InnovationSection() {
  const items = [
    {
      title: 'Bandeja Omnicanal Unificada',
      desc: 'Centraliza conversaciones de WhatsApp, Instagram, Messenger y Telegram en una sola vista con asignación de agentes.',
    },
    {
      title: 'Chatbots Inteligentes 24/7',
      desc: 'Diseña árboles de decisión, respuestas automáticas con IA y prueba tus flujos en tiempo real con el simulador integrado.',
    },
    {
      title: 'Difusiones Masivas Programadas',
      desc: 'Envía campañas segmentadas con plantillas oficiales de Meta y realiza seguimiento de entregas y respuestas.',
    },
    {
      title: 'Audiencias y CRM Integrado',
      desc: 'Organiza cada contacto con etiquetas, historial de interacciones y filtros avanzados para acelerar tus cierres.',
    },
  ];

  return (
    <InfoSection
      id="modulos"
      title="¿Qué es exactamente elizmey?"
      subtitle="elizmey es el centro de mando inteligente diseñado para automatizar toda tu mensajería comercial, atención al cliente y campañas masivas."
      description="Conecta tus canales y activa todos los módulos desde un único entorno:"
      items={items}
      imageSrc="/assets/rai-logo-circular.png"
      imageClassName="object-contain p-10 md:p-14"
      showButton={true}
      buttonText="Probar la plataforma"
      buttonHref="/login?register=true"
      imageRight={true}
      gradient="from-blue-600/30 via-indigo-500/15 to-transparent"
    />
  );
}
