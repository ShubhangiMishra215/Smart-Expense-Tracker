import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { parseExpenseText } from '../services/aiParserService.js';

const file = new URL('./parseCases.json', import.meta.url);
const cases = JSON.parse(await readFile(file, 'utf-8'));

function getExpectedDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

const mark = (ok) => (ok ? '✅' : '❌');
let passed = 0;
let total = 0;
let skipped = 0;

for (const testCase of cases.slice(8,12)) {
  const { id, input, expected } = testCase;
  try {
    const result = await parseExpenseText(input);
    total++;

    if (expected.shouldFail) {
      const ok = result.length === 0;
      if (ok) passed++;
      console.log(`#${id} rejected ${mark(ok)}`);
      if (!ok) console.log('  got:', result);
      continue;
    }

    const [first] = result;
    const amountOk = first?.amount === expected.amount;
    const categoryOk = expected.categories.includes(first?.category);
    const dateOk = first?.date === getExpectedDate(expected.daysAgo);
    const ok = result.length === 1 && amountOk && categoryOk && dateOk;
    if (ok) passed++;

    console.log(`#${id} amount ${mark(amountOk)} category ${mark(categoryOk)} date ${mark(dateOk)}`);
    if (!ok) console.log('  input:', input, '\n  got:', result);
  } catch (error) {
    
    if (error.statusCode === 429 || !error.statusCode || error.statusCode >= 500) {
      skipped++;
      console.log(`#${id} skipped:`, error.statusCode, error.message);
      continue;
    }
    total++;
    if (expected.shouldFail) passed++;
    console.log(`#${id} ${mark(Boolean(expected.shouldFail))} error:`, error.statusCode, error.message);
  }
}

console.log(`\nScore: ${passed}/${total}, skipped: ${skipped}`);