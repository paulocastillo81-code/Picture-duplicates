# Resume Builder

A lightweight, client-side resume builder — fill out a step-by-step form on the
left, watch a live resume preview update on the right, then export a
polished PDF. No build step, no backend, no account required. Inspired by
[builder.resume.co](https://builder.resume.co/?websiteRedirect=true).

## Features

- **Step-by-step form**: Personal Info, Summary, Experience, Education,
  Skills, Projects, Certifications & Languages, and Design.
- **Live preview**: the resume document updates instantly as you type.
- **3 templates**: Modern (colored header band), Classic (centered serif),
  Minimal (clean single column).
- **Customizable accent color and font** applied to the preview and PDF.
- **Reorderable entries**: move experience/education items up or down,
  add/remove bullet points, projects, certifications, and languages.
- **Tag-style skills input** — type a skill and press Enter or comma to add it.
- **Autosave** to `localStorage` — refreshing the page keeps your progress.
- **Export / Import JSON** — download your resume data as a `.json` file to
  back it up or move it to another browser/device, and re-import it later.
- **Download PDF** — uses the browser's native print-to-PDF (`window.print()`)
  with dedicated print styles so only the resume page is exported at A4 size.

## Usage

This is a fully static site — no build tools or package manager needed.

```bash
cd resume-builder
python3 -m http.server 8080
# open http://localhost:8080 in your browser
```

Or simply open `index.html` directly in a browser.

## Project structure

```
resume-builder/
├── index.html      # app shell: step nav, form sections, preview pane
├── css/
│   └── styles.css  # layout, form styling, and the 3 resume templates
└── js/
    └── app.js       # state management, rendering, import/export, print
```

## Notes

- All data stays in the browser (`localStorage`); nothing is sent to a server.
- "Download PDF" relies on the browser's print dialog — choose
  **Save as PDF** as the destination for a clean, single-page export.
