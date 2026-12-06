# Veneno

Interactive 3D showcase of the Lamborghini Veneno (Three.js, no build step).

## Files
- `index.html` - the page
- `style.css` - the styling
- `script.js` - the 3D scene and car paint
- `lamborghini_venevo.glb` - the 3D model; must sit beside `index.html`
- `.nojekyll` - tells GitHub Pages to serve the files as they are
- `.github/workflows/pages.yml` - deploys on every push to `main`

## Deploy
1. Push all files to the repository root.
2. Settings > Pages > Source: **GitHub Actions**.
3. Open `https://<username>.github.io/<repository>/`.

## Changing the model
Replace `lamborghini_venevo.glb` with another GLB of the same name and press Ctrl+F5.

## Credits
3D model "Lamborghini venevo" by Jonrss, CC BY 4.0. Unofficial fan concept, not affiliated with Automobili Lamborghini S.p.A.
