export function urlFeatures(raw) {
  const url = new URL(raw.trim());
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Enter an HTTP or HTTPS link with a hostname.');
  }
  const host = url.hostname;
  const parts = host.split('.');
  return [
    Number(url.protocol === 'http:'),
    Number(Boolean(url.username || url.password)),
    Number(/^\d+\.\d+\.\d+\.\d+$|^\[/.test(host)),
    Number(/(^|\.)xn--/.test(host)),
    Number(/^(bit\.ly|t\.co|tinyurl\.com|is\.gd)$/.test(host)),
    Number(parts.length > 4),
    Number(/verify|password|otp|kyc|unlock|refund|claim/i.test(url.pathname)),
  ];
}
