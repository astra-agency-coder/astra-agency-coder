/**
 * AYZR seed — creates the production staff accounts, default notification
 * preferences, demo banners, today's sample signals/broadcast/report and the
 * recurring high-impact economic events (CPI / NFP / FOMC), only when the
 * database is empty. Safe to run on every deploy.
 *
 * Credentials come from env: SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD etc.
 */
import { PrismaClient, UserRole, SubscriptionTier, SignalDirection } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function nextWeekday(from: Date, dayOfWeek: number, hourUTC: number): Date {
  const d = new Date(from);
  d.setUTCHours(hourUTC, 30, 0, 0);
  while (d.getUTCDay() !== dayOfWeek || d.getTime() <= from.getTime()) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
}

async function upsertStaff(
  email: string,
  password: string,
  fullName: string,
  role: UserRole,
  tier: SubscriptionTier,
) {
  const hash = await bcrypt.hash(password, 12);
  const staff = await prisma.user.upsert({
    where: { email },
    update: { role, tier, passwordHash: hash },
    create: {
      email,
      fullName,
      passwordHash: hash,
      role,
      tier,
      preferredLang: 'ar',
      themeMode: 'dark',
    },
  });
  await prisma.notificationPreference.upsert({
    where: { userId: staff.id },
    update: {},
    create: { userId: staff.id },
  });
  return staff;
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@ayzr.app';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'AYZR-Admin-2024!';
  const analystEmail = process.env.SEED_ANALYST_EMAIL ?? 'analyst@ayzr.app';
  const analystPassword = process.env.SEED_ANALYST_PASSWORD ?? 'AYZR-Analyst-2024!';
  const supportEmail = process.env.SEED_SUPPORT_EMAIL ?? 'support@ayzr.app';
  const supportPassword = process.env.SEED_SUPPORT_PASSWORD ?? 'AYZR-Support-2024!';

  const admin = await upsertStaff(adminEmail, adminPassword, 'مدير النظام', 'SUPER_ADMIN', 'VIP_GOLD');
  const analyst = await upsertStaff(analystEmail, analystPassword, 'المحلل المعتمد', 'ANALYST', 'VIP_GOLD');
  await upsertStaff(supportEmail, supportPassword, 'الدعم الفني', 'SUPPORT_AGENT', 'VIP_GOLD');

  const bannersCount = await prisma.promoBanner.count();
  if (bannersCount === 0) {
    await prisma.promoBanner.createMany({
      data: [
        {
          titleAr: 'عرض خاص! اشترِ 3 أشهر واحصل على شهر مجاناً',
          titleEn: 'Special Offer! Buy 3 months and get 1 month free',
          subtitleAr: 'الدفع بالعملات الرقمية فقط — USDT TRC20 / ERC20',
          subtitleEn: 'Crypto only — USDT TRC20 / ERC20',
          ctaTextAr: 'انضم الآن',
          ctaTextEn: 'Join Now',
          actionUrl: 'ayzr://subscribe/vip',
          sortOrder: 1,
          isActive: true,
        },
        {
          titleAr: 'توصيات الذهب الفورية على مدار الساعة',
          titleEn: 'Live 24/7 Gold Signals',
          subtitleAr: 'محلل معتمد يراقب الذهب 24 ساعة',
          subtitleEn: 'A certified analyst watching Gold around the clock',
          ctaTextAr: 'ترقية إلى VIP',
          ctaTextEn: 'Upgrade to VIP',
          actionUrl: 'ayzr://subscribe/vip',
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  const signalsCount = await prisma.signal.count();
  if (signalsCount === 0) {
    const entry = 2614.5;
    const tp1 = 2625.0;
    const tp2 = 2635.0;
    const tp3 = 2645.0;
    const sl = 2602.0;
    const buy = await prisma.signal.create({
      data: {
        analystId: analyst.id,
        symbol: 'XAUUSD',
        direction: SignalDirection.BUY,
        entryPrice: entry,
        tp1Price: tp1,
        tp2Price: tp2,
        tp3Price: tp3,
        slPrice: sl,
        breakEvenPrice: 2620.0,
        status: 'BREAK_EVEN_SECURED',
        pipsResult: 105,
        minTier: 'VIP_GOLD',
        analystNoteAr: 'الدعم القوي عند 2614 يوفر فرصة شراء ممتازة مع وقف خسارة آمن.',
        analystNoteEn: 'Strong support at 2614 offers an excellent long with a safe stop.',
      },
    });
    await prisma.signalUpdate.createMany({
      data: [
        {
          signalId: buy.id,
          analystId: analyst.id,
          eventType: 'TP1_HIT',
          messageAr: '🎯 تحقق الهدف الأول! (+105 نقاط)',
          messageEn: '🎯 Target 1 reached! (+105 pips)',
        },
        {
          signalId: buy.id,
          analystId: analyst.id,
          eventType: 'BREAK_EVEN_SECURED',
          messageAr: '🔒 تم تأمين الصفقة عند نقطة الدخول (Break-Even Secured)',
          messageEn: '🔒 Trade secured at entry (Break-Even Secured)',
        },
      ],
    });
    await prisma.signal.create({
      data: {
        analystId: analyst.id,
        symbol: 'XAUUSD',
        direction: SignalDirection.SELL,
        entryPrice: 2638.0,
        tp1Price: 2628.0,
        tp2Price: 2618.0,
        tp3Price: 2608.0,
        slPrice: 2648.0,
        breakEvenPrice: 2630.0,
        status: 'ACTIVE',
        minTier: 'VIP_GOLD',
        analystNoteAr: 'مقاومة قوية عند 2638 مع شموع رفض واضحة — بيع مع تأمين تدريجي.',
        analystNoteEn: 'Strong resistance at 2638 with clear rejection candles — sell with staged securement.',
      },
    });
  }

  const broadcastsCount = await prisma.analystBroadcast.count();
  if (broadcastsCount === 0) {
    await prisma.analystBroadcast.create({
      data: {
        analystId: analyst.id,
        titleAr: 'تنبيه لهب الذهب',
        titleEn: 'Golden Flame Alert',
        bodyAr: 'عاجل: الذهب يقترب من الهدف الثاني. تم تأمين الأرباح بالكامل وقفل الاستوب عند نقطة الدخول — 2,615.00. يرجى الاحتفاظ بالمستويات المحددة في التوصية.',
        bodyEn: 'Breaking: Gold is approaching the second target. Profits fully secured and the stop locked at entry — 2,615.00. Please keep the levels shared in the signal.',
      },
    });
  }

  const reportsCount = await prisma.dailyReport.count();
  if (reportsCount === 0) {
    await prisma.dailyReport.create({
      data: {
        reportDate: new Date(),
        summaryAr: 'الخلاصة اليوم: الذهب يصعد بثبات تجاريًا عند 2,615 والنطاق مستقر — التوقعات إيجابية طالما الدعم محفوظ.',
        summaryEn: "Today's summary: Gold climbs steadily around 2,615 and the range holds — outlook stays positive as long as support is preserved.",
        supportLevels: '2615.00 | 2605.00 | 2596.00',
        resistanceLevels: '2639.00 | 2650.00 | 2662.00',
        outlookAr: 'نبذة المحلل: مستويات الدعم والمقاومة الأساسية تحكم السوق اليوم، والأخبار الأمريكية ستحدد الاتجاه القادم.',
        outlookEn: "Analyst brief: key support and resistance levels govern today's session and US data will set the next direction.",
      },
    });
  }

  const eventsCount = await prisma.economicEvent.count();
  if (eventsCount === 0) {
    const now = new Date();
    await prisma.economicEvent.createMany({
      data: [
        { titleAr: 'بيانات التضخم الأمريكي (CPI)', titleEn: 'US CPI Inflation Release', currency: 'USD', impact: 'HIGH', eventTime: nextWeekday(now, 3, 13) },
        { titleAr: 'تقرير الوظائف الأمريكية (NFP)', titleEn: 'US Non-Farm Payrolls (NFP)', currency: 'USD', impact: 'HIGH', eventTime: nextWeekday(now, 5, 13) },
        { titleAr: 'قرار الفائدة الفيدرالي (FOMC)', titleEn: 'FOMC Interest Rate Decision', currency: 'USD', impact: 'HIGH', eventTime: nextWeekday(now, 4, 19) },
      ],
    });
  }

  console.log('✔ Seed complete. Staff accounts:', { adminEmail, analystEmail, supportEmail });
  console.log('✔ Admin id:', admin.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
