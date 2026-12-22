# AIM Injustering, webbapp

Webbversion av AIM Injustering för iPhone. Ingen byggprocess: filerna i repot är appen.

- `js/math.js` formler och interpolation, `js/calc.js` Kalkylatorn, `js/tools.js` Fler uträkningar, `js/products.js` Produkter, `js/store.js` lagring.
- `data/produkter.json` är de inbyggda K-faktorerna. Höj `SEED_VERSION` i `js/store.js` när de ändras.
- Ny version: höj `VERSION` i `js/version.js` och `CACHE` i `sw.js` till samma nummer.
- Test: `npm test`. Prova lokalt: `python3 -m http.server`.
