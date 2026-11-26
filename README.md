<p align="center">
  <img src="assets/logo-lockup.svg" alt="Label Formatter" width="320">
</p>

# Label Formatter

Crop PDF pages to their content and fit them on **4×6 inch** labels (101.6×152.4 mm) or any size you choose, many files at once, entirely in your browser.

Built for shipping labels and thermal printers. Carrier labels often come on a full A4 or Letter page with lots of white space around them. Label Formatter finds the outermost edges of the content on every page, cuts away the rest and scales what is left onto a 4×6 sheet, or a sheet of any size.

## Features

- **Automatic cropping.** Each page is rendered and scanned for its outermost non-white pixels.
- **Batch processing.** Drop any number of PDFs, then download one merged PDF or a ZIP with one PDF per file.
- **Vector output.** Pages are embedded, not rasterized, so text stays selectable and barcodes stay sharp.
- **Auto-rotation.** Landscape content is turned to use a portrait sheet fully, or the other way round.
- **Any size.** 4×6 in, 4×4 in, 100×150 mm and A6 presets, or a custom width and height in inches or millimetres.
- **Adjustable.** Portrait or landscape, margin in millimetres, white tolerance for scans, optional stretch to fill, skip blank pages.
- **Remembers your settings** in the browser's local storage, with a one-click reset.
- **Private.** Nothing is uploaded. Files never leave your device.
- **No build step.** Plain HTML, CSS and ES modules.

## Usage

Open the hosted version (see [Deploying](#deploying)) or run it locally:

```sh
git clone https://github.com/frapalozz/label-formatter.git
cd label-formatter
npm start            # same as: python3 -m http.server 8080
```

Then open <http://localhost:8080>. Any static file server works. Opening `index.html` directly from disk does not, because browsers block ES modules on `file://` URLs.

1. Drop PDFs on the label, or click it to choose files.
2. Check the previews: the left thumbnail shows the original page with the detected content in a red box, the right one shows the result.
3. Pick the size and adjust the settings if needed. Every file is re-processed automatically.
4. Download everything as one PDF, as a ZIP, or file by file.

### Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Sheet size | 4×6 in | Presets: 4×6 in, 4×4 in, 100×150 mm, A6 (105×148 mm). **Custom size** takes any width and height from 0.5 to 40 in or 10 to 1000 mm; switching unit converts the values. |
| Sheet orientation | Portrait | Portrait puts the long side vertical, landscape horizontal. |
| Rotate content | On | Rotates content by 90° when its orientation differs from the sheet's. |
| Margin | 2 mm | White space kept around the detected content. |
| White tolerance | 20 | How far from pure white a pixel may be and still count as paper. Raise it for scans with grey backgrounds or specks. |
| Fill the sheet | Off | Stretches content to cover the whole sheet. Distorts proportions. |
| Skip blank pages | On | Drops pages with no content (when the file has more than one page). |

Settings are saved in the browser's local storage (key `label-formatter:settings`), so they are still there when you come back. **Reset** restores the defaults. Output files are named after the size, for example `label_4x6in.pdf`.

## Limitations

- Only the page content is copied. Annotations such as links, comments, highlights and interactive form fields are not carried over. If a label's data lives in form fields, flatten the PDF first.
- Content cut off by the crop is hidden, not deleted: it remains in the file's data.
- Password-protected PDFs cannot be read.
- Very large files are processed on the main thread and can take a while.

## How it works

1. [pdf.js](https://mozilla.github.io/pdf.js/) renders each page to a canvas on a white background.
2. `findContentBounds` scans the pixels for the outermost ones darker than the tolerance.
3. The pixel box is converted back to PDF coordinates, so page rotation and offsets are handled.
4. [pdf-lib](https://pdf-lib.js.org/) embeds the original page clipped to that box and draws it, scaled and centered, on a new page of the chosen size.
5. [JSZip](https://stuk.github.io/jszip/) packs the results when you download a ZIP.

## Project structure

```
index.html          Page markup; loads the pinned libraries from cdnjs
assets/             Logo (mark and lockup) as SVG; the mark is also the favicon
src/
  main.js           UI: file intake, processing queue, list, downloads
  convert.js        PDF conversion, merging and ZIP building
  detect.js         Content detection (pure pixel scan + pdf.js rendering)
  layout.js         Pure geometry: sheet size, margins, rotation, placement
  settings.js       Settings form, sizes, validation and persistence
  download.js       Browser download helper and output file names
  vendor.js         Access to the third-party libraries
  styles.css        Styles, light and dark
tests/              Unit tests for the pure modules (node:test)
```

## Development

Requires Node.js 18 or later, only for the tests. There are no dependencies to install.

```sh
npm test
```

The libraries are loaded from cdnjs with pinned versions in `index.html`:

| Library | Version |
| --- | --- |
| pdf.js | 3.11.174 |
| pdf-lib | 1.17.1 |
| JSZip | 3.10.1 |

To work fully offline, download those files into a `vendor/` folder and point the `<script>` tags at them.

## Deploying

It is a static site with no build step, so any static host works. Publish the repository root as it is.

On Netlify: **Add new site → Import an existing project**, pick the repository, leave the build command empty and set the publish directory to `.`. Every push to `main` is then deployed automatically.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
