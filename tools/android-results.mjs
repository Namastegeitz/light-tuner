// Prints Android unit test results. Run from the repo root after `./gradlew testDebugUnitTest`.
import { readdirSync, readFileSync } from 'node:fs';
const dir = 'apps/android/app/build/test-results/testDebugUnitTest/';
let total = 0, bad = 0;
const plain = (s) => s.replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&#10;', '\n').replaceAll('&amp;', '&');
for (const f of readdirSync(dir).filter((f) => f.endsWith('.xml'))) {
  for (const [, name, , body] of readFileSync(dir + f, 'utf8').matchAll(/<testcase name="([^"]*)"([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    total++;
    const fail = body && /<failure[^>]*>([\s\S]*?)<\/failure>/.exec(body);
    if (!fail) continue;
    bad++;
    const lines = plain(fail[1]).split('\n');
    console.log(`FAIL ${f.replace(/^TEST-app\.lighttuner\.|\.xml$/g, '')} | ${plain(name)}\n   ${lines[0].slice(0, 400)}\n   ${lines.filter((l) => l.includes('app.lighttuner') || l.startsWith('Caused')).slice(0, 4).map((l) => l.trim()).join('\n   ')}`);
  }
}
console.log(`${total - bad} of ${total} Android tests pass`);
process.exit(bad ? 1 : 0);
