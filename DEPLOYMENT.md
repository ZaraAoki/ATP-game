# Deploying ATP QUEST

**ATP QUEST** is a client-side static HTML5/TypeScript web game built with Vite, Tailwind CSS, HTML5 Canvas, Web Audio API, browser `localStorage`, and Firebase (Firestore + Google Sign-In) for cloud account saving and global leaderboards. It requires **no backend server**.

## Build Locally

```bash
npm install
npm run build
```

This compiles the production static website into the `dist/` directory, including all artwork assets under `dist/src/assets/images/`.

You can test the exact production build locally before uploading:

```bash
npm run preview
```

## Deploy to Static Hosting

### 1. Netlify
- **Drag & Drop**: Run `npm run build` and drag the `dist/` folder into Netlify Drop.
- **Git Integration**:
  - Build command: `npm run build`
  - Publish directory: `dist`

### 2. Vercel
- Import the repository in Vercel.
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`

### 3. GitHub Pages
- Because `vite.config.ts` sets `base: './'`, all scripts, styles, and image assets resolve cleanly even inside a repository subpath (`https://<username>.github.io/<repo>/`).
- Build with `npm run build` and publish the contents of `dist/` to your `gh-pages` branch or GitHub Pages Actions workflow.

## Enable Google Sign-In on Your Custom Hosting Domain (Fixes `auth/unauthorized-domain`)

If you host `ATP QUEST` on Netlify, Vercel, GitHub Pages, or a custom domain and see `Firebase: Error (auth/unauthorized-domain)` when clicking **Sign in with Google**:

1. Open the [Firebase Console Authentication Settings](https://console.firebase.google.com/project/studied-component-xv85f/authentication/settings).
2. Under **Authorized domains**, click **Add domain**.
3. Enter your deployed site's hostname (for example, `your-site-name.netlify.app` without `https://`) and click **Add**.
4. Reload your hosted game — Google Sign-In, cloud account saving, and global leaderboard publishing will now work immediately.
