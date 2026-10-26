import { hydrateRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { reportWebVitals } from "./lib/reportWebVitals";
import { initAnalytics } from "./lib/analytics";

initAnalytics();
hydrateRoot(document.getElementById("root")!, <App />);

reportWebVitals();
