import { useCallback, useEffect, useRef, useState } from 'react';
import { applyLocalAction, createLocalRoom } from '../lib/roomEngine';
import type {
  DrawStroke,
  GameSettings,
  PlayerProfile,
  RoomState,
  RoomSummary,
  ServerMessage,
  TeamId,
} from '../shared/types';

export type TransportStatus = 'connected' | 'reconnecting' | 'local';

export function useMultiplayerRoom(profile: PlayerProfile) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [nearbyRooms, setNearbyRooms] = useState<RoomSummary[]>([]);
  const [transport, setTransport] = useState<TransportStatus>('reconnecting');
  const [error, setError] = useState<string | null>(null);
  const [incomingStroke, setIncomingStroke] = useState<{
    stroke: DrawStroke;
    nonce: number;
  } | null>(null);
  const [clearCanvasNonce, setClearCanvasNonce] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const roomRef = useRef<RoomState | null>(null);
  roomRef.current = room;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const retryDelayRef = useRef(1000);

  const broadcastLocal = useCallback((nextRoom: RoomState) => {
    setRoom(nextRoom);
    try {
      bcRef.current?.postMessage({ type: 'room:state', room: nextRoom });
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('playground_local_rooms');
      bcRef.current = bc;
      bc.onmessage = (e) => {
        const data = e.data;
        if (data?.type === 'room:state' && data.room) {
          const cur = roomRef.current;
          if (!cur || (cur.code === data.room.code && data.room.version >= cur.version)) {
            setRoom(data.room);
          }
        } else if (data?.type === 'game:stroke' && data.stroke) {
          if (roomRef.current?.code === data.roomCode) {
            setIncomingStroke({ stroke: data.stroke, nonce: Date.now() + Math.random() });
          }
        } else if (data?.type === 'game:clear_canvas') {
          if (roomRef.current?.code === data.roomCode) {
            setClearCanvasNonce((n) => n + 1);
          }
        }
      };
    }

    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setTransport('local');
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      let socket: WebSocket;
      try {
        socket = new WebSocket(url);
      } catch {
        setTransport('local');
        return;
      }
      wsRef.current = socket;

      socket.onopen = () => {
        retryDelayRef.current = 1000;
        setTransport('connected');
        setError(null);
        socket.send(JSON.stringify({ type: 'room:list' }));
        // Attempt seamless rejoin if we had a LAN room before disconnect
        const cur = roomRef.current;
        if (cur && cur.connectionMode === 'lan') {
          socket.send(
            JSON.stringify({
              type: 'room:join',
              code: cur.code,
              player: {
                id: profileRef.current.id,
                name: profileRef.current.username,
                avatarEmoji: profileRef.current.avatarEmoji,
                avatarColor: profileRef.current.avatarColor,
              },
            })
          );
        }
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          if (msg.type === 'room:list') {
            setNearbyRooms(msg.rooms);
          } else if (msg.type === 'room:state') {
            setRoom(msg.room);
            setError(null);
          } else if (msg.type === 'room:error') {
            setError(msg.message);
          } else if (msg.type === 'room:left') {
            setRoom(null);
            if (msg.reason) setError(msg.reason);
          } else if (msg.type === 'game:stroke') {
            setIncomingStroke({ stroke: msg.stroke, nonce: Date.now() + Math.random() });
          } else if (msg.type === 'game:clear_canvas') {
            setClearCanvasNonce((n) => n + 1);
          }
        } catch {
          // ignore malformed packet
        }
      };

      socket.onerror = () => {
        // close handler handles fallback/reconnect
      };

      socket.onclose = () => {
        if (disposed) return;
        setTransport('local');
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(8000, delay * 1.8);
        reconnectTimer.current = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      bcRef.current?.close();
    };
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const createRoom = useCallback(
    (gameId: string, roomName?: string, forceLocal = false) => {
      setError(null);
      const p = profileRef.current;
      if (!forceLocal && sendWs({
        type: 'room:create',
        gameId,
        roomName,
        player: {
          id: p.id,
          name: p.username,
          avatarEmoji: p.avatarEmoji,
          avatarColor: p.avatarColor,
        },
      })) {
        return;
      }
      const localRoom = createLocalRoom({
        player: {
          id: p.id,
          name: p.username,
          avatarEmoji: p.avatarEmoji,
          avatarColor: p.avatarColor,
        },
        gameId,
        roomName,
      });
      broadcastLocal(localRoom);
    },
    [broadcastLocal, sendWs]
  );

  const joinRoom = useCallback(
    (code: string) => {
      setError(null);
      const clean = code.toUpperCase().trim();
      if (clean.length < 4) {
        setError('Enter a valid room code.');
        return;
      }
      const p = profileRef.current;
      const sent = sendWs({
        type: 'room:join',
        code: clean,
        player: {
          id: p.id,
          name: p.username,
          avatarEmoji: p.avatarEmoji,
          avatarColor: p.avatarColor,
        },
      });
      if (!sent) {
        setError('Offline mode active. Connect to local Wi-Fi server to join another device.');
      }
    },
    [sendWs]
  );

  const refreshRooms = useCallback(() => {
    sendWs({ type: 'room:list' });
  }, [sendWs]);

  const leaveRoom = useCallback(() => {
    const cur = roomRef.current;
    if (!cur) return;
    if (cur.connectionMode === 'lan') {
      sendWs({ type: 'room:leave' });
    }
    setRoom(null);
  }, [sendWs]);

  const mutateRoom = useCallback(
    (wsPayload: Record<string, unknown>, localAction: string, localPayload: Record<string, unknown> = {}) => {
      const cur = roomRef.current;
      if (!cur) return;
      if (cur.connectionMode === 'lan' && sendWs(wsPayload)) {
        return;
      }
      const next = applyLocalAction(cur, localAction, localPayload, profileRef.current.id);
      broadcastLocal(next);
    },
    [broadcastLocal, sendWs]
  );

  const updatePlayer = useCallback(
    (targetId: string, patch: { isReady?: boolean; team?: TeamId; name?: string }) => {
      mutateRoom(
        { type: 'room:update_player', targetId, ...patch },
        'update_player',
        { targetId, ...patch }
      );
    },
    [mutateRoom]
  );

  const addLocalPlayer = useCallback(
    (name: string, avatarEmoji: string, avatarColor: string) => {
      mutateRoom(
        { type: 'room:add_local', name, avatarEmoji, avatarColor },
        'add_local',
        { name, avatarEmoji, avatarColor }
      );
    },
    [mutateRoom]
  );

  const kickPlayer = useCallback(
    (targetId: string) => {
      mutateRoom({ type: 'room:kick', targetId }, 'kick', { targetId });
    },
    [mutateRoom]
  );

  const selectGame = useCallback(
    (gameId: string) => {
      mutateRoom({ type: 'room:select_game', gameId }, 'select_game', { gameId });
    },
    [mutateRoom]
  );

  const updateConfig = useCallback(
    (settings: Partial<GameSettings>) => {
      mutateRoom({ type: 'room:config', settings }, 'config', { settings });
    },
    [mutateRoom]
  );

  const startGame = useCallback(() => {
    mutateRoom({ type: 'room:start' }, 'start', {});
  }, [mutateRoom]);

  const returnToLobby = useCallback(() => {
    mutateRoom({ type: 'room:return_lobby' }, 'return_lobby', {});
  }, [mutateRoom]);

  const gameAction = useCallback(
    (action: string, payload: Record<string, unknown> = {}) => {
      mutateRoom(
        { type: 'game:action', action, ...payload },
        action,
        payload
      );
    },
    [mutateRoom]
  );

  const emitStroke = useCallback(
    (stroke: DrawStroke) => {
      const cur = roomRef.current;
      if (!cur) return;
      if (cur.connectionMode === 'lan') {
        sendWs({ type: 'game:draw_stroke', stroke });
      }
      bcRef.current?.postMessage({ type: 'game:stroke', roomCode: cur.code, stroke });
    },
    [sendWs]
  );

  const emitClearCanvas = useCallback(() => {
    const cur = roomRef.current;
    if (!cur) return;
    if (cur.connectionMode === 'lan') {
      sendWs({ type: 'game:clear_canvas' });
    }
    bcRef.current?.postMessage({ type: 'game:clear_canvas', roomCode: cur.code });
  }, [sendWs]);

  return {
    room,
    nearbyRooms,
    transport,
    error,
    setError,
    incomingStroke,
    clearCanvasNonce,
    createRoom,
    joinRoom,
    refreshRooms,
    leaveRoom,
    updatePlayer,
    addLocalPlayer,
    kickPlayer,
    selectGame,
    updateConfig,
    startGame,
    returnToLobby,
    gameAction,
    emitStroke,
    emitClearCanvas,
  };
}
