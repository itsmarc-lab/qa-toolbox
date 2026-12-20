export const reportFields = {
  title: { label: "Title", maxLength: 120, required: true },
  steps: { label: "Steps to reproduce", maxLength: 5000, required: true },
  expected: { label: "Expected result", maxLength: 3000, required: true },
  actual: { label: "Actual result", maxLength: 3000, required: true },
  environment: { label: "Browser and device", maxLength: 500, required: false },
  email: { label: "Email", maxLength: 254, required: false },
};

export function validateReport(values) {
  const errors = {};
  for (const [field, { label, maxLength, required }] of Object.entries(reportFields)) {
    const value = values[field] ?? "";
    if (required && !value.trim()) errors[field] = `Enter ${label.toLowerCase()}.`;
    else if (value.length > maxLength) errors[field] = `${label} must be ${maxLength} characters or fewer.`;
    else if (field === "email" && value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      errors[field] = "Enter a valid email address.";
    }
  }
  return errors;
}

export function formatSubmissionTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit",
    hour12: true, timeZoneName: "short",
  }).format(date);
}

export async function sendBugReport(values, accessKey, fetcher = fetch) {
  if (!accessKey?.trim()) throw new Error("Bug reporting is not configured. Please contact the site owner.");
  if (Object.keys(validateReport(values)).length) throw new Error("Please correct the report fields.");
  const body = new FormData();
  body.set("access_key", accessKey.trim());
  body.set("subject", "QA Toolbox bug report");
  for (const [label, field] of [
    ["01 Title", "title"], ["02 Steps", "steps"], ["03 Expected", "expected"],
    ["04 Actual", "actual"], ["05 Environment", "environment"],
  ]) body.set(label, (values[field] ?? "").trim());
  body.set("06 Submitted at", formatSubmissionTime(new Date()));
  body.set("email", (values.email ?? "").trim());

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetcher("https://api.w3forms.com/submit", {
      method: "POST",
      headers: { Accept: "application/json" },
      body,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 400) throw new Error("The report service rejected the submission (400). Please contact the site owner.");
      throw new Error(`The report service returned ${response.status}. Please try again later.`);
    }
    let result;
    try { result = await response.json(); }
    catch (error) {
      if (error instanceof SyntaxError) throw new Error("The report service returned an unexpected response. Please try again.");
      throw error;
    }
    if (result?.success !== true) throw new Error("The report service did not accept the report. Please try again later.");
  } catch (error) {
    if (controller.signal.aborted) throw new Error("The request timed out. Your report may have been received; please check before trying again.");
    if (error instanceof TypeError) throw new Error("Check your internet connection and try again.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
