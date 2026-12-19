// Compact footer bug-report modal submitted directly to Formspree.
import { useState } from "react";
import { Bug } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const FORMSPREE_ENDPOINT = "https://formspree.io/f/xgaylkar";

export default function BugReportForm() {
  const [isOpen, setIsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState({ title: "", description: "", email: "" });

  const show = () => {
    setStatus("");
    setConfirmation("");
    setErrors({ title: "", description: "", email: "" });
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);

  // Clear a field error as soon as its current value becomes valid.
  const clearError = (field, value) => {
    const valid = field === "email"
      ? !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      : value.trim().length > 0;
    if (valid) setErrors((old) => ({ ...old, [field]: "" }));
  };

  // Formspree accepts multipart form data and returns a non-2xx response for rejected submissions.
  const submit = async (event) => {
    event.preventDefault();
    // Keep the form reference before the asynchronous request; React clears currentTarget after the handler returns.
    const form = event.currentTarget;
    const title = form.elements.title.value.trim();
    const description = form.elements.description.value.trim();
    const email = form.elements._replyto.value.trim();
    const nextErrors = {
      title: title ? "" : "Enter a title.",
      description: description ? "" : "Enter a description.",
      email: !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Enter a valid email address.",
    };
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.description || nextErrors.email) return;
    setSubmitting(true);
    setStatus("");
    try {
      // Stamp the submission at send time so the hidden value is never stale.
      form.elements.submitted_at.value = new Intl.DateTimeFormat("en-PH", {
        dateStyle: "long",
        timeStyle: "long",
        timeZone: "Asia/Manila",
      }).format(new Date());
      const response = await fetch(FORMSPREE_ENDPOINT, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
      }).catch((error) => {
        if (error instanceof TypeError) throw new Error("Check your internet connection and try again.");
        throw error;
      });
      if (!response.ok) throw new Error(`Formspree returned ${response.status}.`);
      form.reset();
      setConfirmation("Thanks — your bug report was sent.");
    } catch (error) {
      setStatus(`Could not send the report. ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (<>
    <Button variant="outline" size="xs" className="legal bug-report-button" type="button" onClick={show}><Bug size={14} aria-hidden="true" />Report a bug</Button>
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="modal bug-report-modal sm:max-w-[30rem] max-h-[85vh] overflow-y-auto">
        <DialogHeader className="modal-head">
          <DialogTitle id="bug-report-title"><Bug size={20} aria-hidden="true" />Report a bug</DialogTitle>
          <DialogDescription>Describe the issue you found. Required fields are marked with an asterisk.</DialogDescription>
        </DialogHeader>
        {confirmation && <p className="bug-report-confirmation" role="status" aria-live="polite">{confirmation}</p>}
        <form noValidate onSubmit={submit}>
          <label className="field"><span>Title *</span><input name="title" required maxLength={120} placeholder="Short summary of the issue" aria-invalid={!!errors.title} aria-describedby={errors.title ? "bug-title-error" : undefined} onChange={(event) => clearError("title", event.target.value)} /></label>
          {errors.title && <em id="bug-title-error" className="error" role="alert">{errors.title}</em>}
          <label className="field"><span>Description *</span><textarea name="description" required rows="6" maxLength={5000} placeholder="What happened, what you expected, and steps to reproduce" aria-invalid={!!errors.description} aria-describedby={errors.description ? "bug-description-error" : undefined} onChange={(event) => clearError("description", event.target.value)} /></label>
          {errors.description && <em id="bug-description-error" className="error" role="alert">{errors.description}</em>}
          <label className="field"><span>Email (optional)</span><input name="_replyto" type="email" maxLength={254} placeholder="you@example.com" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? "bug-email-error" : undefined} onChange={(event) => clearError("email", event.target.value)} /></label>
          {errors.email && <em id="bug-email-error" className="error" role="alert">{errors.email}</em>}
          <input type="hidden" name="submitted_at" value="" />
          <input type="hidden" name="_subject" value="QA Toolbox bug report" />
          <div className="bar">
            <Button className="primary" type="submit" disabled={submitting}>{submitting ? "Sending..." : "Send report"}</Button>
            <Button variant="outline" type="button" onClick={close}>Cancel</Button>
          </div>
          {status && <p className="form-error" role="alert">{status}</p>}
        </form>
      </DialogContent>
    </Dialog>
  </>);
}
