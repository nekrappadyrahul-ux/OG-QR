# OG-QR — QR Studio

QR Studio is an image-integrated QR generator. GitHub Pages serves the static app from the `main` branch:

**https://nekrappadyrahul-ux.github.io/OG-QR/**

The root page forwards to the latest built app in `QR-STUDIO-Dotted-Image-QR/public-site`.

## Run locally

```powershell
cd QR-STUDIO-Dotted-Image-QR
npm ci
npm run dev
```

To open the development site on a phone connected to the same Wi-Fi:

```powershell
npm run dev -- --host 0.0.0.0
```

Then open the computer's local network IP address on the phone, followed by `:5173`.

## Build

```powershell
cd QR-STUDIO-Dotted-Image-QR
npm run build
```
