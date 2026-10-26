import { renderToString } from "react-dom/server";
import App from "./App";

/** Render the same route tree that the browser hydrates; no crawler-only copy. */
export function render(url: string): string {
  return renderToString(<App url={url} />);
}
