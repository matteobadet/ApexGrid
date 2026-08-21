import { startSpectator } from "./spectator/app.js";
import { startEditor } from "./editor/app.js";

// Hash-only navigation doesn't reload the page, but switching modes needs a fresh app instance
// (each owns the same #track-canvas). A full reload keeps this simple and avoids a router.
window.addEventListener("hashchange", () => window.location.reload());

if (window.location.hash === "#editor") {
  startEditor();
} else {
  startSpectator();
}
