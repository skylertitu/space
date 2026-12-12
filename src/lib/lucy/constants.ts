export const LUCY_DEFAULT_MODEL = 'lucy-core';

export const LUCY_MODELS = [
  { id: 'lucy-core', label: 'Lucy Core', desc: 'Equilibrada y precisa' },
  { id: 'lucy-flash', label: 'Lucy Flash', desc: 'Respuestas ultrarrápidas' },
  { id: 'lucy-pro', label: 'Lucy Pro', desc: 'Razonamiento y flujos complejos' },
  { id: 'lucy-auto', label: 'Lucy Auto', desc: 'Automatización 24/7' },
] as const;

export type LucyModelId = (typeof LUCY_MODELS)[number]['id'];
