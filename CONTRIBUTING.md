# Contributing

Thanks for helping improve Label Formatter.

## Reporting bugs

Open an issue with:

- what you did and what you expected,
- what happened instead,
- your browser and operating system,
- if you can, a sample PDF that shows the problem. Remove any personal data first: shipping labels contain names and addresses.

## Suggesting features

Open an issue describing the use case before writing code, so we can agree on the approach.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep the project dependency-free and build-free: plain HTML, CSS and ES modules.
3. Put pure logic (geometry, pixel scanning) in modules that do not touch the DOM, and cover it with tests in `tests/`.
4. Run `npm test` and check the page in a browser with `npm start`.
5. Keep user-facing text short and in English.
6. Describe what changed and why in the pull request.

## Code style

- Two-space indentation, single quotes, semicolons (see `.editorconfig`).
- Set text with `textContent`, never with `innerHTML`, for anything that comes from a file.
- Short JSDoc comments on exported functions.

By contributing you agree that your contributions are licensed under the MIT License.
