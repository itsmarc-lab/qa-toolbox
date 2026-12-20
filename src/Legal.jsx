// Privacy and Terms pop-ups, opened from the footer.
import { useEffect, useRef, useState } from "react";
import { ShieldCheck, FileText, ArrowDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// page: [title, sections as [heading, text]]
export const LEGAL = {
  privacy: ["Privacy Policy", [
    ["Overview", "QA Toolbox is a browser-based set of software-testing utilities. It does not use an account, backend database, analytics service, advertising cookies, or tracking cookies."],
    ["Information processed", "Text, files, settings, and test values are processed locally in your browser. QA Toolbox does not upload tool inputs to its own server."],
    ["Information saved on your device", "Your browser may retain theme and accessibility settings, pinned tools, home view, time-zone choices, picked colors, checklist items, and the bug-report draft. These items use local browser storage so they remain available after a refresh."],
    ["Clipboard and downloads", "Copy and download actions run only when you choose them. Copied content can be read by applications where you paste it, and downloaded files are saved by your browser to a location you control."],
    ["Bug report submissions", "When you submit the footer bug-report form, the title, reproduction steps, expected and actual results, optional browser and device, optional email, and submission time are sent to W3Forms, where reports are stored and forwarded to the creator. Do not include passwords, tokens, payment details, or other sensitive information in a report."],
    ["Hosting and external links", "The hosting provider may process standard request data, such as an IP address, browser information, and timestamps, when the site loads. Links to the creator's portfolio or GitHub open third-party websites with their own privacy practices."],
    ["Your choices", "Use a tool's Clear action to remove its current content, or clear this site's browser storage to remove saved preferences and drafts. Avoid entering real passwords, tokens, customer data, or other sensitive information, especially on shared devices."],
  ]],
  terms: ["Terms of Use", [
    ["Acceptance", "By accessing or using QA Toolbox, you agree to these Terms of Use. If you do not agree, stop using the site."],
    ["Permitted use", "QA Toolbox is provided for lawful software testing and development workflows. You are responsible for having permission to test any system, data, or account you use with the tools."],
    ["Test-only output", "Generated data, images, tokens, passwords, payment examples, and other output are for testing only. They must not be treated as production credentials, financial instruments, security guarantees, or verified personal information."],
    ["Accuracy and verification", "The tools are provided for convenience and may contain errors or differ from an application's rules. Verify important results independently before relying on them, reporting them, or using them in a production environment."],
    ["Your content and responsibility", "You remain responsible for the text, files, URLs, and other content you enter. Do not use the tools to process information you are not authorized to handle or to violate applicable laws, contracts, or privacy obligations."],
    ["Availability and changes", "Features may be added, changed, or removed at any time. The service is provided on an \"as is\" and \"as available\" basis without a guarantee of uninterrupted availability or fitness for a particular purpose."],
    ["Limitation of liability", "To the extent permitted by law, Marc Itable is not liable for indirect, incidental, special, consequential, or lost-data damages arising from use of QA Toolbox."],
    ["Questions", "For questions about these terms or the project, contact the creator by email."],
  ]],
};

// Footer links that open each page as a pop-up.
export default function LegalLinks() {
  const [page, setPage] = useState("privacy"), [open, setOpen] = useState(false);
  const content = useRef(null), [canScrollDown, setCanScrollDown] = useState(false);
  const titleRef = useRef(null);
  const [title, sections] = LEGAL[page];
  const show = (next) => { setPage(next); setOpen(true); };
  // Reset scroll whenever a different legal page opens so it always begins at the top.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(() => {
      const el = content.current;
      if (!el) return;
      el.scrollTop = 0;
      setCanScrollDown(el.scrollHeight - el.clientHeight > 8);
      });
    }, 0);
    return () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [open, page]);
  const trackScroll = () => {
    const el = content.current;
    if (el) setCanScrollDown(el.scrollHeight - el.clientHeight - el.scrollTop > 8);
  };
  const scrollDown = () => content.current?.scrollBy({ top: content.current.clientHeight * .75, behavior: "smooth" });
  return (<>
    <Button variant="outline" size="xs" className="legal" onClick={() => show("privacy")}><ShieldCheck size={14} aria-hidden="true" />Privacy</Button>
    <Button variant="outline" size="xs" className="legal" onClick={() => show("terms")}><FileText size={14} aria-hidden="true" />Terms</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent initialFocus={titleRef} className="modal sm:max-w-[30rem] max-h-[85vh] overflow-hidden">
        <div ref={content} className="modal-scroll-content" onScroll={trackScroll}>
          <DialogHeader className="modal-head">
            <DialogTitle ref={titleRef} tabIndex={-1}>{title}</DialogTitle>
            <DialogDescription><small>Last updated: {page === "privacy" ? "December 20, 2026" : "December 18, 2026"}</small></DialogDescription>
          </DialogHeader>
          {sections.map(([heading, text]) => <section key={heading}><h4>{heading}</h4><p>{text}</p></section>)}
          <p>Questions? Contact the creator at <a href="mailto:marc.chris.noel.itable@gmail.com">marc.chris.noel.itable@gmail.com</a>.</p>
          <Button className="primary got" onClick={() => setOpen(false)}>Got it</Button>
        </div>
        {canScrollDown && <Button variant="ghost" size="xs" className="modal-scroll-hint" onClick={scrollDown}><ArrowDown size={14} aria-hidden="true" />More below</Button>}
      </DialogContent>
    </Dialog>
  </>);
}
