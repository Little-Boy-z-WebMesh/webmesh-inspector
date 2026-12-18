import { useFollow } from "./follow";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  FileJson,
  Upload,
  Check,
  Play,
  Search,
  Network,
  ChevronDown,
} from "lucide-react";
import {
  Run,
  validTrace,
  download,
  summary,
  normalized,
  check,
  now,
  errorText,
  assert,
  redact,
  type Log,
  type EventRow,
  type Peer,
} from "./runtime";
import { Heading, Trace, Loading } from "./ui";

const sites = __SITES__;
function schemaExample(s: any, depth = 0): unknown {
  if (depth > 5 || !s) return null;
  if (s.examples?.length) return s.examples[0];
  if (s.default !== undefined) return s.default;
  if (s.const !== undefined) return s.const;
  if (s.enum?.length) return s.enum[0];
  if (s.type === "object")
    return Object.fromEntries(
      Object.entries(s.properties ?? {}).map(([k, v]) => [
        k,
        schemaExample(v, depth + 1),
      ]),
    );
  return s.type === "array"
    ? []
    : s.type === "boolean"
      ? false
      : s.type === "integer" || s.type === "number"
        ? (s.minimum ?? 0)
        : "";
}
function PublishedGraph({ peer }: { peer: Peer }) {
  const nodes = Array.from(peer.graph.specMap.keys()) as string[];
  const [current, setCurrent] = useState(peer.front);
  const node = peer.graph.getAgentSpec(current);
  const refs: unknown[] = node.tools ?? [];
  return (
    <div className="network published">
      <div className="spread">
        <h2>
          <Network size={20} />
          Published graph
        </h2>
        <span className="live">{nodes.length} nodes</span>
      </div>
      <label>
        Inspect agent or tool
        <select
          aria-label="Inspect agent or tool"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        >
          {nodes.map((name) => (
            <option value={name} key={name}>
              {name}
              {name === peer.front ? " · Front agent" : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="edges">
        {refs.map((ref, i) => {
          const id =
            typeof ref === "string" ? ref : (ref as { url: string }).url;
          return (
            <div className="line" key={i}>
              <ArrowRight size={14} />
              {nodes.includes(id) ? (
                <button onClick={() => setCurrent(id)}>{id}</button>
              ) : (
                <code>{id}</code>
              )}
            </div>
          );
        })}
        {!refs.length && <small>No outgoing calls</small>}
      </div>
      <details className="payload">
        <summary>
          Definition <ChevronDown size={16} />
        </summary>
        <pre>{redact(node)}</pre>
      </details>
    </div>
  );
}
const example = new URL("./example/", location.href).href;

export function Inspector() {
  const follow = useFollow();
  const watching = follow.state === "live" || follow.state === "waiting";
  const active = follow.events[0];
  const [target, setTarget] = useState(example);
  const [peer, setPeer] = useState<Peer>();
  const [items, setItems] = useState<EventRow[]>([]);
  const [args, setArgs] = useState("");
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sample, setSample] = useState<any>();
  const [report, setReport] = useState("");
  const [siteBase, setSiteBase] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  const trusted = peer && [sites.air, sites.stay].includes(peer.origin);
  const [confirmedTarget, approveTarget] = useState("");
  const [timeline, setTimeline] = useState<EventRow[]>([]);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (frame >= timeline.length - 1) {
      setPlaying(false);
      return;
    }
    const job = setTimeout(() => setFrame((i) => i + 1), 1300);
    return () => clearTimeout(job);
  }, [frame, playing, timeline]);
  const event = timeline[frame];
  const highlight = watching ? active : event;
  const activeHost =
    highlight?.kind === "get" || highlight?.kind === "call"
      ? highlight.detail.split(" · ")[0]
      : undefined;
  function reviewLive() {
    follow.disconnect();
    if (!follow.events.length) return;
    setItems(follow.events);
    setTimeline([...follow.events].reverse());
    setFrame(0);
    setPlaying(false);
    setPeer(undefined);
    setReport(
      "Saved " + follow.events.length + " live events · Offline replay",
    );
  }
  useEffect(() => {
    if (follow.state === "ended" && follow.events.length) reviewLive();
  }, [follow.state]);
  function stopReplay() {
    setPlaying(false);
    setTimeline([]);
    setFrame(0);
  }
  const log: Log = (e) =>
    setItems((prev) => [{ ...e, at: now() }, ...prev].slice(0, 65));
  const op = peer?.ops.find((o) => o.intent === selected);
  function choose(
    intent: string,
    data = trusted ? sample : undefined,
    network = peer,
  ) {
    const schema = network?.ops.find((o) => o.intent === intent)?.inputSchema;
    select(intent);
    approveTarget("");
    setArgs(
      JSON.stringify(
        !network || ![sites.air, sites.stay].includes(network.origin)
          ? schema
            ? schemaExample(schema)
            : {}
          : intent === "disruption"
            ? { trip: crypto.randomUUID(), flight: "VS-402" }
            : intent === "receipt"
              ? { trip: data?.certificate?.trip || crypto.randomUUID() }
              : intent === "coverage"
                ? { certificate: data?.certificate ?? {} }
                : intent === "lodging"
                  ? {
                      certificate: data?.certificate ?? {},
                      offer: data?.offers?.[0] ?? {},
                    }
                  : {},
        null,
        2,
      ),
    );
  }
  async function execute(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setReport("");
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
      log({ title: "Inspection stopped", kind: "error", detail: errorText(e) });
    } finally {
      setBusy(false);
    }
  }
  function inspect(value = target) {
    setPeer(undefined);
    setReport("");
    stopReplay();
    execute(async () => {
      const { url, exact } = normalized(value);
      const peer = await new Run([new URL(url).origin], log).load(url, exact);
      setPeer(peer);
      setSiteBase(new URL("./", url).href);
      setChoices(peer.manifest.networks.map((n: { name: string }) => n.name));
      choose(
        peer.ops[0]?.intent ?? "",
        [sites.air, sites.stay].includes(peer.origin) ? sample : null,
        peer,
      );
      setReport(
        (peer.origin === location.origin
          ? "Same origin"
          : "Browser CORS passed") + " · Manifest, links and graph validated",
      );
    });
  }
  function sandbox() {
    execute(async () => {
      assert(
        peer && op && op.effect === "read",
        "Only read operations are allowed",
      );
      assert(
        trusted || confirmedTarget === peer.origin,
        "Approve this read on the destination first",
      );
      approveTarget("");
      const data = await new Run([peer.origin], log).invoke(
        peer,
        op.intent,
        JSON.parse(args),
      );
      if (op.intent === "disruption" && peer.origin === sites.air)
        setSample(data);
      setReport("POST passed · " + op.name + " · See live trace for JSON");
    });
  }
  function replay(file?: File) {
    if (!file) return;
    execute(async () => {
      assert(file.size < 2_000_000, "Trace exceeds 2 MB");
      const trace = JSON.parse(await file.text());
      assert(validTrace(trace), "Invalid trace");
      assert(trace.length, "Trace is empty");
      setPeer(undefined);
      stopReplay();
      setTimeline([...trace].reverse());
      setItems(trace);
      setReport("Imported " + trace.length + " events · Offline replay");
    });
  }
  return (
    <>
      <Heading
        subtitle="Validate public agent networks, inspect their schemas and replay browser requests."
        reset={
          busy || watching
            ? undefined
            : () => {
                stopReplay();
                setTarget(example);
                setItems([]);
                setPeer(undefined);
                setError("");
                setSample(undefined);
                setReport("");
              }
        }
      />
      <div className="columns">
        <div className="left">
          {watching && (
            <section className="card request watched">
              <div className="spread">
                <h2>
                  <span className="live">
                    <i />
                    Live
                  </span>{" "}
                  Live connection
                </h2>
                <button className="btn" onClick={reviewLive}>
                  End & replay
                </button>
              </div>
              {active ? (
                <>
                  <div className="replay">
                    <span>Client</span>
                    <ArrowRight />
                    <span>{activeHost || "Local"}</span>
                  </div>
                  <h3>{active.title.replaceAll("_", " ")}</h3>
                  <small>
                    {active.at} · {active.detail}
                  </small>
                  <pre>{redact(active.data ?? active.detail)}</pre>
                </>
              ) : (
                <Loading text="Waiting for sender…" />
              )}
            </section>
          )}
          <section className="card request">
            <h2>
              <FileJson size={21} />
              Network discovery
            </h2>
            <div className="btnrow presets">
              {Object.entries({
                "Local example": example,
                "Travel Hub": sites.hub,
                VietSky: sites.air,
                SafeTrip: sites.stay,
              }).map(([name, url]) => (
                <button
                  key={name}
                  disabled={busy}
                  className="btn"
                  onClick={() => {
                    setTarget(url);
                    setPeer(undefined);
                    setReport("");
                    setError("");
                    stopReplay();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                inspect();
              }}
            >
              <label>
                Site, manifest, network name or published JSON URL
                <input
                  type="url"
                  disabled={busy}
                  required
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setError("");
                    stopReplay();
                    setPeer(undefined);
                    setReport("");
                  }}
                />
              </label>
              <p>
                Use a trailing slash for a folder. Inspector reads three public
                JSON files without credentials and never runs the site’s code.
              </p>
              <button disabled={busy} className="primary wide">
                <Search size={17} />
                Inspect network
              </button>
            </form>
            {busy && <Loading text="Running checks…" />}
            {report && (
              <p className="money" role="status">
                {report}
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </section>
          {event && (
            <section className="card request">
              <div className="spread">
                <h2>Trace replay</h2>
                <span className="mono">
                  {frame + 1} / {timeline.length}
                </span>
              </div>
              <div className="replay">
                <span>Client</span>
                <ArrowRight />
                <span>
                  {event.kind === "call" || event.kind === "get"
                    ? event.detail.split(" · ")[0]
                    : "Local"}
                </span>
              </div>
              <h3>{event.title}</h3>
              <small>
                {event.at} · {event.detail}
              </small>
              <input
                aria-label="Trace position"
                type="range"
                min={0}
                max={timeline.length - 1}
                value={frame}
                onChange={(e) => {
                  setPlaying(false);
                  setFrame(+e.target.value);
                }}
              />
              <div className="btnrow">
                <button
                  className="btn"
                  disabled={!frame}
                  onClick={() => setFrame(frame - 1)}
                >
                  Back
                </button>
                <button
                  className="primary grow"
                  onClick={() => {
                    if (frame === timeline.length - 1) setFrame(0);
                    setPlaying(!playing);
                  }}
                >
                  {playing ? "Pause" : "Play trace"}
                </button>
                <button
                  className="btn"
                  disabled={frame === timeline.length - 1}
                  onClick={() => setFrame(frame + 1)}
                >
                  Next
                </button>
              </div>
              <pre>{redact(event.data ?? event)}</pre>
            </section>
          )}
          {peer && (
            <section className="card request">
              <h2>{peer.manifest.brand || peer.name}</h2>
              {choices.length > 1 && (
                <label>
                  Published network
                  <select
                    aria-label="Published network"
                    value={peer.name}
                    disabled={busy}
                    onChange={(e) => {
                      const url = siteBase + encodeURIComponent(e.target.value);
                      setTarget(url);
                      inspect(url);
                    }}
                  >
                    {choices.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
              <p>
                {peer.name} → {peer.front} · {peer.graph.specMap.size} nodes
              </p>
              <div className="checks">
                {[
                  "Manifest",
                  "Links",
                  "Network",
                  peer.origin === location.origin
                    ? "GET · Same origin"
                    : "GET · CORS",
                ].map((label) => (
                  <span key={label}>
                    <Check size={14} />
                    {label}
                  </span>
                ))}
              </div>
              <div className="files">
                {peer.files.map((r, i) => (
                  <div className="spread" key={i}>
                    <code>{new URL(r.url).pathname}</code>
                    <small>
                      {r.http} · {r.ms} ms
                    </small>
                  </div>
                ))}
              </div>
              <button
                className="bare"
                onClick={() => download("webmesh-report", summary(peer))}
              >
                Export report
              </button>
              <details className="payload">
                <summary>Agent graph & schemas</summary>
                <pre>{redact(peer.definition)}</pre>
              </details>
              {!peer.ops.length && (
                <p>
                  No sandbox actions declared. See the{" "}
                  <a
                    href="https://github.com/Little-Boy-z-WebMesh/webmesh-inspector/blob/main/docs/INTEROP.md"
                    target="_blank"
                    rel="noreferrer"
                  >
                    publisher guide
                  </a>
                  .
                </p>
              )}
              {peer.ops.length > 0 && (
                <>
                  <h3>Action sandbox</h3>
                  <select
                    disabled={busy}
                    aria-label="Action"
                    value={selected}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {peer.ops.map((o) => (
                      <option key={o.intent} value={o.intent}>
                        {o.name} · {o.effect}
                      </option>
                    ))}
                  </select>
                  <p>{op?.description}</p>
                  {op?.effect === "read" ? (
                    <>
                      {(selected === "coverage" || selected === "lodging") &&
                        trusted &&
                        !sample && (
                          <p>
                            Run VietSky’s certificate action first, then inspect
                            SafeTrip here to reuse the proof.
                          </p>
                        )}
                      <textarea
                        className="jsonInput"
                        disabled={busy}
                        aria-label="Arguments"
                        value={args}
                        onChange={(e) => {
                          setArgs(e.target.value);
                          approveTarget("");
                        }}
                      />
                      <small>
                        POST to {peer.origin}
                        {op.endpoint}
                      </small>
                      {!trusted && (
                        <label className="allowRead">
                          <input
                            type="checkbox"
                            checked={confirmedTarget === peer.origin}
                            onChange={(e) =>
                              approveTarget(e.target.checked ? peer.origin : "")
                            }
                          />
                          Allow this POST to {peer.origin}. The publisher labels
                          this action read-only. Review the arguments and use
                          only synthetic data.
                        </label>
                      )}
                      <button
                        className="btn"
                        disabled={
                          busy || (!trusted && confirmedTarget !== peer.origin)
                        }
                        onClick={sandbox}
                      >
                        <Play size={15} />
                        Run read-only action
                      </button>
                    </>
                  ) : (
                    <>
                      <p>
                        Execution blocked. Check the input schema offline
                        without submitting a write.
                      </p>
                      <textarea
                        className="jsonInput"
                        disabled={busy}
                        aria-label="Arguments"
                        value={args}
                        onChange={(e) => setArgs(e.target.value)}
                      />
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          execute(async () => {
                            assert(op, "Missing action");
                            check(op.inputSchema, JSON.parse(args), op.name);
                            setReport("Input schema passed · No request sent");
                          })
                        }
                      >
                        Validate arguments offline
                      </button>
                    </>
                  )}
                </>
              )}
            </section>
          )}
        </div>
        <aside className="card side sticky">
          {peer && !watching ? (
            <PublishedGraph key={peer.origin + peer.name} peer={peer} />
          ) : (
            <div className="network">
              <h2>
                <Network size={20} />{" "}
                {highlight ? "Trace route" : "Discovery path"}
              </h2>
              <div className="route">
                {(highlight
                  ? ["Client", highlight.title, activeHost || "Local"]
                  : ["Manifest", "Graph", "Links"]
                ).map((label, i) => (
                  <div key={i}>
                    {i > 0 && <ArrowRight size={16} />}
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <p>
                {highlight
                  ? highlight.detail
                  : "Select a network to explore its agents and the tools they can call."}
              </p>
            </div>
          )}
          {!watching && (
            <div className="import">
              <label className="btn file">
                <Upload size={15} />
                Import trace
                <input
                  type="file"
                  disabled={busy}
                  aria-label="Import trace"
                  accept=".json"
                  onChange={(e) => {
                    replay(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
          {watching && <Trace items={follow.events} />}
          {(!watching || !!items.length) && <Trace items={items} />}
          {!watching && !items.length && (
            <p className="empty">
              Inspect a site or import a trace to see requests here.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
