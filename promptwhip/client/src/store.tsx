import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { socket, ack } from "./socket";
import { ChatMessage, CustomPromptView, RoomStateEvent } from "./types";

const SESSION_KEY = "promptwhip:session";

interface Session {
  code: string;
  playerId: string;
  token: string;
}

interface ReactionFx {
  id: string;
  emoji: string;
  targetAnswerId: string;
}

interface GameContextValue {
  connected: boolean;
  session: Session | null;
  state: RoomStateEvent | null;
  myPlayerId: string | null;
  isHost: boolean;
  error: string | null;
  clearError: () => void;
  chat: ChatMessage[];
  customPrompts: CustomPromptView[];
  reactionFx: ReactionFx[];
  createRoom: (name: string) => Promise<string | null>;
  joinRoom: (code: string, name: string) => Promise<string | null>;
  leaveRoom: () => void;
  sendChat: (text: string) => void;
  sendReaction: (targetAnswerId: string, emoji: string) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(s: Session | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(socket.connected);
  const [session, setSession] = useState<Session | null>(loadSession());
  const [state, setState] = useState<RoomStateEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [customPrompts, setCustomPrompts] = useState<CustomPromptView[]>([]);
  const [reactionFx, setReactionFx] = useState<ReactionFx[]>([]);
  const rejoinAttempted = useRef(false);

  useEffect(() => {
    function onConnect() {
      setConnected(true);
      const s = loadSession();
      if (s && !rejoinAttempted.current) {
        rejoinAttempted.current = true;
        ack<{ ok?: boolean; error?: string }>("room:rejoin", s).then((res) => {
          if (res.error) {
            saveSession(null);
            setSession(null);
          }
        });
      }
    }
    function onDisconnect() {
      setConnected(false);
      rejoinAttempted.current = false;
    }
    function onRoomState(evt: RoomStateEvent) {
      setState(evt);
    }
    function onChat(msg: ChatMessage) {
      setChat((c) => [...c, msg].slice(-200));
    }
    function onCustomPrompts({ prompts }: { prompts: CustomPromptView[] }) {
      setCustomPrompts(prompts);
    }
    function onReaction(evt: { id: string; targetAnswerId: string; emoji: string }) {
      setReactionFx((r) => [...r, evt]);
      setTimeout(() => setReactionFx((r) => r.filter((x) => x.id !== evt.id)), 1700);
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room:state", onRoomState);
    socket.on("chat:message", onChat);
    socket.on("room:customPrompts", onCustomPrompts);
    socket.on("reaction:event", onReaction);

    if (socket.connected) onConnect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("room:state", onRoomState);
      socket.off("chat:message", onChat);
      socket.off("room:customPrompts", onCustomPrompts);
      socket.off("reaction:event", onReaction);
    };
  }, []);

  const createRoom = useCallback(async (name: string) => {
    const res = await ack<any>("room:create", name);
    if (res.error) {
      setError(res.error);
      return null;
    }
    const s = { code: res.roomCode, playerId: res.playerId, token: res.token };
    saveSession(s);
    setSession(s);
    return res.roomCode as string;
  }, []);

  const joinRoom = useCallback(async (code: string, name: string) => {
    const res = await ack<any>("room:join", { code: code.toUpperCase(), name });
    if (res.error) {
      setError(res.error);
      return null;
    }
    const s = { code: res.roomCode, playerId: res.playerId, token: res.token };
    saveSession(s);
    setSession(s);
    return res.roomCode as string;
  }, []);

  const leaveRoom = useCallback(() => {
    socket.emit("room:leave");
    saveSession(null);
    setSession(null);
    setState(null);
    setChat([]);
  }, []);

  const sendChat = useCallback((text: string) => {
    if (!text.trim()) return;
    ack("chat:send", text);
  }, []);

  const sendReaction = useCallback((targetAnswerId: string, emoji: string) => {
    socket.emit("reaction:send", { targetAnswerId, emoji });
  }, []);

  const value: GameContextValue = {
    connected,
    session,
    state,
    myPlayerId: session?.playerId ?? null,
    isHost: !!(session && state && state.snapshot.hostId === session.playerId),
    error,
    clearError: () => setError(null),
    chat,
    customPrompts,
    reactionFx,
    createRoom,
    joinRoom,
    leaveRoom,
    sendChat,
    sendReaction,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}

export { ack };
