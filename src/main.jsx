// Entry point: mounts the app. HashRouter keeps page refresh working on GitHub Pages.
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
createRoot(document.getElementById("root")).render(<HashRouter><App /></HashRouter>);
