# Share your application's trace

## Offline

Import a JSON file in the browser or export an Inspector session. Use a newest-first array of up to 65 entries under 2 MB. Each entry needs string fields `title`, `detail`, and `at`. Optional `kind` values are `get`, `call`, `local`, `error`, `wait`, and `done`. Optional `data` holds JSON. Replay reverses the array and never repeats the HTTP requests. For calls, start the detail with the host and a spaced middle dot to show the destination on the diagram.

```json
[
  {"at":"09:00:02","kind":"call","title":"read_route","detail":"metro.example · 41 ms","data":{"line":"Green"}},
  {"at":"09:00:01","kind":"get","title":"Discovery","detail":"metro.example · CORS 200"}
]
```

## Live

Build a copy of Inspector with `HUB_ORIGIN` set to the exact sending origin, for example `https://app.example`. The public instance accepts live messages only from the demo Hub. Copy [trace-client.js](../public/trace-client.js) into your own client project. Use an explicit share button and a visible stop button.

```js
import { connectInspector } from "./trace-client.js"

let stream
shareButton.onclick = () => {
  stream?.close()
  stream = connectInspector("https://inspector.example/")
  stream.log({title: "Discovery", detail: "metro.example · CORS 200", kind: "get"})
}
stopButton.onclick = () => stream?.close()
```

The helper opens a window, checks its origin and identity and transfers a MessagePort. It shares only the supplied display strings and kind plus the timestamp. It accepts a stop signal. Both sites must allow the popup opener relationship. Run `stream.log` when an event occurs. Keep secrets, personal details and private identifiers out of the strings and any exported file. The viewer masks some common credential field names as a secondary precaution. Review files before sharing.
