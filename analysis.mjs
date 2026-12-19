import sms from './sms-model.mjs';
import model from './model.mjs';
import { parseLink, urlFeatures } from './features.mjs';

const sigmoid = value => 1 / (1 + Math.exp(-value));

const smsTerms = new Map(sms.terms.map((term, index) => [term, index]));

function englishSpamRisk(text) {
  const chars = [...text.toLowerCase().replace(/\s+/g, ' ')];
  const counts = new Map();
  for (let i = 0; i < chars.length; i++) {
    for (let n = 2; n <= 4 && i + n <= chars.length; n++) {
      const index = smsTerms.get(chars.slice(i, i + n).join(''));
      if (index !== undefined) counts.set(index, 1 + (counts.get(index) ?? 0));
    }
  }
  if (counts.size < 5) return null;
  let dot = 0, norm = 0;
  for (const [i, count] of counts) {
    const value = (1 + Math.log(count)) * sms.idf[i];
    dot += sms.w[i] * value;
    norm += value * value;
  }
  const margin = dot / Math.sqrt(norm) + sms.bias;
  return sigmoid(-(sms.a * margin + sms.b));
}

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
  if (/[ऀ-ॿ]/u.test(text)) {
    const request = text.split(/[.!?।;\n]+/).some(clause =>
      /(?:ओटीपी|OTP|पासवर्ड|पिन).{0,32}(?:भेजें|भेजिए|भेजो|बताएं|बताएँ|बताओ|साझा करें|शेयर करें)/iu.test(clause)
      && !/(?:मत|नहीं|न करें|ना करें|न भेजें|न बताएं|न बताएँ)/u.test(clause));
    return report(request ? .90 : null, [request ? 'Asks you to disclose a private code or password' : 'Hindi screening checks specific requests; other wording needs review']);
  }
  const tamil = /[஀-௿]/u.test(text);
  const english = /[a-z]{2}/i.test(text);
  let score = tamil ? textRisk(text) : english ? englishSpamRisk(text) : null;
  const requestsSecret = text.split(/[.!?;\n]+/).some(sentence =>
    /(?:send|share|tell|read|forward|reply with|provide).{0,40}(?:otp|pin code|password|one.time (?:code|password)|verification code)/i.test(sentence)
    && !/(?:never|do not|don't|don’t|must not|won't|will not).{0,30}(?:send|share|tell|read|forward|reply|provide|ask)/i.test(sentence));
  const advanceFee = /(?:pay|send|transfer).{0,40}(?:fee|deposit|gift card).{0,55}(?:prize|refund|job|winnings)/i.test(text);
  if (requestsSecret || advanceFee) score = 0.94;
  if (requestsSecret) {
    const generic = reasons.indexOf('Mentions a credential or verification code');
    if (generic >= 0) reasons.splice(generic, 1);
    reasons.push('Asks you to disclose a private code or password');
  }
  if (advanceFee) reasons.push('Asks for money before releasing a benefit');
  if (score !== null && score > .70 && !reasons.length) reasons.push('Wording resembles unsolicited messages in the training examples');
  if (!reasons.length) reasons.push(score === null ? 'Too little recognizable text to assess' : 'Few recognizable warning phrases');
  return report(score, reasons);
}

export function analyzeUrl(text) {
  const address = parseLink(text);
  const values = urlFeatures(text);
  const score = sigmoid(model.trees.reduce((sum, tree) => sum + leaf(tree, values), 0));
  const reasons = urlReasons.filter((_, index) => values[index]);
  const forwardsElsewhere = [...address.searchParams.values()].some(value => {
    if (!/^(?:https?:)?\/\//i.test(value)) return false;
    try { return new URL(value, address).hostname !== address.hostname; }
    catch { return false; }
  });
  if (forwardsElsewhere) reasons.push('A link parameter points to a different website');
  const levelScore = values[1] ? .85 : forwardsElsewhere ? Math.max(.60, score) : reasons.length ? score : .15;
  return {...report(levelScore, reasons.length ? reasons : ['No structural warning signals found; the destination was not checked']), host:address.hostname};
}

export function analyzeReceipt(text, confidence) {
  if (text.trim().length < 14 || confidence < 45) return report(null, ['Image text could not be read reliably']);
  const reasons = [];
  const lines = text.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean);
  const explicitStatus = /^(?:(?:payment|transfer|transaction)\s+)?(?:failed|pending|declined|processing|reversed)(?:[.!]?$|[.,;:]|\s+(?:at|on|because|since)\b)/i;
  if (lines.some(line => explicitStatus.test(line.replace(/^(?:(?:payment|transfer|transaction)\s+)?status\s*[:–-]?\s*/i, '')) || /^(?:(?:பணம்|பரிவர்த்தனை|भुगतान|लेनदेन)\s+)?(?:நிலுவை|தோல்வி|लंबित|असफल|विफल|प्रक्रिया में)(?=\s|[।.:]|$)/u.test(line))) {
    reasons.push('The visible status suggests the transfer is incomplete or unsuccessful');
  }
  const asksForMore = lines.some(line =>
    /\b(pay now|(?:pay|send)\b.{0,24}\bprocessing fee|scan\b.{0,30}\bqr|send\b.{0,30}\botp)\b|शुल्क भेजें|ओटीपी भेजें|கட்டணம் செலுத்த/i.test(line)
    && !/\b(?:never|do not|don['’]t)\b|வேண்டாம்|न करें|मत/i.test(line));
  if (asksForMore) reasons.push('The image asks for an additional payment or credential');
  if (reasons.length) return report(0.82, reasons);
  return report(null, ['The screenshot alone cannot establish that the money arrived']);
}
