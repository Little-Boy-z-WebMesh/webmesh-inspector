import type { ReactNode } from "react";
import {
  Activity,
  Braces,
  Check,
  ChevronDown,
  Clock3,
  Download,
  Globe2,
  TriangleAlert,
  Radio,
  Loader,
  RotateCcw,
} from "lucide-react";
import { redact, download, type EventRow } from "./runtime";
export function Trace({
  items,
  downloadable = true,
  children,
}: {
  items: EventRow[];
  downloadable?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="trace">
      <div className="spread">
        <h3>
          <Activity size={19} /> Live trace
        </h3>
        <div className="btnrow">
          {children}
          {downloadable && (
            <button
              className="bare"
              disabled={!items.length}
              onClick={() => download("webmesh-trace", items)}
              title="Export trace"
            >
              <Download size={17} /> Export
            </button>
          )}
        </div>
      </div>
      <div className="events" aria-live="polite">
        {items.map((item, i) => {
          const Icon = {
            wait: Clock3,
            error: TriangleAlert,
            local: Braces,
            done: Check,
            call: Radio,
            get: Globe2,
          }[item.kind || "local"];
          return (
            <details
              key={item.at + i + item.title}
              className={"event " + item.kind}
            >
              <summary>
                <span className="point">
                  <Icon size={15} />
                </span>
                <span className="eventText">
                  <strong>{item.title.replaceAll("_", " ")}</strong>
                  <small>{item.detail}</small>
                </span>
                <time>{item.at}</time>
                <ChevronDown className="chev" size={14} />
              </summary>
              <pre>
                {redact(
                  item.data ?? { event: item.title, message: item.detail },
                )}
              </pre>
            </details>
          );
        })}
      </div>
    </section>
  );
}
export function Loading({ text }: { text: string }) {
  return (
    <div className="line">
      <Loader className="spin" size={20} />
      {text}
    </div>
  );
}
export function Heading({
  title = "Agentic Web Inspector",
  subtitle,
  reset,
}: {
  title?: string;
  subtitle: string;
  reset?: () => void;
}) {
  return (
    <div className="heading spread">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {reset && (
        <button className="btn" onClick={reset}>
          <RotateCcw size={15} />
          Reset
        </button>
      )}
    </div>
  );
}
