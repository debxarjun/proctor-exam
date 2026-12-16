# ProctorAI

ProctorAI is a browser-based exam monitoring concept demo. It combines a small practice quiz with transparent, local face signals and a time-stamped review report.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

## Privacy and limits

Camera permission is requested only when a candidate chooses to enable it. Face detection, landmarks, and an in-memory session consistency comparison run in the browser. No video, image, descriptor, answer, or report is uploaded or persisted. The models and library are loaded from a pinned public CDN.

The logged signals can be wrong and are not proof of misconduct. They do not affect the practice quiz score, make an automated decision, or establish identity. The sample report is fictional example data.
