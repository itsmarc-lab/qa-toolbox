import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSubmissionTime, sendBugReport, validateReport } from "../src/bugReportSubmission.js";

const valid = { title: "Issue", steps: "1. Open tool", expected: "Works", actual: "Fails", environment: "Brave", email: "tester@example.com" };

test("validates required fields, email, whitespace, and length limits", () => {
  assert.deepEqual(validateReport(valid), {});
  const errors = validateReport({ ...valid, title: " ", steps: "", expected: "\n", actual: "", email: "bad@" });
  assert.deepEqual(Object.keys(errors), ["title", "steps", "expected", "actual", "email"]);
  assert.ok(validateReport({ ...valid, title: "x".repeat(121) }).title);
  assert.deepEqual(validateReport({ ...valid, environment: "", email: "" }), {});
});

test("sends the report fields to W3Forms without attachments and requires confirmed success", async () => {
  let request;
  await sendBugReport({ ...valid, title: " Issue " }, " test-key ", async (url, options) => {
    request = { url, ...options };
    return { ok: true, json: async () => ({ success: true }) };
  });
  assert.equal(request.url, "https://api.w3forms.com/submit");
  assert.equal(request.method, "POST");
  assert.equal(request.body.get("access_key"), "test-key");
  assert.equal(request.body.get("01 Title"), "Issue");
  for (const [label, field] of [["02 Steps", "steps"], ["03 Expected", "expected"], ["04 Actual", "actual"], ["05 Environment", "environment"]]) {
    assert.equal(request.body.get(label), valid[field]);
  }
  assert.equal(request.body.get("email"), valid.email);
  assert.match(request.body.get("06 Submitted at"), /GMT\+8/);
  assert.deepEqual([...request.body.keys()].slice(2), ["01 Title", "02 Steps", "03 Expected", "04 Actual", "05 Environment", "06 Submitted at", "email"]);
  assert.equal([...request.body.values()].filter((value) => value === valid.email).length, 1);
  assert.equal([...request.body.values()].some((value) => typeof value !== "string"), false);
  await assert.rejects(sendBugReport(valid, "key", async () => ({ ok: true, json: async () => ({ success: false }) })), /did not accept/);
});

test("formats the submission time in Manila, including day rollover", () => {
  assert.match(formatSubmissionTime(new Date("2026-12-20T12:15:48.006Z")), /December 20, 2026.*8:15:48\s*PM.*GMT\+8/);
  assert.match(formatSubmissionTime(new Date("2026-12-20T16:05:00Z")), /December 21, 2026.*12:05:00\s*AM.*GMT\+8/);
});

test("surfaces configuration, validation, network, and HTTP failures", async () => {
  await assert.rejects(sendBugReport(valid, ""), /not configured/);
  await assert.rejects(sendBugReport({ ...valid, steps: "" }, "key"), /correct the report/);
  await assert.rejects(sendBugReport(valid, "key", async () => { throw new TypeError("Failed to fetch"); }), /internet connection/);
  await assert.rejects(sendBugReport(valid, "key", async () => ({ ok: false, status: 400 })), /rejected the submission/);
  await assert.rejects(sendBugReport(valid, "key", async () => ({ ok: false, status: 429 })), /429/);
  await assert.rejects(sendBugReport(valid, "key", async () => ({ ok: true, json: async () => { throw new SyntaxError("bad JSON"); } })), /unexpected response/);
});

test("times out an unresponsive request without claiming it was not received", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const submission = sendBugReport(valid, "key", async (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  }));
  const rejection = assert.rejects(submission, /timed out.*may have been received/);
  t.mock.timers.tick(30000);
  await rejection;
});
