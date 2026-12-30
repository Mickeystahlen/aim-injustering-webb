# AIM Injustering, webbapp

Webbversion av AIM Injustering för iPhone. Ingen byggprocess: filerna i repot är appen.

- `js/math.js` formler och interpolation, `js/calc.js` Kalkylatorn, `js/tools.js` Fler uträkningar, `js/products.js` Produkter, `js/store.js` lagring.
- `js/proportional.js` och `js/advice.js` är proportionalitetsmetoden, samma logik och testfall som i Android-appen. `js/balance.js` är Injustering, `js/protocol.js` Protokoll, `js/work.js` ändrar projekt och grenar, `js/csv.js` tabellerna och `js/backup*.js` säkerhetskopian.
- Ett fält som någon skriver i får aldrig ritas om, då stängs tangentbordet på iPhone. Mätvärden sparas bara vid knapptryck.
- Nya filer i `js/` måste in i listan i `sw.js`.
- `data/produkter.json` är de inbyggda K-faktorerna. Nya tillverkare och produkter läggs in där, inte i appen. Höj `SEED_VERSION` i `js/store.js` när de ändras.
- `bilder/` är inbyggda loggor och produktbilder (webp, ca 320 px). Kopplingen till produktnamnen finns i `js/images.js` och fillistan i `sw.js`. Byter en produkt namn i registret måste namnet ändras där också, testet säger till.
- Ny version: höj `VERSION` i `js/version.js` och `CACHE` i `sw.js` till samma nummer.
- Körs på Cloudflare Workers med vanliga filer. Inställningarna finns i `wrangler.jsonc`, och `.assetsignore` listar det som inte publiceras. När projektet är kopplat i Cloudflare publiceras varje ändring på `main` automatiskt. `tools/stampla.mjs` märker då cachen så att alla får den nya versionen.
- Reglerna för hur Claude ska arbeta i repot står i `CLAUDE.md`.
- Test: `npm test`. Prova lokalt: `python3 -m http.server`.
