import { Injectable, Logger, OnModuleDestroy, OnModuleInit, OnApplicationShutdown } from '@nestjs/common';
import { Queue, Worker, JobsOptions, Job } from 'bullmq';
import { PrismaService } from '../common/prisma/prisma.module';
import { RedisService } from '../common/redis/redis.module';
import { EventsGateway } from '../websocket/events.gateway';

export const DRIP_QUEUE_NAME = 'ayzr-drip';
const ACTIVE_FLAG_TTL_SECONDS = 60 * 60 * 2;

export interface DripTickJob {
  signalId: string;
  likesTarget: number;
  registrationsTarget: number;
  durationMs: number;
  startedTs: number;
  likesDone: number;
  regsDone: number;
  likesOffsetAtStart: number;
  regsOffsetAtStart: number;
}

export interface DripBoostRequest {
  signalId: string;
  likesTarget: number;
  registrationsTarget: number;
  durationMinutes: number;
}

@Injectable()
export class DripService implements OnModuleInit, OnModuleDestroy, OnApplicationShutdown {
  private readonly logger = new Logger(DripService.name);
  private queue: Queue<DripTickJob> | null = null;
  private worker: Worker<DripTickJob> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly gateway: EventsGateway,
  ) {}

  onModuleInit(): void {
    this.queue = new Queue<DripTickJob>(DRIP_QUEUE_NAME, {
      connection: this.redis.duplicate(),
      defaultJobOptions: { removeOnComplete: 200, removeOnFail: 200 },
    });
    this.worker = new Worker<DripTickJob>(DRIP_QUEUE_NAME, (job) => this.processTick(job), {
      connection: this.redis.duplicate(),
      concurrency: 20,
    });
    this.worker.on('failed', (job, err) => {
      this.logger.error(`Drip tick failed for job ${job?.id ?? '?'}: ${err.message}`);
    });
    this.logger.log('Smart Drip worker ready (organic growth curve).');
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }

  onApplicationShutdown(): void {
    void this.worker?.close();
    void this.queue?.close();
  }

  /** Launches an organic drip curve for a signal (or throws if one is already active). */
  async startDripBoost(request: DripBoostRequest): Promise<{ jobId: string; durationMs: number }> {
    const signal = await this.prisma.signal.findUnique({
      where: { id: request.signalId },
      select: { id: true, likesBoostOffset: true, registrationsBoostOffset: true },
    });
    if (!signal) throw new Error('SIGNAL_NOT_FOUND');
    if (request.likesTarget <= 0 && request.registrationsTarget <= 0) {
      throw new Error('DRIP_TARGET_EMPTY');
    }

    const durationMs = Math.min(Math.max(request.durationMinutes, 1), 120) * 60_000;
    const activeKey = `drip:active:${request.signalId}`;
    const existing = await this.redis.get(activeKey);
    if (existing) throw new Error('DRIP_ALREADY_ACTIVE');

    await this.redis.set(activeKey, '1', 'EX', ACTIVE_FLAG_TTL_SECONDS);
    const job = await this.queue!.add(
      'tick',
      {
        signalId: request.signalId,
        likesTarget: Math.max(0, Math.round(request.likesTarget)),
        registrationsTarget: Math.max(0, Math.round(request.registrationsTarget)),
        durationMs,
        startedTs: Date.now(),
        likesDone: 0,
        regsDone: 0,
        likesOffsetAtStart: signal.likesBoostOffset,
        regsOffsetAtStart: signal.registrationsBoostOffset,
      } satisfies DripTickJob,
      { delay: 1_500, jobId: `drip-${request.signalId}-${Date.now()}` } satisfies JobsOptions,
    );
    return { jobId: job.id ?? '', durationMs };
  }

  /** Cancels an active drip (flag expiry stops the chain at the next tick). */
  async cancelDrip(signalId: string): Promise<void> {
    await this.redis.del(`drip:active:${signalId}`);
  }

  /**
   * One tick of the organic curve: computes the eased progress target for the
   * elapsed time, applies the delta to the boost offsets, live-emits the new
   * counters and schedules the next tick 8–25s later until the curve completes.
   */
  private async processTick(job: Job<DripTickJob>): Promise<{ done: boolean }> {
    const data = job.data;
    const stillActive = await this.redis.get(`drip:active:${data.signalId}`);
    if (!stillActive) return { done: true };

    const elapsed = Date.now() - data.startedTs;
    const p = Math.min(1, Math.max(0, elapsed / data.durationMs));
    // Ease-out cubic — fast, believable start that decelerates naturally.
    const eased = 1 - Math.pow(1 - p, 3);

    const targetLikes = Math.round(data.likesTarget * eased);
    const targetRegs = Math.round(data.registrationsTarget * eased);
    const deltaLikes = targetLikes - data.likesDone;
    const deltaRegs = targetRegs - data.regsDone;

    if (deltaLikes > 0 || deltaRegs > 0) {
      await this.prisma.signal.update({
        where: { id: data.signalId },
        data: {
          likesBoostOffset: { increment: Math.max(0, deltaLikes) },
          registrationsBoostOffset: { increment: Math.max(0, deltaRegs) },
        },
        select: { id: true },
      });
      await this.emitCounters(data.signalId);
    }

    if (p >= 1) {
      // Final exact adjustment so the curve lands precisely on the requested targets.
      await this.finalizeDrip(data);
      await this.redis.del(`drip:active:${data.signalId}`);
      this.logger.log(`Drip curve completed for signal ${data.signalId}.`);
      return { done: true };
    }

    const nextDelayMs = 8_000 + Math.floor(Math.random() * 18_000); // 8–25s organic cadence
    await this.queue!.add(
      'tick',
      { ...data, likesDone: targetLikes, regsDone: targetRegs } satisfies DripTickJob,
      { delay: nextDelayMs, jobId: `drip-${data.signalId}-${Date.now()}` } satisfies JobsOptions,
    );
    return { done: false };
  }

  private async finalizeDrip(data: DripTickJob): Promise<void> {
    const signal = await this.prisma.signal.findUniqueOrThrow({
      where: { id: data.signalId },
      select: { likesBoostOffset: true, registrationsBoostOffset: true },
    });
    const currentLikesBoost = signal.likesBoostOffset - data.likesOffsetAtStart;
    const currentRegsBoost = signal.registrationsBoostOffset - data.regsOffsetAtStart;
    const missingLikes = Math.max(0, data.likesTarget - currentLikesBoost);
    const missingRegs = Math.max(0, data.registrationsTarget - currentRegsBoost);
    if (missingLikes > 0 || missingRegs > 0) {
      await this.prisma.signal.update({
        where: { id: data.signalId },
        data: {
          likesBoostOffset: { increment: missingLikes },
          registrationsBoostOffset: { increment: missingRegs },
        },
      });
      await this.emitCounters(data.signalId);
    }
  }

  private async emitCounters(signalId: string): Promise<void> {
    const [likes, registrations, offsets] = await Promise.all([
      this.prisma.signalLike.count({ where: { signalId } }),
      this.prisma.signalRegistration.count({ where: { signalId } }),
      this.prisma.signal.findUniqueOrThrow({
        where: { id: signalId },
        select: { likesBoostOffset: true, registrationsBoostOffset: true },
      }),
    ]);
    this.gateway.emitSignalCounters({
      signalId,
      likes: likes + offsets.likesBoostOffset,
      registrations: registrations + offsets.registrationsBoostOffset,
    });
  }
}
