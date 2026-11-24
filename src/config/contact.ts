export const CONTACT_CONFIG = {
  brandName: 'NoSleep Ops',
  instagramHandle: '@nosleep.ops',
  instagramUrl: 'https://instagram.com/nosleep.ops',
  telegramUrl:
    (import.meta.env.VITE_TELEGRAM_URL as string | undefined)?.trim() ||
    'https://t.me/Vanya_Korshylivskiy',
  email: 'ops@nosleepops.com',
} as const;
