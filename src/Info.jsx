// Info button and pop-up: what each tool is and how to use it.
import { useRef, useState } from "react";
import { Info as InfoIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// tool id: [what it is, steps, tip]
const INFO = {
  json: ["Checks, tidies and exports JSON, such as API responses.", ["Upload a .json file or paste your JSON.", "Check the status badge. Errors appear under the box.", "Pick Format, Minify or Sort keys.", "Copy the result or export it as a file."], "Export saves your valid input, formatted with the chosen indent."],
  data: ["Gives valid and invalid values to try in form fields.", ["Choose an input type, including Decimal / Float for fractional values. For passwords, set your app’s rules.", "Add a character or word limit if the field has one.", "Tap Copy and paste into your app."], "Test one below, at, and one above every limit."],
  image: ["Makes placeholder images for testing uploads and banners.", ["Set the unit, width and height.", "Pick a background color, title and description.", "Choose a format, and an exact file size if you need one.", "Check the preview, then tap Download."], "To test a 2 MB upload limit, try files just under and just over 2 MB."],
  bug: ["Builds a clear, consistent bug report.", ["Add a title and description.", "Choose severity, environment and OS.", "Write the steps, expected result and actual result, and use the toolbar to format them. Heading styles and lists cannot be combined.", "Check the preview, then copy as rich text or download Markdown."], "Your draft stays saved until you tap Clear. Formatting retained on paste depends on the destination app."],
  qr: ["Turns links and other details into scannable QR codes.", ["Choose a content type and fill in the fields.", "Adjust colors and size if needed.", "Scan the preview with your phone.", "Copy the text or QR image, share it where supported, or download as PNG or SVG."], "Image copying and sharing require a supported browser and a secure context. A dark code on a light background scans most reliably."],
  compare: ["Shows what changed between two pieces of text.", ["Paste, type or open a file on each side.", "Tap Find difference.", "Switch between Split and Unified, or Word and Character.", "Copy or download the generated diff."], "Red means removed and green means added."],
  file: ["Checks a file's real type, size, metadata and image dimensions.", ["Enter your size limit in MB and optional expected type.", "Click or drag a file onto the box, or paste an image.", "Read the signature, MIME, size, metadata and SHA-256 results."], "The type comes from the file's contents, so renamed files are caught."],
  time: ["Converts Unix timestamps and readable dates.", ["Paste a timestamp, or tap Use current time.", "Use the buttons to add or subtract time.", "To go the other way, enter a date in the lower field."], "Seconds, milliseconds and smaller units are detected by length."],
  regex: ["Tests a regular expression against sample text.", ["Choose a preset or enter a pattern and flags.", "Type or paste the test text.", "Review highlighted matches, captures, positions and optional replacement output."], "This uses JavaScript rules, which can differ from Swift and Kotlin."],
  contrast: ["Checks whether text colors are readable (WCAG).", ["Pick a text color and a background color.", "Read the ratio and the PASS or FAIL badges.", "Use the other tabs for color formats and matching colors."], "Normal text needs at least 4.5:1 for level AA."],
  encoder: ["Encodes and decodes Base64, URL, JWT and more.", ["Choose a mode.", "Enter your text.", "Copy, download or swap the result back into the input."], "Encoding is not encryption. Avoid real passwords and tokens."],
  checklist: ["Tracks what you have tested.", ["Tick items as you test them.", "Drag the handle to reorder, or type in an item to edit it.", "Paste a numbered or bulleted list to add many at once."], "The list stays saved in this browser."],
  timezone: ["Compares your base time with other countries.", ["Your device time zone is the default base. Change it if needed.", "Choose a region and 12 or 24 hour format.", "Search for a state, province or country.", "Pick a date and time to convert it, or stay live. A selected time continues advancing.", "Read each zone's UTC offset, or copy a time from its card.", "Use Copy all for the full comparison."], "A star marks places split between time zones."],
  browser: ["Shows details about the browser and device you are using.", ["Open this page on the device you are testing.", "Tap Copy summary for a bug report, or Copy all for everything.", "Paste it into your report."], "iPhone and Mac may report an older OS version, so confirm it in device settings."],
  picker: ["Picks exact colors from any image.", ["Upload, drop or paste an image.", "Zoom and drag to inspect details, then tap to save a color.", "Tap a marker to remove it or copy a value."], "Use a PNG screenshot for the most exact colors."],
  price: ["Works out the expected checkout total.", ["Enter price, quantity, discounts, tax and shipping.", "On desktop, select a field to enter numbers with the shared keypad.", "Compare the detailed total with what the app shows."], "Percent discount is applied first, then a capped voucher, tax and shipping."],
  stitch: ["Creates one comparison image from multiple screenshots.", ["Upload, drop or paste two or more screenshots.", "Reorder them, edit labels and choose a layout.", "Select an image and add highlights, arrows, pen marks or text. Set the font size before placing text.", "Choose PNG, JPG or WEBP and download the comparison."], "The labels and annotations are included in the exported image."],
};

export default function Info({ id, name }) {
  const [what, steps, tip] = INFO[id];
  const titleRef = useRef(null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (<>
    <Button variant="ghost" size="icon" className="info" aria-label={`About ${name}`} title="How to use" onClick={() => setOpen(true)}><InfoIcon className="size-5" aria-hidden="true" /></Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent initialFocus={titleRef} className="modal sm:max-w-[30rem]">
        <div className="modal-scroll-content" ref={(el) => { if (el) el.scrollTop = 0; }}>
          <DialogHeader className="modal-head"><DialogTitle ref={titleRef} tabIndex={-1}>{name}</DialogTitle></DialogHeader>
          <DialogDescription>{what}</DialogDescription><h4>How to use</h4><ul className="info-steps">{steps.map((s) => <li key={s}>{s}</li>)}</ul>
          <p className="tip"><strong>Tip:</strong> {tip}</p>
          <Button className="primary got" onClick={close}>Got it</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>);
}
