# QA Toolbox — v1.0.0

[![Version](https://img.shields.io/badge/version-1.0.0-3346c9?style=flat-square)](https://github.com/itsmarc-lab/qa-toolbox/releases)
[![Node.js](https://img.shields.io/badge/node-20.19%2B_or_22.12%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/react-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/tailwind_css-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-JavaScript-000000?style=flat-square&logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)

QA Toolbox is a browser-based collection of practical software-testing utilities. It uses no account, analytics, advertising, or tracking cookies. Tool inputs and files stay in the browser; the optional bug-report form sends its contents to Formspree.

## Included tools

- **Data Generator** — creates valid, invalid, boundary, and password test values.
- **Image Generator** — creates PNG, JPG, WEBP, GIF, and BMP placeholders with custom dimensions, colors, icons, text, and exact file sizes.
- **Screenshot Stitcher** — uploads multiple screenshots, reorders them, adds labels and annotations, chooses side-by-side/stacked/grid layouts, and exports a comparison PNG.
- **Image Color Picker** — uploads, drops, or pastes images; zooms, pans, samples exact colors, and copies HEX/RGB/HSL values.
- **Time Zone Converter** — compares a base time zone with regions, countries, states, and provinces.
- **Browser Info** — collects browser, device, display, language, network, storage, permission, and capability details for bug reports.
- **Color Contrast** — checks WCAG contrast ratios and provides conversion, harmonies, tints, shades, palettes, and image sampling.
- **JSON Formatter** — uploads, validates, formats, minifies, sorts, escapes, and unescapes JSON with 5 MB upload protection.
- **Bug Report** — builds a structured rich-text bug report with saved draft, preview, copy, and Markdown download.
- **QR and Deep Link** — creates QR codes for links, deep links, text, Wi-Fi, email, phone, SMS, vCards, and locations.
- **Text Compare** — compares text or files in split/unified views with word/character highlighting and copy/download output.
- **File Validator** — detects file signatures, validates MIME and expected type, checks size, reads image metadata, and calculates SHA-256.
- **Timestamp** — converts Unix timestamps and human dates with relative time and UTC/local formats.
- **Regex Tester** — runs bounded JavaScript regex tests with presets, capture details, highlighting, replacement preview, and timeout protection.
- **Encoder / Decoder** — handles Base64, Base32, URL, HTML entities, hex, binary, octal, ASCII, Unicode, Morse, and test HS256 JWT generation.
- **Test Checklist** — saves a reusable checklist, supports bulk paste, drag/keyboard reordering, progress, copy, and export.
- **Price Calculator** — validates price, quantity, percentage discount, voucher, tax, shipping, and a complete checkout breakdown.

## Main features

- Browser-only processing with no account or backend.
- shadcn/ui design-system primitives with the existing QA Toolbox theme, responsive tokens, and dark-mode support.
- Responsive mobile and desktop layouts.
- Search, pinned favorites, grid/list views, and keyboard shortcut (`Ctrl/⌘ K`).
- Light/dark themes, accent palettes, high contrast, readable font, link underline, and reduced-motion settings.
- Local persistence for settings, pinned tools, checklist, picked colors, bug draft, and time-zone choices.
- Accessible labels, validation messages, keyboard controls, reduced-motion support, and touch-friendly controls.
- Copy, export, and download actions for supported tool outputs.
- Built-in help for every tool.

## Run

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

## Privacy

Tool inputs and files are processed locally in the browser. The optional footer bug-report form sends the report title and description to Formspree. Browser hosting providers may still record standard request logs when the site is loaded.
