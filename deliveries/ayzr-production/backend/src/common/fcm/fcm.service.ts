import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

export interface BilingualNotification {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  data?: Record<string, string>;
}

export interface RecipientTokens {
  token: string;
  lang: string;
}

@Injectable()
export class FcmService implements OnModuleInit {
  private readonly logger = new Logger(FcmService.name);
  private app: admin.app.App | null = null;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const json = this.config.get<string>('firebaseServiceAccountJson');
    if (!json) {
      this.logger.warn(
        'FIREBASE_SERVICE_ACCOUNT_JSON is empty — push notifications are disabled until it is set.',
      );
      return;
    }
    try {
      const serviceAccount = JSON.parse(json) as admin.ServiceAccount;
      this.app = admin.initializeApp(
        { credential: admin.credential.cert(serviceAccount) },
        'ayzr-fcm',
      );
      this.logger.log('Firebase Admin initialized — FCM ready.');
    } catch (err) {
      this.logger.error(`Failed to initialize Firebase Admin: ${(err as Error).message}`);
    }
  }

  get enabled(): boolean {
    return this.app !== null;
  }

  /** Sends bilingual push notifications respecting each recipient's language. */
  async sendToRecipients(
    recipients: RecipientTokens[],
    notification: BilingualNotification,
  ): Promise<void> {
    if (!this.app || recipients.length === 0) return;

    const arTokens = recipients.filter((r) => r.lang?.startsWith('ar')).map((r) => r.token);
    const enTokens = recipients.filter((r) => !r.lang?.startsWith('ar')).map((r) => r.token);

    const messaging = this.app.messaging();
    try {
      if (arTokens.length > 0) {
        await messaging.sendEachForMulticast({
          tokens: arTokens,
          notification: {
            title: notification.titleAr,
            body: notification.bodyAr,
          },
          data: notification.data,
          android: { priority: 'high' },
        });
      }
      if (enTokens.length > 0) {
        await messaging.sendEachForMulticast({
          tokens: enTokens,
          notification: {
            title: notification.titleEn,
            body: notification.bodyEn,
          },
          data: notification.data,
          android: { priority: 'high' },
        });
      }
    } catch (err) {
      this.logger.error(`FCM send failed: ${(err as Error).message}`);
    }
  }

  async sendToUser(
    token: string | null,
    lang: string,
    notification: BilingualNotification,
  ): Promise<void> {
    if (!token) return;
    await this.sendToRecipients([{ token, lang }], notification);
  }
}
