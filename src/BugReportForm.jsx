// Footer bug-report modal submitted directly to W3Forms.
import { useCallback, useRef, useState } from "react";
import { Bug, CheckCircle2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { reportFields, sendBugReport, validateReport } from "./bugReportSubmission.js";

const accessKey = import.meta.env.VITE_W3FORMS_ACCESS_KEY;

export default function BugReportForm() {
  const [isOpen, setIsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState({});
  const titleRef = useRef(null);
  const resetScroll = useCallback((element) => { if (element) element.scrollTop = 0; }, []);
  const focusError = useCallback((element) => { if (element) element.focus(); }, []);

  const show = () => {
    setStatus("");
    setConfirmation("");
    setErrors({});
    setIsOpen(true);
  };
  const clearError = (field, value) => {
    if (!validateReport({ [field]: value })[field]) setErrors((old) => ({ ...old, [field]: "" }));
  };
  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = Object.fromEntries(Object.keys(reportFields).map((field) => [field, data.get(field) ?? ""]));
    const nextErrors = validateReport(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      form.elements[Object.keys(nextErrors)[0]].focus();
      return;
    }
    setSubmitting(true);
    setStatus("");
    setConfirmation("");
    try {
      await sendBugReport(values, accessKey);
      form.reset();
      setIsOpen(false);
      setConfirmation("Thanks — your bug report was sent.");
    } catch (error) {
      setStatus(`We couldn't send your report. ${error instanceof Error ? error.message : "Please try again."}`);
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, placeholder, rows) => {
    const { label, maxLength, required } = reportFields[name];
    const props = {
      name, required, maxLength, placeholder,
      "aria-invalid": !!errors[name],
      "aria-describedby": errors[name] ? `bug-${name}-error` : undefined,
      onChange: (event) => clearError(name, event.target.value),
    };
    return <>
      <label className="field"><span>{label}{required ? " *" : " (optional)"}</span>
        {rows ? <textarea {...props} rows={rows} /> : <input {...props} type={name === "email" ? "email" : "text"} autoComplete={name === "email" ? "email" : undefined} />}
      </label>
      {errors[name] && <em id={`bug-${name}-error`} className="error" role="alert">{errors[name]}</em>}
    </>;
  };

  return (<>
    <Button variant="outline" size="xs" className="legal bug-report-button" type="button" onClick={show}><Bug size={14} aria-hidden="true" />Report a bug</Button>
    <div className={confirmation ? "bug-report-notice" : undefined} role="status" aria-live="polite">
      {confirmation && <>
        <CheckCircle2 size={20} aria-hidden="true" />
        <span>{confirmation}</span>
        <Button variant="ghost" size="icon-sm" type="button" aria-label="Dismiss confirmation" onClick={() => setConfirmation("")}><X size={16} aria-hidden="true" /></Button>
      </>}
    </div>
    <Dialog open={isOpen} onOpenChange={(open) => { if (!submitting) setIsOpen(open); }}>
      <DialogContent initialFocus={titleRef} showCloseButton={!submitting} className="modal bug-report-modal sm:max-w-[30rem]">
        <div className="modal-scroll-content" ref={resetScroll}>
          <DialogHeader className="modal-head">
            <DialogTitle ref={titleRef} tabIndex={-1} id="bug-report-title"><Bug size={20} aria-hidden="true" />Report a bug</DialogTitle>
            <DialogDescription>Describe the issue you found. Required fields are marked with an asterisk. Do not include sensitive information.</DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={submit}>
            {field("title", "Short summary of the issue")}
            {field("steps", "Steps needed to reproduce the issue", 4)}
            {field("expected", "What did you expect to happen?", 3)}
            {field("actual", "What happened instead?", 3)}
            {field("environment", "For example, Brave on Windows 11")}
            {field("email", "you@example.com")}
            <div className="bar">
              <Button className="primary" type="submit" disabled={submitting}>{submitting ? "Sending..." : "Send report"}</Button>
              <Button variant="outline" type="button" disabled={submitting} onClick={() => setIsOpen(false)}>Cancel</Button>
            </div>
            {status && <p ref={focusError} tabIndex={-1} className="form-error" role="alert">{status}</p>}
          </form>
        </div>
      </DialogContent>
    </Dialog>
  </>);
}
