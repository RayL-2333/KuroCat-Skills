// node skills/cream-flight/rules.test.cjs
const assert = require('node:assert/strict');
const R=require('./skill.js');
// Keep coverage of the v1.0.0 rules used in a mixed-version room.
const start=R.fresh(1,0,[1,2],1);
assert.equal(R.apply(start,1,-1,6),null);
assert.equal(R.apply(start,0,-1,7),null);
assert.equal(R.apply(start,0,-1,4).p,1);
const six=R.apply(start,0,-1,6);
assert.equal(R.apply(six,0,-1,6),null);
assert.equal(R.apply(six,0,4),null);
assert.equal(R.apply(six,0,0).b[0],0);
assert.equal(R.apply(six,0,0).p,0);
assert.equal(R.apply(R.apply(start,0,-1,5),0,1).p,1);
assert.deepEqual(R.route(1,3),[2,3,4,8]);
assert.deepEqual(R.route(15,1),[16,28]);
assert.deepEqual(R.route(11,1),[12,16,28]);
assert.deepEqual(R.route(56,4),[57,58,57,56]);
assert.deepEqual(R.route(53,5),[54,55,56,57,58]);
const capture={...start,b:[5,-1,-1,-1,33,33,28,43]};
const land=(s,d)=>R.apply(R.apply(s,0,-1,d),0,0);
assert.deepEqual(land(capture,2).b,[-1,-1,-1,-1,-1,-1,28,43]);
assert.equal(land(capture,3).b[0],6);
assert.deepEqual(land({...capture,shield:[0,1]},2).b,capture.b);
assert.equal(land({...capture,shield:[0,1]},2).shield[1],0);
assert.equal(R.victims(capture,0,53).length,0);
assert.deepEqual(land({...capture,b:[5,-1,-1,-1,33,-1,28,43]},2).b,[7,-1,-1,-1,-1,-1,28,43]);
const triple=R.apply({...capture,six:2},0,-1,6);
assert.equal(triple.p,1);
assert.equal(triple.fx,3);
assert.equal(triple.b[0],-1);
const shield=R.apply(start,0,-2,0);
assert.equal(shield.shield[0],1);
assert.equal(R.apply(shield,0,-2,0),null);
const ticket=R.apply(R.fresh(1,0,[2,2],1),0,-2,0);
assert.equal(land(ticket,1).b[0],0);
assert.equal(R.apply(R.fresh(1,0,[3,3]),0,-8,0).d,6);
assert.equal(R.apply(R.fresh(1,0,[3,3]),0,-9,0),null);
const flying={...start,b:[0,-1,-1,-1,-1,-1,-1,-1]};
assert.equal(land({...flying,hand:[0,0]},1).gift,1);
const wind=R.apply({...flying,hand:[4,0]},0,-2,0);
assert.equal(land(wind,1).b[0],3);
assert.equal(R.valid({...start,b:[0]}),false);
assert.equal(R.valid({...start,p:-1}),false);
assert.equal(R.valid({...start,w:0}),false);
assert.equal(R.valid({...start,d:3,r:3}),false);
let seed=149, max=0, size=0;
for (let n=0;n<1000;n++) {
  const v=n%5===0?1:2, cap=v===1?4:9;
  let s=R.fresh(n+1,n%2,[1+n%cap,1+(n+1)%cap],v,R.tiles.map((_,i)=>1+(i+n)%cap));
  while(s.w===-1) {
    seed=seed*16807%2147483647;
    const [a,slot,target]=R.bot(s);
    const next=R.apply(s,R.actor(s),a,1+seed%6,1+(seed>>6)%cap,slot,target);
    assert.ok(R.valid(next),JSON.stringify({s,a,slot,target,next}));
    assert.equal(next.n,s.n+1);
    assert.ok(next.n<3000);
    size=Math.max(size,Buffer.byteLength(JSON.stringify({t:'state',...next})));
    s=next;
  }
  assert.equal(R.finished(s,s.w),4);
  assert.equal(R.apply(s,s.p,-1,5),null);
  max=Math.max(max,s.count);
}
assert.ok(size<4096);
console.log('1000 simulated matches OK, maximum rolls',max,'maximum state bytes',size);
