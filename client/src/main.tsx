import { hydrateRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { reportWebVitals } from "./lib/reportWebVitals";
import { initAnalytics, installClickTracking } from "./lib/analytics";

initAnalytics();
installClickTracking();
hydrateRoot(document.getElementById("root")!, <App />);

reportWebVitals();
