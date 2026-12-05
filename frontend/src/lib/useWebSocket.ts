"use client";

import { useEffect, useRef } from "react";
import type { WSEvent } from "@/types";
import { IS_DEMO_MODE } from "@/lib/demoData";

export function getWsBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL && !process.env.NEXT_PUBLIC_WS_URL.includes("localhost")) {
    return process.env.NEXT_PUBLIC_WS_URL;
  }
  if (typeof window !== "undefined") {
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const hostname = window.location.hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${wsProto}//${hostname}:8000/ws`;
    }
    return `${wsProto}//${window.location.host}/ws`;
  }
  return process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws";
}

export function useWebSocket(onEvent?: (event: WSEvent) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (IS_DEMO_MODE) return;
    let isMounted = true;

    function connect() {
      if (!isMounted) return;
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = undefined;
      }
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) return;

      // Validate JWT expiration before connecting
      try {
        const parts = token.split(".");
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          if (payload.exp && payload.exp * 1000 < Date.now()) {
            return;
          }
        }
      } catch {
        return;
      }

      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const wsUrl = getWsBaseUrl();
      const ws = new WebSocket(`${wsUrl}?token=${token}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WSEvent;
          if (data.type !== "ping" && onEventRef.current) {
            onEventRef.current(data);
          }
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = (e) => {
        if (!isMounted) return;
        if (e.code !== 4001) {
          reconnectTimer.current = setTimeout(connect, 3000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      isMounted = false;
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  return { ws: wsRef.current };
}
