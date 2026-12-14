# CodeTech Digital Solutions

A browser app for creating receipts, quotations, and invoices. Documents stay in this browser (`localStorage`) until a later phase adds backup and a hosted database.

## Phase 1

This version includes:

- One form for receipts, quotations, and invoices
- Customer and item suggestions saved on this device
- Line totals, discount, VAT (16% by default), amount paid, and balance
- Document numbers `REC-0001`, `QUO-0001`, and `INV-0001` that are reserved on save and never reused
- A live A4 preview
- Download PDF, print, and share by WhatsApp or email
- Dark mode and a layout that works on a phone

History, convert, the dashboard, reports, and offline install come in later phases.

## Company details

Edit `src/config/company.ts` to change the name, tagline, phones, email, or currency. The logo is loaded from `public/logo.png`. A text mark is shown if that file is missing. An optional lockup can be placed at `public/logo-tagline.jpg`.

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

`npm run build` typechecks the project and writes the site to `dist`.

## Deploy

On Vercel or Netlify:

- Build command: `npm run build`
- Publish directory: `dist`

The app is a single page, so no redirect rules are required yet.

## Shortcuts

- `Ctrl+S` saves the document
- `Ctrl+P` prints it
- `Ctrl+N` starts a new document of the same type

## Notes

PDF download uses the on-screen document. Allow pop-ups if WhatsApp does not open. Printing uses the browser print dialog, with the form hidden so only the A4 page is sent to the printer.
