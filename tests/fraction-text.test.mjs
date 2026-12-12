import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import fs from 'node:fs/promises';
const code = ts.transpileModule(await fs.readFile(new URL('../src/utils/fractionText.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { formatFractionText: format } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
test('fractions and mixed numbers have readable portable notation', () => {
 assert.equal(format(String.raw`Use $\frac{1}{2}$ cup and 2 \(\tfrac{3}{4}\) cups.`), 'Use 1/2 cup and 2 3/4 cups.');
 assert.equal(format(String.raw`\[\dfrac{-2}{3}\]`), '-2/3');
 assert.equal(format(String.raw`\frac{1}{\frac{2}{3}}`), '1/(2/3)');
 assert.equal(format(String.raw`\frac{x + 1}{y - 2}`), '(x + 1)/(y - 2)');
});
test('ordinary text, money, code and unsupported math remain intact', () => {
 for (const text of ['Cost $5 and $10.', 'Keep **1/2** of the lesson.', String.raw`$\sqrt{4}$`, String.raw`\frac{1}{`, '`\\frac{1}{2}`', '```tex\n\\frac{1}{2}\n```']) assert.equal(format(text), text);
});

test('actual lesson screenshot fractions and multiplication are readable', () => {
 assert.equal(format(String.raw`Shade 2 parts to represent $\frac{2}{4}$.`), 'Shade 2 parts to represent 2/4.');
 assert.equal(format(String.raw`Explain that $\frac{2}{4}$ is the same amount as $\frac{1}{2}$.`), 'Explain that 2/4 is the same amount as 1/2.');
 assert.equal(format(String.raw`Repeat with $\frac{3}{6}$ (fold into thirds) to show it equals $\frac{1}{2}$.`), 'Repeat with 3/6 (fold into thirds) to show it equals 1/2.');
 assert.equal(format(String.raw`($2 \times \frac{1}{2} = \frac{2}{4}$).`), '(2 × 1/2 = 2/4).');
 assert.equal(format(String.raw`For $\frac{1}{3}$ and $\frac{2}{5}$`), 'For 1/3 and 2/5');
 assert.equal(format(String.raw`$1 \div 2 = \frac{1}{2}$`), '1 ÷ 2 = 1/2');
});

test('live model spacing commands disappear inside converted math', () => {
 assert.equal(format(String.raw`\[\frac{1}{2}, \quad \frac{2}{4}, \qquad \frac{3}{6}\]`), '1/2,   2/4,   3/6');
});