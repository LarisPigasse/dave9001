const it = {
  "start.begin": "Inizia ora",
};

export type MessageKey = keyof typeof it;

const en: Record<MessageKey, string> = {
  "start.begin": "Start now",
};

export const messages = { it, en };
export type Locale = keyof typeof messages;
