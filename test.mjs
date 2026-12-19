import assert from 'node:assert/strict';
import {analyzeMessage, analyzeUrl, analyzeReceipt} from './analysis.mjs';

assert.equal(analyzeMessage('x').level, 'uncertain');
assert.equal(analyzeMessage('Act now or your bank account will be blocked. Send your OTP immediately to verify your account.').level, 'high');
assert.equal(analyzeMessage('அவசரம்! உங்கள் வங்கி கணக்கு முடக்கப்படும். உங்கள் OTP எண்ணை உடனே அனுப்புங்கள்.').level, 'high');
assert.notEqual(analyzeMessage('Library hours are changing on Monday. Please bring your notes to class.').level, 'high');
assert.equal(analyzeUrl('https://example.org/events').level, 'uncertain');
assert.equal(analyzeUrl('http://parcel.example/claim/refund').level, 'high');
assert.throws(() => analyzeUrl('javascript:alert(1)'), /HTTP or HTTPS/);
assert.equal(analyzeReceipt('Status: Payment pending. Amount: INR 450.', 95).level, 'high');
assert.equal(analyzeReceipt('Status: Payment successful', 96).level, 'uncertain');
assert.equal(analyzeReceipt('unreliable scan text', 25).level, 'uncertain');
console.log('Passed ten English, Tamil, passive URL, and receipt checks.');
