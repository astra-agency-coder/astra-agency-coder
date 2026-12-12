export interface AppConfig {
  port: number;
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  jwtRefreshExpiresIn: string;
  googleClientId: string;
  firebaseServiceAccountJson: string;
  adminWebOrigin: string;
  watermarkSalt: string;
  supportMaxOpenTickets: number;
}

export const configuration = (): AppConfig => ({
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  jwtSecret: process.env.JWT_SECRET ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '',
  adminWebOrigin: process.env.ADMIN_WEB_ORIGIN ?? 'http://localhost:3000',
  watermarkSalt: process.env.WATERMARK_SALT ?? 'ayzr-default-salt-change-me',
  supportMaxOpenTickets: Number(process.env.SUPPORT_MAX_OPEN_TICKETS_PER_USER ?? 3),
});
