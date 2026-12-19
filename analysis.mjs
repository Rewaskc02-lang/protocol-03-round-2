import model from './model.mjs';
import { urlFeatures } from './features.mjs';

const sigmoid = value => 1 / (1 + Math.exp(-value));

function textRisk(text) {
  const chars = [...text.trim().toLowerCase().replace(/\s+/g, ' ')];
  const counts = new Map();
  for (let width = 2; width <= 4; width++) {
    for (let i = 0; i + width <= chars.length; i++) {
      const index = model.terms[chars.slice(i, i + width).join('')];
      if (Number.isInteger(index)) counts.set(index, (counts.get(index) ?? 0) + 1);
    }
  }
  const weights = [...counts].map(([index, count]) => [index, (1 + Math.log(count)) * model.idf[index]]);
  const length = Math.hypot(...weights.map(([, weight]) => weight));
  if (length === 0 || counts.size < 10 || chars.length < 16 || counts.size / chars.length < 0.28) return null;
  const scores = model.estimators.map(fold => {
    const margin = weights.reduce((sum, [i, weight]) => sum + fold.weights[i] * weight / length, fold.bias);
    return sigmoid(-(fold.a * margin + fold.b));
  });
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function leaf(tree, values) {
  if ('leaf' in tree) return tree.leaf;
  const feature = Number(tree.split.slice(1));
  const next = values[feature] < tree.split_condition ? tree.yes : tree.no;
  return leaf(tree.children.find(child => child.nodeid === next), values);
}

const urlReasons = ['Uses unencrypted HTTP', 'Includes credentials in the URL',
  'Uses a numeric address', 'Uses an encoded hostname', 'Shortener hides the destination',
  'Has several nested hostname parts', 'Path mentions a sensitive action'];

function report(score, reasons) {
  const level = score === null || (score >= 0.44 && score <= 0.56) ? 'uncertain'
    : score > 0.70 ? 'high' : score < 0.30 ? 'low' : 'medium';
  return {level, reasons};
}

export function analyzeMessage(raw) {
  const text = raw.trim().slice(0, 4000);
  const reasons = [];
  if (/\b(otp|pin|password)\b|கடவுச்சொல்|ரகசிய எண்/i.test(text) &&
      !/do not share|பகிர வேண்டாம்/i.test(text)) reasons.push('Mentions a credential or verification code');
  if (/\b(urgent|now|immediately|blocked|frozen)\b|அவசரம்|உடனே|முடக்கப்படும்/i.test(text)) reasons.push('Uses urgency or account-blocking language');
  if (/\b(refund|prize|fee|deposit)\b|பரிசு|கட்டணம்/i.test(text)) reasons.push('Mentions a reward, refund, fee or deposit');
  const embedded = text.match(/https?:\/\/[^\s]+/gi)?.slice(0, 4) ?? [];
  for (const rawUrl of embedded) {
    try {
      const finding = analyzeUrl(rawUrl.replace(/[).,!?]+$/, ''));
      if (finding.level === 'high') {
        reasons.push('Contains a link with multiple or significant warning signals');
        return report(0.83, reasons);
      }
    } catch {
      // Unparseable text remains subject to the message classifier.
    }
  }
  const score = textRisk(text);
  if (!reasons.length) reasons.push(score === null ? 'Too little recognizable text to assess' : 'Few recognizable warning phrases');
  return report(score, reasons);
}

export function analyzeUrl(text) {
  const values = urlFeatures(text);
  const score = sigmoid(model.trees.reduce((sum, tree) => sum + leaf(tree, values), 0));
  const reasons = urlReasons.filter((_, index) => values[index]);
  return report(values.every(value => value === 0) ? null : score,
    reasons.length ? reasons : ['No structural warning signals found; the destination was not checked']);
}

export function analyzeReceipt(text, confidence) {
  if (text.trim().length < 14 || confidence < 45) return report(null, ['Image text could not be read reliably']);
  const reasons = [];
  if (/\b(failed|pending|declined|processing|reversed)\b|நிலுவை|தோல்வி/i.test(text)) reasons.push('The visible status suggests the transfer is incomplete or unsuccessful');
  if (/\b(pay now|processing fee|scan.+qr|send.+otp)\b|கட்டணம் செலுத்த/i.test(text)) reasons.push('The image asks for an additional payment or credential');
  if (reasons.length) return report(0.82, reasons);
  return report(null, ['The screenshot alone cannot establish that the money arrived']);
}
