# Patchboard — React/Vite conversion

This is a React/Vite wrapper around the supplied `index.html` and `login.html`.

- The original HTML markup is retained verbatim at runtime.
- The original CSS is retained verbatim.
- The original Firebase authentication scripts are retained and executed as module scripts.
- The original application script is retained and executed as a classic script so its existing DOM handlers continue to work.
- `/login.html` and `/index.html` are rewritten by Vercel to the React entry point so the original redirects continue to work.

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Vercel

Import the project into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.

Firebase Authorized Domains must include the deployed Vercel domain.
