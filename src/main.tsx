import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { BookOpen, Code2 } from "lucide-react";
import { Inspector } from "./inspector";
const repo = "https://github.com/Little-Boy-z-WebMesh/webmesh-inspector";
createRoot(document.getElementById("root")!).render(
  <>
    <header>
      <div className="wrap spread">
        <a className="brand line" href="./">
          <img width="34" height="34" alt="" src="./logo.svg" /> Webmesh
        </a>
        <nav className="btnrow">
          <a
            href={repo + "#readme"}
            className="line"
            target="_blank"
            rel="noreferrer"
          >
            <BookOpen size={16} />
            Docs
          </a>
          <a href={repo} className="btn" target="_blank" rel="noreferrer">
            <Code2 size={17} />
            GitHub
          </a>
        </nav>
      </div>
    </header>
    <main className="wrap">
      <Inspector />
    </main>
    <footer className="wrap spread">
      <span>Webmesh Inspector · MIT</span>
      <a href="./licenses.txt">Third-party notices</a>
    </footer>
  </>,
);
