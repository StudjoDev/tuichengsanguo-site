// A score postcard, not an authentication token. No identity or device data.
export function encode(score) {
  if (!Number.isInteger(score) || score < 0 || score > 100) throw RangeError('score');
  return 'SHU-' + String(score).padStart(3,'0') + '-' + ((score*19+7)%31).toString(32).toUpperCase();
}
export function decode(input) {
  const code = input.trim().toUpperCase();
  const n = Number(code.slice(4,7));
  return /^SHU-\d{3}-[0-9A-U]$/.test(code) && n<=100 && encode(n)===code ? n : null;
}
