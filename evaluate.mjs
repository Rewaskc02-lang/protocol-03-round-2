// Count the actual UI labels. Abstentions remain in the denominators.
import fs from 'node:fs';
import {analyzeMessage} from './analysis.mjs';
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const counts = [{low:0, medium:0, high:0, uncertain:0}, {low:0, medium:0, high:0, uncertain:0}];
for (const [text, label] of rows) counts[label][analyzeMessage(text).level]++;
console.log(JSON.stringify({ordinary:counts[0], spam:counts[1]}));
