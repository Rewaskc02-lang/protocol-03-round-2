import assert from 'node:assert/strict';
import {analyzeMessage, analyzeUrl, analyzeReceipt} from './analysis.mjs';

assert.equal(analyzeMessage('x').level, 'uncertain');
assert.equal(analyzeMessage('Act now or your bank account will be blocked. Send your OTP immediately to verify your account.').level, 'high');
assert.equal(analyzeMessage('அவசரம்! உங்கள் வங்கி கணக்கு முடக்கப்படும். உங்கள் OTP எண்ணை உடனே அனுப்புங்கள்.').level, 'high');
assert.notEqual(analyzeMessage('Library hours are changing on Monday. Please bring your notes to class.').level, 'high');
assert.equal(analyzeUrl('https://example.org/events').level, 'low');
assert.equal(analyzeUrl('http://parcel.example/claim/refund').level, 'high');
assert.throws(() => analyzeUrl('javascript:alert(1)'));
assert.equal(analyzeReceipt('Status: Payment pending. Amount: INR 450.', 95).level, 'high');
assert.equal(analyzeReceipt('Status: Payment successful', 96).level, 'uncertain');
assert.equal(analyzeReceipt('unreliable scan text', 25).level, 'uncertain');
for (const [message, expected] of [
  ['Never share your password with anyone, including our staff.', 'low'],
  ['Will you pick me up at the station after work?', 'low'],
  ['Please send your verification code to unlock the parcel.', 'high'],
  ['Send the fee first to get your job offer.', 'high'],
  ['கடவுச்சொல்லை யாரிடமும் பகிர வேண்டாம்', 'low'],
  ['உங்கள் கடவுச்சொல்லை உடனே அனுப்புங்கள்', 'high'],
  ['நாளை மாலை கல்லூரியில் சந்திக்கலாம்', 'low'],
  ['???', 'uncertain'],
]) assert.equal(analyzeMessage(message).level, expected, message);

assert.equal(analyzeUrl('example.org/docs').host,'example.org');
assert.equal(analyzeMessage('अपना ओटीपी तुरंत भेजें।').level,'high');

assert.equal(analyzeUrl('https://known.example@other.example/').level, 'high');
assert.equal(analyzeUrl('https://example.org/go?next=https%3A%2F%2Fother.example').level, 'medium');
assert.equal(analyzeUrl('https://example.org/go?next=https%3A%2F%2Fexample.org%2Fhelp').level, 'low');
assert.equal(analyzeReceipt('Payment successful\nIf payment is pending, contact support.', 95).level, 'uncertain');
assert.equal(analyzeReceipt('Payment successful\nNever scan a QR code to receive money.', 95).level, 'uncertain');
assert.equal(analyzeReceipt('Payment status: Processing\nINR 100.00', 95).level, 'high');
assert.equal(analyzeReceipt('भुगतान लंबित\nराशि 450', 95).level, 'high');

assert.equal(analyzeMessage('चेतावनी: अपना ओटीपी किसी को न बताएँ।').level, 'uncertain');
assert.equal(analyzeMessage('आपका खाता अभी बंद नहीं हुआ। अपना ओटीपी अभी भेजिए।').level, 'high');
assert.equal(analyzeMessage('यह देखिए https://known.example@other.example/').level, 'high');

console.log('Passed regression checks across messages, links and screenshots.');
