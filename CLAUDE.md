# AIM Injustering, webbapp: regler för Claude

Appen körs på https://injustering.stahlen.se. **Allt som hamnar på `main` publiceras direkt till användarna** via Cloudflare. Läs även `README.md`.

## Vid varje ändring av appen

1. Höj versionen till samma nummer på två ställen: `VERSION` i `js/version.js` och `CACHE` i `sw.js`.
   Små rättningar höjer sista siffran (0.4.0 blir 0.4.1), nya funktioner den mellersta (0.4.0 blir 0.5.0).
2. Nya filer i `js/` ska in i listan i `sw.js`, annars fungerar appen inte utan nät.
3. Kör `npm test`. Alla tester ska gå igenom innan något läggs på `main`. Ett av dem kontrollerar punkt 1 och 2.
4. Berätta för användaren vilket versionsnummer som publicerades. Det syns i appen under Inställningar.

## Får inte gå sönder

- Sparad data (IndexedDB `aim-injustering`, localStorage `aim-prefs`) och äldre säkerhetskopior ska alltid gå att läsa i nya versioner.
- Behåll `name` i `wrangler.jsonc`, `tools/stampla.mjs` och listan i `.assetsignore`. Nya filer som inte hör till appen ska läggas till i `.assetsignore`.
- Bara HTML, CSS och JavaScript utan byggprocess. Texterna i appen är på svenska.
