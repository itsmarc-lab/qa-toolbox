# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the version numbers follow
[Semantic Versioning](https://semver.org/): MAJOR.MINOR.PATCH.

## [Unreleased]

## [1.2.0] - 2026-12-24

### Added
- Added adjustable font sizes for newly placed Screenshot Stitcher text annotations.

### Changed
- Refreshed the interface with shadcn/ui Mira styling, neutral surfaces, Inter typography, and theme-matched accent swatches while retaining the indigo default.
- Standardized regular action button sizing while preserving action colors, icon animations, and specialized touch controls.
- Expanded the Screenshot Stitcher page on wide screens to match other wide-layout tools.
- Centered and limited the size of the Screenshot Stitcher annotation canvas.
- Limited the annotation text field width on desktop while keeping it responsive on mobile.
- Aligned the local-processing footer indicator with the utility count on wide screens.
- Matched the Browser Info note's icon to the other tool notes.

### Fixed
- Kept annotation text and its background together when scaling comparison previews and exports.

## [1.1.0] - 2026-12-20

### Changed
- Migrated footer bug reports from Formspree to W3Forms and added structured report fields with validation.
- Numbered report fields for notification ordering, retained a single email field for reply-to, and formatted submission times in Philippine time.
- Updated the privacy notice and W3Forms configuration instructions.

### Added
- A confirmation after successful submission and visible error feedback that preserves entered details when submission fails.
- A timeout with a warning when a submission's outcome cannot be confirmed.

### Fixed
- Made the bug-report modal scrollable on mobile and desktop, starting at the top when opened.
- Prevented focused and invalid field outlines from being clipped at the modal edges.

## [1.0.2] - 2026-12-19

### Fixed
- Fixed screenshot text annotations shifting left in the comparison preview and exported image.

## [1.0.1] - 2026-12-19

### Fixed
- Fixed offline startup on hosts that redirect `index.html` to the site root.

## [1.0.0]

Initial release.

### Added
- 17 browser-based testing tools, searchable in grid or list view, with pinned favorites and keyboard shortcuts.
- Screenshot Stitcher with multiple image uploads, drag-and-drop or paste, reordering, labels, annotations, three layouts, and PNG/JPG/WEBP export.
- Image Generator with custom dimensions, colors, icons, text, optional exact file size, and PNG/JPG/WEBP/GIF/BMP export.
- Image Color Picker and Color Contrast with image sampling, plus a File Validator that accepts pasted images.
- Data Generator with decimal/float and password examples; Time Zone Converter with regional comparisons and live selected times; and Browser Info.
- Rich-text Bug Report with a saved draft, formatted copy, preview, and Markdown export. Formatting retained after pasting depends on the destination.
- QR and Deep Link, Test Checklist, Text Compare, Timestamp, Regex Tester, Encoder / Decoder, JSON Formatter, and Price Calculator.
- Optional offline saving and installation, a browser connection-status indicator, and update handling for saved files.
- Responsive layouts, tool help, light/dark themes, accent palettes, accessibility settings, and locally saved preferences.
- Copy, share, download, and export actions where supported, plus an optional Formspree bug-report form.
- Reused time-zone formatters, reduced text-comparison memory use, streamlined Base32 conversion, and loaded GIF encoding on demand.
- Added bounded regex execution and input validation, image size and format checks, and automated regression tests.
