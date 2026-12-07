import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DICTIONARY } from '../src/i18n/dict.js';
import { detectBrowserLang } from '../src/i18n/i18n.js';
import { buildBackupPayload, validateAndParseBackup } from '../src/core/backup.js';
import { createDefaultPrefs } from '../src/core/storage.js';

describe('i18n Dictionary Parity & Detection', () => {
  it('has 100% identical non-empty keys in es and en', () => {
    const esKeys = Object.keys(DICTIONARY.es).sort();
    const enKeys = Object.keys(DICTIONARY.en).sort();
    assert.deepEqual(esKeys, enKeys);

    for (const k of esKeys) {
      assert.equal(typeof DICTIONARY.es[k], 'string');
      assert.ok(DICTIONARY.es[k].trim().length > 0, `Empty es value for ${k}`);
      assert.equal(typeof DICTIONARY.en[k], 'string');
      assert.ok(DICTIONARY.en[k].trim().length > 0, `Empty en value for ${k}`);
    }
  });

  it('detects browser language correctly', () => {
    assert.equal(detectBrowserLang({ language: 'es-ES', languages: ['es-ES'] }), 'es');
    assert.equal(detectBrowserLang({ language: 'es', languages: ['es-MX'] }), 'es');
    assert.equal(detectBrowserLang({ language: 'en-US', languages: ['en-US'] }), 'en');
    assert.equal(detectBrowserLang({ language: 'fr-FR', languages: ['fr-FR'] }), 'en');
  });
});

describe('Backup Export & Strict Validation', () => {
  it('round-trips a valid backup payload cleanly', () => {
    const prefs = createDefaultPrefs();
    prefs.theme = 'matcha';
    const sessions = [
      {
        id: 'sess-1',
        mode: 'pomodoro',
        tagId: 'study',
        tagName: 'Study',
        tagColor: '#e86f3a',
        startedAt: 1_700_000_000_000,
        endedAt: 1_700_001_500_000,
        dateKey: '2023-11-14',
        focusMs: 1_500_000,
        breakMs: 120_000,
        breakCount: 1,
        completedTarget: true,
      },
    ];

    const payload = buildBackupPayload({ prefs, sessions });
    assert.equal(payload.app, 'kairo');
    assert.equal('useCustomBg' in payload.preferences, false);

    const parsed = validateAndParseBackup(JSON.stringify(payload));
    assert.equal(parsed.ok, true);
    assert.equal(parsed.data.sessions.length, 1);
    assert.equal(parsed.data.preferences.theme, 'matcha');
  });

  it('rejects malformed or wrong-app backups', () => {
    assert.equal(validateAndParseBackup('{bad json').ok, false);
    assert.equal(validateAndParseBackup(JSON.stringify({ app: 'other', sessions: [] })).ok, false);
    assert.equal(
      validateAndParseBackup(
        JSON.stringify({
          app: 'kairo',
          sessions: [{ id: 'x', startedAt: 1, endedAt: 2, focusMs: -50 }],
        })
      ).ok,
      false
    );
  });
});

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

async function walkFiles(dirRel) {
  const fullDir = path.join(ROOT_DIR, dirRel);
  const entries = await fs.readdir(fullDir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const rel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(rel)));
    } else {
      results.push(`./${rel}`);
    }
  }
  return results;
}

describe('Service Worker Precache Completeness', () => {
  it('precaches every static asset in icons/, styles/, and src/ and every precached path exists on disk', async () => {
    const swSrc = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
    const match = swSrc.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
    assert.ok(match, 'PRECACHE_ASSETS array found in sw.js');
    const assets = Array.from(match[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);

    for (const rel of assets) {
      if (rel === './') continue;
      const diskPath = path.join(ROOT_DIR, rel.replace(/^\.\//, ''));
      const stat = await fs.stat(diskPath);
      assert.ok(stat.isFile(), `Precached asset exists on disk: ${rel}`);
    }

    const expectedFiles = [
      './index.html',
      './manifest.json',
      ...(await walkFiles('icons')),
      ...(await walkFiles('styles')),
      ...(await walkFiles('src')),
    ];

    for (const file of expectedFiles) {
      assert.ok(assets.includes(file), `Asset missing from sw.js PRECACHE_ASSETS: ${file}`);
    }
  });
});

