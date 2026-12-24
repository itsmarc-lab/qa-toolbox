// Footer. Phone: stacked and centered. Wide screen: two rows, left and right.
import { ShieldCheck, ExternalLink } from "lucide-react";
import LegalLinks from "./Legal.jsx";
import BugReportForm from "./BugReportForm.jsx";
import { Badge } from "@/components/ui/badge";

const PORTFOLIO = "https://portfolio.itsmarc.workers.dev/";
const START = 2026; // first year published
export default function Footer({ count }) {
  const year = new Date().getFullYear();
  return (<footer>
    <span className="f-summary"><Badge variant="secondary" size="sm" className="f-count"><span>{count} Utilities</span><span className="m-only"> · <ShieldCheck size={16} aria-hidden="true" /> Local processing</span></Badge><span className="d-only"><ShieldCheck size={16} aria-hidden="true" /> Local processing</span></span>
    <span className="f-meta"><span className="version">v{__APP_VERSION__}</span><span className="links"><BugReportForm /><LegalLinks /></span></span>
    <span className="f-copy">© {year > START ? `${START}–${year}` : START} · <a className="f-author" href={PORTFOLIO} target="_blank" rel="noreferrer" aria-label="Visit Marc Itable's portfolio (opens in a new tab)">Marc Itable <ExternalLink size={14} aria-hidden="true" /></a><span className="d-version"> · v{__APP_VERSION__}</span></span>
    <span className="m-version">v{__APP_VERSION__}</span>
  </footer>);
}
