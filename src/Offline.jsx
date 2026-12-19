import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

let installPrompt = null;
const installListeners = new Set();
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installListeners.forEach((listener) => listener(event));
});

export function subscribeConnection(callback) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

const connectionSnapshot = () => navigator.onLine;

function request(worker, type) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error("The offline service did not respond.")); }, 120000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer); channel.port1.close();
      if (data.error) reject(new Error(data.error));
      else resolve(data.ready);
    };
    worker.postMessage({ type }, [channel.port2]);
  });
}

export default function Offline() {
  const [open, setOpen] = useState(false), [worker, setWorker] = useState(null);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Checking offline availability..."), [error, setError] = useState("");
  const [prompt, setPrompt] = useState(installPrompt), [update, setUpdate] = useState(false);
  const [installed, setInstalled] = useState(() => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
  const online = useSyncExternalStore(subscribeConnection, connectionSnapshot, connectionSnapshot);

  useEffect(() => {
    const onPrompt = (event) => setPrompt(event);
    const onInstalled = () => { installPrompt = null; setPrompt(null); setInstalled(true); };
    installListeners.add(onPrompt); addEventListener("appinstalled", onInstalled);
    return () => { installListeners.delete(onPrompt); removeEventListener("appinstalled", onInstalled); };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) { setStatus("Offline saving and installation are available in the production build, not the development server."); return; }
    if (!isSecureContext || !("serviceWorker" in navigator) || !("caches" in window)) {
      setStatus("Offline saving requires HTTPS or localhost and a browser that supports service workers."); return;
    }
    let active = true;
    let registration;
    const check = async () => {
      try {
        registration = await navigator.serviceWorker.register(new URL("sw.js", document.baseURI), { updateViaCache: "none" });
        const watch = () => {
          const next = registration.installing;
          next?.addEventListener("statechange", () => {
            if (active && next.state === "installed" && navigator.serviceWorker.controller) setUpdate(true);
          });
        };
        registration.addEventListener("updatefound", watch);
        if (registration.waiting) setUpdate(true);
        const usable = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, reject) => setTimeout(() => reject(new Error("The offline service could not start.")), 30000)),
        ]);
        if (!usable.active) throw new Error("The offline service is not active.");
        const saved = await request(usable.active, "OFFLINE_STATUS");
        if (active) { setWorker(usable.active); setReady(saved); setStatus(saved ? "Ready to use offline on this device." : "Not saved for offline use yet."); }
      } catch (reason) {
        if (active) { setStatus("Offline setup is unavailable."); setError(reason.message || "Could not start the offline service."); }
      }
    };
    check();
    return () => { active = false; };
  }, []);

  const save = async () => {
    setBusy(true); setError(""); setStatus("Saving all tools for offline use...");
    try {
      const saved = await request(worker, "SAVE_OFFLINE");
      if (!saved) throw new Error("Some files are missing. Please try again while online.");
      setReady(true); setStatus("Ready to use offline on this device.");
    } catch (reason) {
      setStatus("Offline files could not be saved.");
      setError(`${reason.message || "Please try again."} Check your connection and browser storage.`);
    } finally { setBusy(false); }
  };
  const install = async () => {
    setError("");
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      installPrompt = null; setPrompt(null);
      if (choice.outcome === "accepted") setStatus("Installation started. Your offline files are saved.");
      else setStatus("Installation cancelled. Your offline files are still saved.");
    } catch (reason) { setError(reason.message || "Could not open the installation prompt."); }
  };
  return (<>
    <Button variant="ghost" size="icon" aria-label="Offline and install" title="Offline and install" onClick={() => setOpen(true)}><WifiOff aria-hidden="true" /></Button>
    <span className={`connection-status ${online ? "online" : "offline"}`} role="status" aria-live="polite" title={online ? "Online" : "Offline"}>
      <span className="sr-only">Connection: {online ? "online" : "offline"}</span>
    </span>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="modal sm:max-w-[30rem]">
        <div className="modal-scroll-content">
          <DialogHeader className="modal-head">
            <DialogTitle>Offline &amp; install</DialogTitle>
            <DialogDescription>Save the toolbox while online, then use its tools without an internet connection.</DialogDescription>
          </DialogHeader>
          <p role="status" aria-live="polite">{status}</p>
          {error && <p className="error" role="alert">{error}</p>}
          {update && <p>A newer version is ready. Close all toolbox tabs and reopen it to update the offline files.</p>}
          <div className="offline-actions">
            <Button className="primary" type="button" disabled={!worker || busy || ready} onClick={save}><Download size={16} aria-hidden="true" />{busy ? "Saving..." : ready ? "Saved for offline use" : "Save for offline use"}</Button>
            {prompt && !installed && <Button variant="outline" type="button" disabled={!ready || busy} onClick={install}>Install app</Button>}
          </div>
          {!installed && <p>{prompt ? "Save for offline use first, then install the app if you want." : "To install, use your browser's Install app or Add to Home Screen menu if available."}</p>}
          {installed && <p>The toolbox is installed on this device.</p>}
          <p>The footer's bug-report form and external links still need an internet connection. Browser storage may be cleared by your device.</p>
        </div>
      </DialogContent>
    </Dialog>
  </>);
}
