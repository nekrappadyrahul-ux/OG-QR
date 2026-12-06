# OG-QR — QR Studio

QR Studio is an image-integrated QR generator. The public site is deployed from the `main` branch with GitHub Actions:

**https://nekrappadyrahul-ux.github.io/OG-QR/**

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
