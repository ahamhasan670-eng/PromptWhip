import { Server } from "socket.io";
import { Room } from "./room";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I ambiguity

function randomCode(len = 4): string {
  let out = "";
  for (let i = 0; i < len; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private io: Server;

  constructor(io: Server) {
    this.io = io;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  create(): Room {
    let code = randomCode();
    while (this.rooms.has(code)) code = randomCode();
    const room = new Room(
      code,
      (event, payload, exceptPlayerId) => {
        this.io.to(roomChannel(code)).emit(event, payload);
        void exceptPlayerId;
      },
      () => this.destroy(code)
    );
    this.rooms.set(code, room);
    return room;
  }

  destroy(code: string) {
    const room = this.rooms.get(code.toUpperCase());
    room?.dispose();
    this.rooms.delete(code.toUpperCase());
  }

  roomCount() {
    return this.rooms.size;
  }
}

export function roomChannel(code: string) {
  return `room:${code.toUpperCase()}`;
}
