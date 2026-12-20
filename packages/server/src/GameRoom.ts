import { Room, ServerError, type Client } from '@colyseus/core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultData, gameVersion } from '@hanoi-monopoly/engine';
import { allocateCode, releaseCode } from './codes';
import { GameController, RoomError, type GameLog, type JoinOptions, type Timer } from './controller';

export interface GameRoomOptions {
  name?: string;
  /** Test hook: bot delay in ms. */
  botDelayMs?: number;
}

const SPECTATOR_SLOTS = 50;

/**
 * The page is from before an update (or the server has not been updated yet). Vietnamese on
 * purpose: pages older than this check have no text for it and show the code as it is.
 */
export const OLD_PAGE = 'CO_BAN_MOI_TAI_LAI_TRANG';

/** Thin Colyseus adapter: the rules of the room live in GameController. */
export class GameRoom extends Room {
  maxClients = defaultData.config.room.maxPlayers + SPECTATOR_SLOTS;
  private ctl!: GameController;
  private timers = new Set<NodeJS.Timeout>();
  /** Pending reconnection holds, by session. */
  private holds = new Map<string, { reject: Function }>();

  onCreate(options: GameRoomOptions = {}): void {
    this.roomId = allocateCode(defaultData.config.room.roomCodeLength);
    void this.setPrivate(true); // join by code / invite link only
    const timers = this.timers;
    this.ctl = new GameController({
      code: this.roomId,
      botDelayMs: options.botDelayMs ?? Number(process.env.BOT_DELAY_MS ?? 800),
      clock: {
        now: () => Date.now(),
        setTimeout: (fn, ms): Timer => {
          const h = setTimeout(() => {
            timers.delete(h);
            try {
              fn();
            } catch (e) {
              console.error(`[${this.roomId}] timer error`, e);
            }
          }, ms);
          timers.add(h);
          return { clear: () => (clearTimeout(h), timers.delete(h)) };
        },
      },
      outbox: {
        send: (sessionId, type, message) => this.clients.getById(sessionId)?.send(type, message),
        broadcast: (type, message) => this.broadcast(type, message),
      },
      onFinished: (log) => this.saveLog(log),
      onReplaced: (old) => {
        // The player reloaded and took the seat back: forget the old connection. If it is
        // still alive (the same seat in a second tab), tell it, so the two do not fight.
        this.holds.get(old)?.reject(new Error('replaced'));
        this.holds.delete(old);
        const client = this.clients.getById(old);
        client?.send('replaced', {});
        client?.leave(4000);
      },
      onKicked: (sessionId) => {
        this.holds.get(sessionId)?.reject(new Error('kicked'));
        this.holds.delete(sessionId);
        this.clients.getById(sessionId)?.leave(4000);
      },
      // Nobody comes back on this connection: an unanswered hold would keep the room open for ever.
      onReleased: (sessionId) => {
        this.holds.get(sessionId)?.reject(new Error('released'));
        this.holds.delete(sessionId);
      },
    });
    this.onMessage('*', (client, type, message) => {
      try {
        this.ctl.message(client.sessionId, String(type), message);
      } catch (e) {
        console.error(`[${this.roomId}] message error`, e);
        client.send('error', { code: 'INTERNAL' });
      }
    });
  }

  onJoin(client: Client, options: JoinOptions & { version?: unknown } = {}): void {
    if (options.version !== gameVersion()) throw new ServerError(4000, OLD_PAGE);
    try {
      const role = this.ctl.join(client.sessionId, options);
      client.send('joined', { role, code: this.roomId, version: gameVersion() });
    } catch (e) {
      if (e instanceof RoomError) throw new ServerError(4000, e.code);
      throw e;
    }
  }

  async onLeave(client: Client, consented?: boolean): Promise<void> {
    if (!this.ctl.leave(client.sessionId, !!consented)) return;
    const deferred = this.allowReconnection(client, 'manual');
    this.holds.set(client.sessionId, deferred);
    try {
      await deferred;
      this.ctl.rejoin(client.sessionId);
    } catch {
      this.ctl.dropSeat(client.sessionId);
    } finally {
      this.holds.delete(client.sessionId);
    }
  }

  onDispose(): void {
    this.ctl.dispose();
    for (const h of this.timers) clearTimeout(h);
    releaseCode(this.roomId);
  }

  private saveLog(log: GameLog): void {
    const dir = process.env.LOG_DIR;
    if (!dir) return;
    try {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${log.code}-${log.startedAt}.json`), JSON.stringify(log));
    } catch (e) {
      console.error(`[${this.roomId}] could not write log`, e);
    }
  }
}
