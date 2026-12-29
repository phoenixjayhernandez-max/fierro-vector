// node tools/test-stint.mjs : checks Stint Check with made-up laps.
import assert from "node:assert/strict";
import fs from "node:fs";
const src=fs.readFileSync(new URL("../app/app.js",import.meta.url),"utf8"),stintOf=Function(src.match(/function stintOf\(L\)\{[\s\S]*?\n\}/)[0]+";return stintOf")();
const run=(ts,o={})=>{let at=1e9;return ts.map((t,i)=>{at+=t;return{no:i+2,t,ok:true,at,...(o[i]||{})}}).reverse()};
const w=[0,.1,-.08,.05,-.04,.07],flat=n=>Array.from({length:n},(_,i)=>100+w[i%6]);
assert.equal(stintOf(run(flat(7))),null,"7 laps is too few");
assert.equal(stintOf(undefined),null);
assert.equal(stintOf(run(flat(12))).is,"held");
const fade=flat(12).map((t,i)=>t+i*.08),c=Object.fromEntries([7,8,10,11].map(i=>[i,{at_worst:"T12",lost:.4}]));c[1]={at_worst:"T1",lost:.2};
let s=stintOf(run(fade,c));assert.equal(s.is,"faded");assert.deepEqual(s.corner,{n:"T12",late:4,early:0});assert.equal(s.E[0].no,2);assert.equal(s.Z[4].no,13);
assert.equal(stintOf(run(flat(12).map((t,i)=>t-i*.08))).is,"faster");
// Your normal wobble isn't a fade
assert.equal(stintOf(run([100,101.2,99.8,101,100.1,101.3,99.9,101.1,100.3,101.4])).is,"held");
// One late spin or a lap that doesn't count doesn't fake one
let x=flat(12);x[10]=109;assert.equal(stintOf(run(x)).is,"held");
x=flat(12);assert.equal(stintOf(run(x.map((t,i)=>i>8?t+2:t),{9:{ok:false},10:{ok:false},11:{ok:false}})).is,"held");
// A pit stop starts a new stretch: 6 + 6 isn't enough, 4 + 9 uses the 9
x=flat(13);x[6]=135;assert.equal(stintOf(run(x)),null);
x=flat(14);x[4]=135;s=stintOf(run(x));assert.equal(s.laps.length,9);assert.equal(s.laps[0].no,7);
// So does a missing lap or a long wait
let g=run(flat(12)).filter(l=>l.no!==8);assert.equal(stintOf(g),null);
g=run(flat(12)).map(l=>l.no>7?{...l,at:l.at+300}:l);assert.equal(stintOf(g),null);
// Every lap the same, and laps without times or corners (straight from the live feed)
assert.equal(stintOf(run(Array(10).fill(100))).is,"held");
assert.equal(stintOf(run(flat(10)).map(({at,...l})=>l)).is,"held");
console.log("Stint Check rules: all good");
