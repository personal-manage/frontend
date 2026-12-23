// src와 e2e에서 검사 억제 표시를 찾는다. npm run lint에 포함되어 pre-commit에서도 실행된다.
import { globSync, readFileSync } from 'node:fs';

const suppression = /(eslint|oxlint)-disable|@ts-(ignore|nocheck)|['"]use no (memo|forget)['"]/g;
const found = globSync('{src,e2e}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}').flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(suppression)].map(
    (match) => `${file}:${text.slice(0, match.index).split('\n').length}: ${match[0]}`,
  );
});
if (found.length > 0) {
  console.error(`검사 억제 표시를 지우고 원인을 고치세요.\n${found.join('\n')}`);
  process.exitCode = 1;
}
