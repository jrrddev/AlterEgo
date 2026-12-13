<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Changelog Policy

- **Always log changes in `changelog.md`**: After completing any user-facing feature, design update, improvement, or bug fix, add a new entry at the top of `changelog.md`.
- **Keep it simple for users**: Write short, plain-English bullet points that anyone can understand. Avoid technical jargon, file names, code/CSS details, or naming the underlying AI models/providers.
- **Follow the `changelog.md` format** (required by `src/app/changelog/page.tsx`):
  - `## vX.Y.Z-beta M-D-YYYY` (version and date)
  - `### Category` (e.g., `New Features`, `Design Improvements`, `Updates`, `Fixes`)
  - One short summary line
  - Bullet points starting with `- `
