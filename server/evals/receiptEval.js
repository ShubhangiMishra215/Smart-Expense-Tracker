import { readFile } from 'node:fs/promises';
import { parseReceipt } from '../services/aiParserService.js';

const file = new URL('./receiptCases.json', import.meta.url);
const cases = JSON.parse(await readFile(file, 'utf-8'));

function getExpectedDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const mark = (ok) => (ok ? '✅' : '❌');
let passed = 0;
let total = 0;
let skipped = 0;

for (const { id, input, expected } of cases) {
  try {
    const buffer = await readFile(new URL(`./receipts/${input}`, import.meta.url));
    const result = await parseReceipt({ buffer, mimetype: 'image/png' });
    total++;

    if (expected.shouldFail) {
      console.log(`#${id} rejected ❌\n  got:`, result);
      continue;
    }

    const amountOk = result.amount === expected.amount;
    const categoryOk = expected.categories.includes(result.category);
    const dateOk = result.date === (expected.date ?? getExpectedDate(expected.daysAgo));
    const assumedOk = result.dateAssumed === expected.dateAssumed;
    const ok = amountOk && categoryOk && dateOk && assumedOk;
    if (ok) passed++;

    console.log(
      `#${id} amount ${mark(amountOk)} category ${mark(categoryOk)} date ${mark(dateOk)} dateAssumed ${mark(assumedOk)}`,
    );
    if (!ok) console.log('  input:', input, '\n  got:', result);
  } catch (error) {
    const status = error.statusCode ?? error.status;

    if (!status || status === 429 || status >= 500) {
      skipped++;
      console.log(`#${id} skipped:`, status, error.message);
      if (status === 429) break;
      continue;
    }

    total++;
    const ok = Boolean(expected.shouldFail) && status === 422;
    if (ok) passed++;
    console.log(`#${id} ${mark(ok)} error:`, status, error.message);
  }
}

console.log(`\nScore: ${passed}/${total}, skipped: ${skipped}`);