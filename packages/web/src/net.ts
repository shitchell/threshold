import { useEffect, useRef, useState } from 'react';
import type { ClientMsg, ServerMsg } from '@threshold/core';

const WS_URL = `ws://${location.hostname}:8787`;

// Minimal client to the authoritative server. All state comes from the server.
export function useServer(onMsg: (m: ServerMsg) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const onMsgRef = useRef(onMsg);
  onMsgRef.current = onMsg;

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (e) => {
      try {
        onMsgRef.current(JSON.parse(e.data as string) as ServerMsg);
      } catch {
        /* ignore malformed frames */
      }
    };
    return () => ws.close();
  }, []);

  const send = (m: ClientMsg): void => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
  };

  return { connected, send };
}
