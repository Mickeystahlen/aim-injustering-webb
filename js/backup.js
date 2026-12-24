// Säkerhetskopia av allt i en JSON-fil: produkter med bilder, projekt, rum, grenar, mätloggar och inställningar.
import * as S from './store.js';
import { shareFile, dateStamp } from './share.js';
import { checkBackup, BACKUP_FORMAT, BACKUP_VERSION } from './backup-format.js';
import { VERSION } from './version.js';

export async function saveBackup() {
  const { prefs, ...rest } = await S.snapshot();
  const data = JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, app: VERSION, exportedAt: Date.now(), ...rest, prefs });
  const ok = await shareFile(`AIM-sakerhetskopia-${dateStamp()}.json`, data, 'application/json', 'AIM säkerhetskopia');
  if (ok) S.setPref('lastBackup', Date.now());
  return ok;
}
export async function readBackup(file) {
  let json;
  try { json = JSON.parse(await file.text()); } catch { throw new Error('Filen är ingen säkerhetskopia från AIM Injustering'); }
  return checkBackup(json);
}
export const restoreBackup = (data) => S.replaceAll(data);
