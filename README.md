# Webmesh Inspector

Inspect an Open Agentic Web site from a browser or check it in CI. See the agents behind a published network, locate broken references, test a declared read and replay a trace without repeating requests.

[Open Agentic Web Inspector](https://waymesh-inspector.vercel.app/) · [Connect a service](docs/INTEROP.md) · [Share traces](docs/TRACES.md) · [Contribute](CONTRIBUTING.md)

## Try it in a minute

Select **Local example** and **Inspect network**. The bundled City Transit example works without a provider, model key, database or the travel application. Click **routeAgent** in the published graph. Change the seat count to zero and select **Validate arguments offline** to see a validation error. **Export report** saves a summary of the selected network. **Export** in the trace panel saves event details for replay.

To inspect your site, enter its HTTPS root, a folder URL ending in a slash, an `agent-manifest.json` URL, a published network name appended to the base URL, or a declared graph JSON URL in the same folder. HTTP works on loopback. A site root selects the first declared network. Use **Published network** to switch. Inspector requests the manifest, `links.json` and the selected resolved graph from that origin. It never follows external agent references.

![Inspector showing City Transit, a delegated agent and three successful checks](docs/inspector.png)

## Run your own copy

Use Node.js 22.16 or newer and npm.

```sh
git clone https://github.com/Little-Boy-z-WebMesh/webmesh-inspector.git
cd webmesh-inspector
npm ci
npm run dev
```

Open [localhost on port 4390](http://localhost:4390/). The development server builds once at startup. Restart after edits. To try a cross-origin request, run `npm run example` in a second terminal and enter `http://localhost:4391/` in the local Inspector. Review the generated arguments, grant a single POST and choose **Run read-only action**. The Green line returns 08:40. Change it to Blue for 09:10. The static example exposes only offline validation.

## Command line and CI

Run from this checkout after `npm ci`. The following example uses the optional transit server.

```sh
node scripts/inspect.mjs http://localhost:4391/metro
node scripts/inspect.mjs http://localhost:4391/ --origin http://localhost:4390 --json
```

Use the same command with your trusted URL in a CI step. Exit 0 means the selected network passed. Exit 1 means a fetch, validation or usage error. JSON output includes `ok`, the selected network, front agent, nodes, actions and per-file status and timing on success, or an error on failure. The CLI sends GET requests only. Without `--origin` it skips CORS. With the flag it checks the allow-origin header for each cross-origin GET. Use the browser sandbox to exercise real POST preflight. Never populate a CI target URL from an untrusted pull request.

## Scope

- Inspects resolved JSON graphs, required manifest fields, version 1 links, front-agent identity, duplicate names, delegation references, cycles, depth and Draft 7 schema shapes. The browser also reports fetch and CORS failures where observable. A blocked fetch can also indicate connectivity or redirect issues.
- The optional [Waymesh action extension](docs/INTEROP.md) enables the sandbox. The endpoint must use the inspected origin. Reads require a user click and third-party reads also require a fresh checkbox grant. The publisher controls the actual effects. Only test trusted services with synthetic inputs. Writes stay offline.
- Graphs are limited to 100 nodes, eight delegation levels and 16 advertised actions. Inspector omits browser credentials on discovery and sandbox requests. It accepts resolved JSON and does not run publisher modules or contact a model. This is a developer utility for the [Open Agentic Web profile](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). Use the [upstream checker](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) for Stage 1.
- Trace data stays in the active browser session unless you export it or deliberately connect a live viewer. Review exports for sensitive information. Use [the trace guide](docs/TRACES.md) to integrate your application.

## Deploy

Run `npm run build` and serve the resulting `dist/` directory as static files over HTTPS. Keep the final slash when hosting under a path. Vercel can build the repository directly using [vercel.json](vercel.json). For another host, copy its response headers into your server configuration.

Optional build variables `HUB_ORIGIN`, `AIR_ORIGIN` and `STAY_ORIGIN` default to the three public travel demos. Use exact origins without trailing slashes. HUB_ORIGIN pins the live sender. AIR_ORIGIN and STAY_ORIGIN enable trusted demo POST shortcuts and proof sharing, so configure only providers you control. Normal discovery and the transit example work independently of all three sites.

## License

[MIT](LICENSE) for the project. The vendored graph kernel retains its [Apache 2.0 license](vendor/runtime/LICENSE.txt). See [third-party notices](THIRD_PARTY.md).
