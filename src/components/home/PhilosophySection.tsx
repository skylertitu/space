'use client';
import { motion } from 'framer-motion';
import { InfoSection } from './InfoSection';

export function PhilosophySection() {
  const items = [
    {
      title: 'Conecta tus canales oficiales',
      desc: 'Vincula WhatsApp Cloud API, Telegram, Instagram y Facebook Messenger en minutos sin configuraciones complejas.',
    },
    {
      title: 'Diseña flujos visuales sin código',
      desc: 'Crea bots de bienvenida, calificación de prospectos y respuestas automáticas adaptadas a tu negocio.',
    },
    {
      title: 'Escala con métricas en tiempo real',
      desc: 'Visualiza tasas de respuesta, conversaciones activas y rendimiento de campañas desde tu panel de métricas.',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    >
      <InfoSection
        id="como-funciona"
        title="Del primer mensaje al cierre automático"
        subtitle="Deja de responder manualmente las mismas preguntas y enfoca a tu equipo en las conversaciones que generan ingresos."
        items={items}
        imageSrc="/assets/elizmey-circle.png"
        imageClassName="object-contain p-10 md:p-14"
        imageRight={false}
        gradient="from-purple-500/20 via-blue-500/10 to-transparent"
      />
    </motion.div>
  );
}
