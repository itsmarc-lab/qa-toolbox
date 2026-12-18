// Skeleton placeholder while a page loads, and a retry message if it cannot load.
import { Component, Suspense, useEffect, useState } from "react";

const Skeleton = () => (<div className="skeleton" role="status" aria-label="Loading">
  <i className="short" /><i /><i className="short" /><i /><i className="tall" /><i className="short" /></div>);

class Retry extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <p role="alert">This page could not load. Check your connection. Your saved data is safe.{" "}
      <button onClick={() => location.reload()}>Try again</button></p> : this.props.children;
  }
}

export default function Loader({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 300); return () => clearTimeout(t); }, []);
  return ready ? <Retry><Suspense fallback={<Skeleton />}>{children}</Suspense></Retry> : <Skeleton />;
}
