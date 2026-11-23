export const CONTACT_CONFIG = {
  telegramUrl:
    (import.meta.env.VITE_TELEGRAM_URL as string | undefined)?.trim() ||
    'https://t.me/Vanya_Korshylivskiy',
  telegramHandle: '@Vanya_Korshylivskiy',
  email: 'ops@aivan.ai',
} as const;
