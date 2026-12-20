# @hanoi-monopoly/server

Colyseus 0.16 game server. Room rules live in `src/controller.ts` (no Colyseus dependency, tested with a fake clock); `src/GameRoom.ts` only adapts joins / leaves / messages.

```bash
npx -y pnpm@9.15.0 server            # ws://localhost:2567  (PORT, BOT_DELAY_MS, LOG_DIR env vars)
```

## Joining

```ts
import { Client } from 'colyseus.js';
import { gameVersion } from '@hanoi-monopoly/engine';
const client = new Client('ws://localhost:2567');
const version = gameVersion();                                  // sent with every create and join
const room = await client.create('hanoi', { version, name });   // host; room.roomId is the 6-char code
const room2 = await client.joinById(code, { version, name, secret });   // player (lobby) or spectator (game started / full)
const again2 = await client.joinById(code, { version, secret, resume: true }); // after a reload: take the same seat back
const again3 = await client.joinById(code, { version, secret, reclaim: true }); // new tab, same browser: only an unused seat (disconnected / bot-played)
const watch = await client.joinById(code, { version, spectator: true });
const solo = await client.create('hanoi', { version, name, bots: 3 });   // "Chơi với máy": computer players sit down with the host
const again = await client.reconnect(room.reconnectionToken);  // after a dropped connection
```

A page whose `version` is not the server's is refused with `CO_BAN_MOI_TAI_LAI_TRANG`: it lacks a character, a card or a kind of message, and would break in the middle of a game. `gameVersion()` follows the ids in `data/` by itself; raise `PROTOCOL` in `packages/engine/src/version.ts` for a new pending decision, event or action.

## Client → server messages

| Type | Payload | When |
| --- | --- | --- |
| `setName` | `{ name }` | any time |
| `learner` | `{ on }` — tutorial on/off for this player: shows 🎓 in `room.seats[].learner`, and their decision clocks get `timers.learnerExtraSec` more (not the 90 s turn clock) | any time |
| `thinking` | `{ mode: 'assets' \| 'trade' \| null }` — open panel: Tài sản adds time once, Giao dịch pauses your clock | playing |
| `ready` | `{ ready: boolean }` | lobby |
| `setConfig` | `{ board?, characters?, dual?, scholarshipFund?, buildingLimit?, landRush?, maxPlayers?, allowSpectators?, teams?, draft? }` — `dual`: Song nhân vật, two characters each (only when at most `room.dualMaxPlayers` seats start); `landRush`: Sốt đất, rents rise from a certain round on; `board`: `auto` (40 tiles for 2–4, 48 for 5–6, 56 for 7–8 players) \| `standard` \| `extended` \| `large`; `maxPlayers` 2–8; `teams`: 0 (off) or one of `room.teamCounts` (2/3/4) — changing it deals every seat evenly; `draft`: `pick` \| `random` (Bốc thăm: characters drawn for everyone) | lobby, host |
| `setTeam` | `{ team }` — 0-based; resets your ready flag | lobby, teams on |
| `shuffleTeams` | `{}` — deal seats into teams evenly at random | lobby, host, teams on |
| `addBot` | `{}` — a computer player takes a seat (always ready; a person joining a full table takes one's place) | lobby, host |
| `kick` | `{ seat }` — remove another player; they get `kicked`, are disconnected, and cannot rejoin this room from that browser (`KICKED`). A computer player, or someone who is offline, is only unseated | lobby, host |
| `start` | `{}` | lobby, host (≥ 2 seats, everyone here ready; with teams every team has a player and sizes differ by ≤ 1). Offline and never ready: left out. Offline but ready: a bot plays until they return |
| `rematch` | `{}` | game over, host — back to the lobby with the connected players |
| `pick` | `{ character: 'C01'… }` or `{ random: true }` — Song nhân vật: everybody comes up twice, the second pick fills `second` | picking, your turn to pick |
| `action` | `{ action }` — an engine `Action`; `player` is filled in by the server (incl. `revealCard`, `payRent`, `gamble`, `placeBet`, `buy` with `gamble`, `useSkill` with `skill` (the skill's type: needed with two characters, otherwise the first one's is meant), `propertyId`, with `position` for Du lịch, with `from` + `propertyId` for Dời nhà; `borrow` for Vay nóng while short of cash) | playing |
| `pass` | `{}` — "Không trả giá": this person will not bid on this tile, so the table need not wait for them | auction |
| `chat` | `{ text }` | any time (≤ 200 chars, 1 / 0.5 s) |
| `emote` | `{ emote }` | any time |

`timeout`, `closeAuction` and `endGame` are server-only.

### Who waits for whom

- Lobby: a dropped connection keeps its seat (and the room) for `timers.lobbyHoldSec`. After `hostAwaySec` without the host somebody who is here runs the lobby; the host takes it back on return.
- Game: after a clock ran out on a player and until they touch something, the end of the turn waits only `idleEndTurnSec`. `afkTurnsBeforeBot` turns in a row without any sign of life → a bot plays for them until they are back.
- One person against computer players: no clock on their decisions (`clock: null`), auctions excepted. When every person who may return is offline and nobody watches, the game stands still; after 10 minutes it ends.
- Giao dịch pauses the player's own clock for `tradePauseMaxSec` at most.
- At a table with computer players the game ends as soon as every person is out.
- Computer players act only after the boards have played the last update (`src/pace.ts`, timings in `config.json` → `animation`), and at least `BOT_DELAY_MS` later; `0` plays flat out (tests). They answer trade offers before anybody plays on.
- Auction: once nobody but the leader can or wants to bid, it closes after `economy.auction.settledSec`.

## Server → client messages

| Type | Payload |
| --- | --- |
| `joined` | `{ role: 'player' \| 'spectator', code, version }`; a page whose own version differs leaves again and says the server is not updated yet (`MAY_CHU_CHUA_CAP_NHAT`) |
| `room` | `{ code, phase, settings, you, seats[], spectators, picking: { order, index, current, available, clock } \| null, now }` — each seat has `bot` (a computer player's number, null for people), `character`, `second` (Song nhân vật), `team` (null when teams are off) and `learner`; `picking.index` is the place in `order` being picked; `now` is the server's clock |
| `turnOrder` | `{ order, rolls, teams }` — with teams the rolled order is re-dealt so teams alternate |
| `picked` | `{ seat, character, random }` |
| `clock` | `{ clock }` — the clock changed without a game update (paused / extended) |
| `game` | `{ state: PublicState, events: GameEvent[], clock: { kind, deadline, now } \| null }` — `deadline` and `now` are both the server's clock, so the time left is right on a device whose clock is off; clock kinds: roll, buy, decision, reveal, rent, auction, turn, liquidation, pick; a face-down card has `pending.cardId = ''` |
| `kicked` | `{}` — the host removed you from the lobby; the connection closes next |
| `replaced` | `{}` — the same browser took this seat on another connection (a second tab); this one closes next and must not come back by itself |
| `botTakeover` | `{ seat, reason: 'disconnect' \| 'afk' \| 'left' }` |
| `gameOver` | `{ winner, winnerTeam, ranking, seed, stats: { rentPaid, rentEarned, rentByTile }, log }` — `winnerTeam` is null outside team games |
| `chat` / `emote` | `{ from, spectator, text \| emote, at }` |
| `error` | `{ code, message }` — codes in `ErrorCode` (`controller.ts`) |
