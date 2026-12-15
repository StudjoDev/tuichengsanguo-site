import assert from 'node:assert/strict';
import {encode,decode} from '../duel/code.mjs';
for(let i=0;i<=100;i++) {
 const c=encode(i);
 assert.equal(decode(' '+c.toLowerCase()+' '),i);
 assert.equal(decode(c.slice(0,-1)+(c.endsWith('0')?'1':'0')),null);
}
for(const n of [NaN,-1,5.1,Infinity,101]) assert.throws(()=>encode(n));
for(const s of ['','SHU-101-1','<script>','SHU-0','SHU-001-!','SHU-001-Q?']) assert.equal(decode(s),null);
console.log('All 101 scores, bad checksums, bounds and bad formats passed');
