import test from 'node:test'; import a from 'node:assert/strict'; import { lerAcesso as l } from './api.mjs';
const u = 'https://x.supabase.co/auth/v1/verify?token=abc123&type=magiclink&redirect_to=http://localhost:3000';
test('código, link e link do Outlook', () => { a.deepEqual(l(' 123 456 '), { token: '123456' }); a.deepEqual(l(u), { type: 'email', token_hash: 'abc123' }); a.deepEqual(l('https://nam12.safelinks.protection.outlook.com/?url=' + encodeURIComponent(u) + '&data=1'), { type: 'email', token_hash: 'abc123' }); });
test('texto estranho é recusado', () => { for (const t of ['oi', '', '999', 'https://exemplo.com']) a.equal(l(t), null); });
