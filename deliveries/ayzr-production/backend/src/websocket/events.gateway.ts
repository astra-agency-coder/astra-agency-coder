import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Namespace, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { RedisService } from '../common/redis/redis.module';
import { TokenService } from '../common/auth/token.service';

export const SOCKET_ROOM_FEED = 'feed';
export const SOCKET_ROOM_BROADCASTS = 'broadcasts';
export const socketRoomForSignal = (signalId: string): string => `signal:${signalId}`;

export interface SignalCountersPayload {
  signalId: string;
  likes: number;
  registrations: number;
}

export interface SignalTimelinePayload {
  signalId: string;
  status: string;
  pipsResult?: number;
  update: {
    id: string;
    eventType: string;
    messageAr: string;
    messageEn: string;
    createdAt: string;
  };
}

@WebSocketGateway({ namespace: '/realtime', cors: { origin: '*', credentials: false } })
export class EventsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Namespace;

  private readonly logger = new Logger(EventsGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly tokenService: TokenService,
  ) {}

  afterInit(): void {
    try {
      const pub = this.redis.duplicate();
      const sub = this.redis.duplicate();
      // Applied on the root server so every namespace gets the Redis adapter.
      this.server.server.adapter(createAdapter(pub, sub));
      this.logger.log('Socket.IO Redis adapter attached (multi-instance safe).');
    } catch (err) {
      this.logger.warn(`Redis adapter not attached: ${(err as Error).message}`);
    }
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        (client.handshake.headers?.authorization as string | undefined)?.replace('Bearer ', '');
      if (!token) throw new Error('missing token');
      const payload = this.jwt.verify<{
        sub: string;
        role: string;
        tier: string;
        type: string;
      }>(token);
      if (payload.type !== 'access') throw new Error('not an access token');
      const user = await this.tokenService.loadUser(payload.sub);
      if (!user || user.isBanned) throw new Error('user unavailable');
      client.data.userId = payload.sub;
      client.data.tier = payload.tier;
      client.join(SOCKET_ROOM_FEED);
      client.join(SOCKET_ROOM_BROADCASTS);
      client.emit('realtime:ready', { userId: payload.sub });
    } catch {
      client.emit('realtime:error', { message: 'AUTH_FAILED' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    void client.data?.userId;
  }

  @SubscribeMessage('signal:join')
  onSignalJoin(@ConnectedSocket() client: Socket, @MessageBody() body: { signalId: string }): void {
    if (!body?.signalId) return;
    void client.join(socketRoomForSignal(String(body.signalId)));
  }

  @SubscribeMessage('signal:leave')
  onSignalLeave(@ConnectedSocket() client: Socket, @MessageBody() body: { signalId: string }): void {
    if (!body?.signalId) return;
    void client.leave(socketRoomForSignal(String(body.signalId)));
  }

  emitSignalCounters(payload: SignalCountersPayload): void {
    this.server.to(socketRoomForSignal(payload.signalId)).emit('signal:counters', payload);
    this.server.to(SOCKET_ROOM_FEED).emit('signal:counters', payload);
  }

  emitSignalTimeline(payload: SignalTimelinePayload): void {
    this.server.to(socketRoomForSignal(payload.signalId)).emit('signal:timeline', payload);
    this.server.to(SOCKET_ROOM_FEED).emit('signal:timeline', payload);
  }

  emitSignalStatus(payload: { signalId: string; status: string; pipsResult: number }): void {
    this.server.to(socketRoomForSignal(payload.signalId)).emit('signal:status', payload);
    this.server.to(SOCKET_ROOM_FEED).emit('signal:status', payload);
  }

  emitNewBroadcast(payload: unknown): void {
    this.server.to(SOCKET_ROOM_BROADCASTS).emit('broadcast:new', payload);
  }

  emitNewReport(payload: unknown): void {
    this.server.to(SOCKET_ROOM_FEED).emit('report:new', payload);
  }
}
