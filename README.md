# QA Toolbox — v1.2.0

[![Version](https://img.shields.io/badge/version-1.2.0-3346c9?style=flat-square)](https://github.com/itsmarc-lab/qa-toolbox/releases)
[![Node.js](https://img.shields.io/badge/node-20.19%2B_(20.x)_or_22.12%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/react-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/tailwind_css-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-JavaScript-000000?style=flat-square&logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)

QA Toolbox is a browser-based collection of practical software-testing utilities. It uses no account, analytics, advertising, or tracking cookies. Tool inputs and files stay in the browser; the optional bug-report form sends its contents to W3Forms.

## Included tools

The toolbox currently includes 17 tools:

- **Screenshot Stitcher** — uploads, drops, or pastes multiple screenshots, reorders them, adds labels and annotations with adjustable text size, chooses side-by-side/stacked/grid layouts, and exports a comparison as PNG, JPG, or WEBP.
- **Image Generator** — creates PNG, JPG, WEBP, GIF, and BMP placeholders with custom dimensions, colors, icons, text, and optional exact file sizes.
- **Image Color Picker** — uploads, drops, or pastes images; zooms, pans, samples exact colors, and copies HEX/RGB/HSL values.
- **Color Contrast** — checks WCAG contrast ratios and provides conversion, harmonies, tints, shades, palettes, and image sampling.
- **Data Generator** — creates valid, invalid, boundary, decimal/float, and password test values.
- **Time Zone Converter** — compares a base time zone with regions, countries, states, and provinces, shows UTC offsets, and copies individual times or the full comparison. Selected times continue advancing.
- **Browser Info** — collects browser, device, display, language, network, storage, permission, and capability details for bug reports.
- **Bug Report** — builds a structured rich-text bug report with saved draft, preview, formatted copy, and Markdown download. Paste formatting depends on the destination app. Heading styles and lists cannot be combined in the editor.
- **QR and Deep Link** — creates QR codes for links, deep links, text, Wi-Fi, email, phone, SMS, vCards, and locations. Image copying or sharing requires a supported browser and HTTPS or localhost.
- **Test Checklist** — saves a reusable checklist, supports bulk paste, drag/keyboard reordering, progress, copy, and export.
- **Text Compare** — compares text or files in split/unified views with word/character highlighting and copy/download output.
- **File Validator** — accepts uploaded or dropped files and pasted images; detects file signatures, validates MIME and expected type, checks size, reads image metadata, and calculates SHA-256.
- **Timestamp** — converts Unix timestamps and human dates with relative time and UTC/local formats.
- **Regex Tester** — runs bounded JavaScript regex tests with presets, capture details, highlighting, replacement preview, and timeout protection.
- **Encoder / Decoder** — handles Base64, Base32, URL, HTML entities, hex, binary, octal, ASCII, Unicode, Morse, and test HS256 JWT generation.
- **JSON Formatter** — uploads, validates, formats, minifies, sorts, escapes, and unescapes JSON with 5 MB upload protection.
- **Price Calculator** — validates price, quantity, percentage discount, voucher, tax, shipping, and a complete checkout breakdown, with a shared number keypad on desktop.

## How to use

- Search for a tool or select one from the home page. Pin frequently used tools with the star.
- Enter or upload your test data, adjust the available options, and review the result or preview.
- Image upload areas also accept pasted images; supported formats and size limits are shown in each tool.
- In Screenshot Stitcher, set the text font size from 8 to 256 px before placing a new text annotation. Existing annotations keep their original size.
- Select the info button beside a tool's title for usage steps and a tip.
- Copy, download, or export results where supported. Generated data and tokens are for testing, not production use.
- To report a toolbox issue, select **Report a bug** in the footer. Fill in the required title, reproduction steps, expected result, and actual result; browser/device and email are optional. Attachments are not supported.
- After a successful report, the form closes and shows a confirmation. If submission fails, an error appears at the bottom of the form and the entered details remain available.

## Main features

- Browser-only tool processing with no account or application backend; the optional footer report is sent to W3Forms.
- shadcn/ui Mira styling with neutral light/dark surfaces, Inter typography, and the QA Toolbox indigo accent.
- Responsive mobile and desktop layouts.
- Search, pinned favorites, grid/list views, and keyboard shortcut (`Ctrl/⌘ K`).
- Light/dark themes with matching accent swatches, high contrast, readable font, link underline, and reduced-motion settings.
- Local persistence for settings, pinned tools, checklist, picked colors, bug draft, and time-zone choices.
- Accessible labels, validation messages, keyboard controls, reduced-motion support, and touch-friendly controls.
- Copy, export, and download actions for supported tool outputs.
- Built-in help for every tool.
- Optional offline saving and app installation on supported browsers.

## Offline use

On HTTPS or localhost, open **Offline and install** beside the theme button and select **Save for offline use** while online. Once saved, revisit the same address to use the tools without a connection. You can also install the app using the offered button or your browser's install / Add to Home Screen menu. Browser support and install steps vary.

The connection dot is green when the browser reports online and red when it reports offline. An online status does not guarantee internet access.

While online, open the toolbox to check for updates. When an update is ready, close all toolbox tabs and installed app windows, then reopen it to use the updated offline files. Browsers may remove saved files when storage is cleared or under storage pressure. External links and the footer's report-submission form still require internet. Offline saving is available in production builds (`npm run build` and `npm run preview`), not the development server.

## Run

Requires Node.js 20.19 or later in the 20.x series, or Node.js 22.12 or later.

For the footer bug-report form, copy your [W3Forms](https://w3forms.com/) access key from **Share → Use your own HTML form** and add `VITE_W3FORMS_ACCESS_KEY=your-access-key` to `.env.local` before starting or building. Add your deployed domain in the W3Forms **Allowed Domains** settings. Set the same variable in your hosting provider's build settings and rebuild when deploying. The key is included in the public build; do not put private credentials in `VITE_` variables. Without the key, the form displays a configuration error.

Report fields use numbered labels to encourage the intended notification order; W3Forms controls how fields appear in its dashboard and emails. Submission time is shown in Philippine time (Asia/Manila). The email is sent once as `email` for W3Forms' reply-to configuration, so it may appear after the numbered fields. Reports require an internet connection and cannot include attachments.

```sh
npm ci
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

The production files are written to `dist`. Deploy the contents of that directory to a static host. The relative base path supports hosting under a subdirectory, such as a GitHub Pages project site.

## Tests

```sh
node --test --test-concurrency=1
```

The browser-only clipboard checks in [bug-report-clipboard.browser.test.js](./scripts/bug-report-clipboard.browser.test.js) must be run separately in a browser.

## Versioning

The project follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`). Record changes in [CHANGELOG.md](./CHANGELOG.md): use patch versions for compatible fixes, minor versions for compatible features, and major versions for breaking changes.

After committing the changelog and other changes, `npm run release:patch`, `npm run release:minor`, or `npm run release:major` updates the package version, lockfile, README version and badge, and creates a Git commit and tag. These commands do not update the changelog or publish to GitHub.

## Privacy

Tool inputs and files are processed locally in the browser. When submitted, the optional footer bug-report form sends the title, reproduction steps, expected and actual results, optional browser/device and email, and submission time to W3Forms for storage and forwarding. Browser hosting providers may still record standard request logs when the site is loaded.
