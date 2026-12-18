import { useEffect, useRef, useState } from "react";
import { validTrace, type EventRow } from "./runtime";
export const followRequest = "waymesh.follow.v1";
export const followStop = "waymesh.stop.v1";
export function useFollow() {
  const [state, setState] = useState<"off" | "waiting" | "live" | "ended">(
    "off",
  );
  const [events, setEvents] = useState<EventRow[]>([]);
  const ended = useRef(false);
  const ref = useRef<MessagePort | null>(null);
  function disconnect() {
    ended.current = true;
    ref.current?.postMessage(followStop);
    ref.current?.close();
    ref.current = null;
    setState("ended");
  }
  useEffect(() => {
    if (location.hash !== "#follow" || !window.opener) return;
    const opener = window.opener;
    setState("waiting");
    const timeout = setTimeout(() => {
      window.removeEventListener("message", accept);
      disconnect();
    }, 15000);
    function accept(e: MessageEvent) {
      if (
        ended.current ||
        e.origin !== __SITES__.hub ||
        e.source !== opener ||
        e.data !== followRequest ||
        !e.ports[0] ||
        ref.current
      )
        return;
      clearTimeout(timeout);
      window.removeEventListener("message", accept);
      ref.current = e.ports[0];
      ref.current.onmessage = (message) => {
        if (message.data === followStop) {
          disconnect();
          return;
        }
        if (validTrace(message.data)) {
          setState("live");
          setEvents(message.data);
        }
      };
      window.opener = null;
      history.replaceState(null, "", location.pathname);
    }
    window.addEventListener("message", accept);
    window.addEventListener("pagehide", disconnect);
    opener.postMessage(followRequest, __SITES__.hub);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", accept);
      window.removeEventListener("pagehide", disconnect);
      disconnect();
    };
  }, []);
  return { state, events, disconnect };
}
