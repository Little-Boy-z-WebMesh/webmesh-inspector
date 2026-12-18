# Contributing

Use Node.js 22.16 or later. Run the following commands in a fresh checkout.

```sh
npm ci
npm run check
npm run build
npx playwright install chromium
npm test
```

Playwright starts the Inspector and a separate transit example on localhost ports 4390 and 4391. Leave both ports free. Set CHANNEL to chrome to use an installed Chrome browser. Tests run without external providers. Add a regression case for protocol changes. Keep fixtures synthetic, preserve strict origin checks, and include no private traces or keys.

The shared browser and CLI checks live in [src/runtime.ts](src/runtime.ts). [src/inspector.tsx](src/inspector.tsx) handles the UI. The [example](scripts/transit.mjs) extends the bundled graph at runtime. Keep changes to vendored code separate and preserve upstream licenses.

Report reproducible issues with a minimal public example and expected outcome. Do not post security-sensitive details or credentials in public issues.
