// What each button does. Used for hover and focus tooltips.
const RULES = [
  [/^Use (dark|light) mode/, "Switches between light and dark"], [/^Offline and install$/, "Save the toolbox for offline use or install it"], [/^Settings$/, "Opens accessibility and display settings"], [/^Switch to/, "Changes how tools are listed"],
  [/^Pin /, "Keeps this tool at the top"], [/^About /, "How to use this tool"], [/^Privacy$/, "How your data is handled"], [/^Terms$/, "Rules for using the tools"], [/^Close/, "Closes this window"],
  [/^Copy summary/, "Copies the short browser details"], [/^Copy all/, "Copies everything shown"], [/^Copy report/, "Copies the bug report with formatting"], [/^Copy ISO/, "Copies the date in ISO 8601 format"],
  [/^Copy/, "Copies this value to the clipboard"], [/^Copied/, "The value is on the clipboard"], [/^Download PNG/, "Saves the code as a PNG image"], [/^Download SVG/, "Saves the code as a scalable SVG file"],
  [/^Download/, "Saves the result as a file"], [/^Export/, "Saves a copy as a file"], [/^Format/, "Makes the JSON readable with indents"], [/^Minify/, "Removes spaces and line breaks"],
  [/^Sort keys/, "Orders JSON keys A to Z"], [/^Sort lines/, "Orders the lines of both texts"], [/^Escape/, "Turns text into a JSON string"], [/^Unescape/, "Turns a JSON string back into text"],
  [/^(Load )?Sample/, "Fills in example data"], [/^Clear$/, "Empties this tool"], [/^Clear formatting/, "Removes text styling"], [/^Generate palette/, "Creates five random colors"],
  [/^Generate/, "Creates the test values"], [/^Swap \/ Reverse/, "Moves the result into the input"], [/^Swap/, "Exchanges the two sides"], [/^Random/, "Picks random colors"],
  [/^Find difference/, "Compares the two texts"], [/^To lowercase/, "Makes both texts lowercase"], [/^Trim whitespace/, "Removes spaces at line ends"], [/^Split/, "Shows the texts side by side"],
  [/^Unified/, "Shows changes in one column"], [/^Word$/, "Highlights changed words"], [/^Character/, "Highlights changed characters"], [/^Ignore whitespace/, "Treats spacing differences as equal"],
  [/^Ignore case/, "Treats capital and small letters as equal"], [/^Hide unchanged/, "Shows only changed lines"], [/^Contrast$/, "Checks readability of the two colors"], [/^From image/, "Picks the colors from a picture"],
  [/^Convert to items/, "Adds each line as a checklist item"], [/^Convert$/, "Shows the color in other formats"], [/^Harmonies/, "Suggests matching colors"], [/^Tints/, "Shows lighter and darker versions"], [/^Palette/, "Makes a set of colors"],
  [/^Use current time/, "Fills in the time right now"], [/^[-+]\d/, "Adds or subtracts this much time"], [/^(Live|Back to now)/, "Follows the current time"], [/^\d+ px/, "Sets the PNG size"],
  [/^Add link/, "Links the selected text"], [/^Add$/, "Adds the item"], [/^Remove/, "Removes this entry"], [/^Move/, "Drag to reorder, or use arrow keys"], [/^Pick from screen/, "Picks a color anywhere on screen"],
  [/^Gradient/, "Uses this gradient"], [/#[0-9a-f]{6}$/i, "Uses this color"], [/^(Bold|Italic|Underline|Strikethrough)/, "Styles the selected text"], [/list$/i, "Turns the text into a list"],
  [/^Align/, "Aligns the text"], [/^(Text color|Highlight)/, "Colors the selected text"],
  [/^Upload screenshots/, "Adds multiple screenshots to the comparison"], [/^Move .* (left|right)/, "Moves this screenshot in the comparison"], [/^(Rectangle highlight|Arrow|Pen|Text)$/, "Uses this annotation tool"], [/^Undo$/, "Removes the last annotation"], [/^Clear marks/, "Removes annotations from this screenshot"], [/^Download comparison/, "Exports the stitched comparison as an image"],
];
export const nameOf = (b) => (b.getAttribute("aria-label") || b.textContent || "").trim();
export const describe = (b) => RULES.find(([re]) => re.test(nameOf(b)))?.[1];
