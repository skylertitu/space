/** Cloud Functions region — Salt Lake City (closest to elizmey HQ). */
export const FUNCTIONS_REGION = 'us-west3' as const;

/** Primary Next.js API (Vercel). Webhooks and bot engine run here. */
export const ELIZMEY_API_BASE =
    process.env.ELIZMEY_API_BASE || 'https://elizmey.com';
