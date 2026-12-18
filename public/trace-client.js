// Copy into the sending application. Call from an explicit user gesture.
export function connectInspector(address) {
  const target = new URL(address);
  if (
    target.protocol !== "https:" &&
    !(
      target.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(target.hostname)
    )
  )
    throw Error("Use HTTPS or loopback HTTP");
  target.hash = "follow";
  const viewer = window.open(target.href, "_blank");
  if (!viewer) throw Error("Allow popups to share a trace");
  let port,
    stopped = false;
  let events = [];
  const request = "waymesh.follow.v1",
    stop = "waymesh.stop.v1";
  const timeout = setTimeout(close, 15000);
  function close() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    window.removeEventListener("message", ready);
    window.removeEventListener("pagehide", close);
    port?.postMessage(stop);
    port?.close();
    events = [];
  }
  function ready(event) {
    if (
      event.origin !== target.origin ||
      event.source !== viewer ||
      event.data !== request ||
      port ||
      stopped
    )
      return;
    clearTimeout(timeout);
    window.removeEventListener("message", ready);
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = (message) => {
      if (message.data === stop) close();
    };
    viewer.postMessage(request, target.origin, [channel.port2]);
    port.postMessage(events);
  }
  window.addEventListener("message", ready);
  window.addEventListener("pagehide", close);
  // Only the three display strings and kind are shared. Never forward request objects.
  return {
    close,
    log({ title, detail, kind = "local" }) {
      if (stopped || viewer.closed) {
        close();
        return;
      }
      if (
        typeof title !== "string" ||
        typeof detail !== "string" ||
        !["get", "call", "local", "error", "wait", "done"].includes(kind)
      )
        throw Error("Invalid trace entry");
      events = [
        { title, detail, kind, at: new Date().toISOString().slice(11, 19) },
        ...events,
      ].slice(0, 65);
      port?.postMessage(events);
    },
  };
}
