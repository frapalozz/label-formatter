# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Logo (crop marks around a 4×6 label) in the page header, as favicon and in the README.
- Sheet size presets (4×6 in, 4×4 in, 100×150 mm, A6) and custom sizes in inches or millimetres.
- Reset button for settings; all settings, sizes included, are saved in local storage.
- Output file names include the size, e.g. `label_4x6in.pdf`.

### Removed

- GitHub Pages deployment workflow. The site is deployed with Netlify.

## [1.0.0] - 2026-11-26

### Added

- Crop every PDF page to its outermost content and fit it on a 4×6 inch sheet.
- Batch processing with merged-PDF and ZIP downloads, plus per-file downloads.
- Portrait 4×6 and landscape 6×4 sheets, auto-rotation, margin, white tolerance, stretch to fill, skip blank pages.
- Previews of the detected content and of the result.
- Settings remembered in local storage.
- Unit tests for geometry and content detection.
- GitHub Actions for tests and GitHub Pages deployment.
