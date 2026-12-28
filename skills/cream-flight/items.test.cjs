// node --test skills/cream-flight/items.test.cjs
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('./skill.js');
function game(card,b=[0,5,-1,-1,33,33,-1,-1],spare=0) {
  return {...R.fresh(42,0,[card,0]),b,spare:[spare,0]};
}
const use=(s,target,slot=0)=>R.apply(s,s.p,-2,0,1,slot,target);
const fly=(s,die,i,card=1)=>R.apply(R.apply({...s,drops:Array(12).fill(card)},s.p,-1,die),s.p,i,0,card);
test('气泡上看见的道具就是捡到的道具，刷新用房主抽取的下一件，飞机占格时隐藏',()=>{
  const old=game(0);
  old.drops=[8,2,1,3,5,9,2,6,4,7,1,8];
  const result=R.apply(R.apply(old,0,-1,1),0,0,0,4);
  assert.equal(result.gift,8);
  assert.equal(result.hand[0],8);
  assert.equal(result.drops[0],4);
  assert.equal(old.drops[0],8);
  assert.equal(R.bubble(result,2),0);
  assert.equal(R.bubble({...result,b:[3,5,-1,-1,33,33,-1,-1]},2),4);
  assert.equal(R.valid({...result,drops:[4,2]}),false);
  assert.equal(R.valid({...result,drops:Array(12).fill(10)}),false);
});
test('空位先放第一格，已有一件时自动放进第二格',()=>{
  const first=fly(game(0),1,0,9);
  assert.equal(first.hand[0],9);
  const old=game(3);
  const second=fly(old,1,0,8);
  assert.equal(second.hand[0],3);
  assert.equal(second.spare[0],8);
  assert.equal(second.pick,0);
  assert.equal(old.spare[0],0);
  assert.ok(R.valid(second));
});
test('满包时暂停，只有捡到的人可以换一格或放弃，恢复原本该走的一方',()=>{
  const full=fly(game(3,undefined,2),1,0,9);
  assert.equal(full.pick,9);
  assert.equal(full.p,1);
  assert.equal(R.actor(full),0);
  assert.ok(R.valid(full));
  assert.equal(R.apply(full,1,-1,6),null);
  assert.equal(R.apply(full,0,-1,1),null);
  assert.equal(R.apply(full,1,-9,0,1,1),null);
  assert.equal(R.apply(full,0,-9,0,1,3),null);
  for(const [slot,expected] of [[0,[9,2]],[1,[3,9]],[2,[3,2]]]){
    const next=R.apply(full,0,-9,0,1,slot);
    assert.deepEqual([next.hand[0],next.spare[0]],expected);
    assert.equal(next.pick,0);
    assert.equal(next.p,1);
    assert.equal(next.count,1);
    assert.equal(next.n,full.n+1);
    assert.equal(R.apply(next,0,-9,0,1,slot),null);
    assert.ok(R.valid(next));
  }
});
test('掷六后满包结算一次，仍由同一玩家连掷',()=>{
  const s=fly(game(3,[9,-1,-1,-1,-1,-1,-1,-1],2),6,0,4);
  assert.equal(s.pick,4);
  const next=R.apply(s,0,-9,0,1,2);
  assert.equal(next.p,0); assert.equal(next.six,1);
  assert.equal(R.apply(next,0,-1,6).six,2);
});
test('第二格顺风翼只给选中的在途飞机，不能跨队放道具或一掷用两件',()=>{
  const s=game(1,[0,5,-1,-1,33,35,-1,-1],4);
  const a=use(s,1,1);
  assert.deepEqual([a.hand[0],a.spare[0]],[1,0]);
  assert.equal(use(a,0),null);
  assert.equal(use(s,4,1),null);
  assert.equal(use(s,2,1),null);
  const rolled=R.apply(a,0,-1,2);
  assert.deepEqual(R.choices(rolled),[1]);
  assert.equal(R.apply(rolled,0,0),null);
  assert.equal(R.apply(rolled,0,1).b[1],9);
  assert.equal(fly(use(game(4),1),2,1).b[1],5); // 原路障仍会让顺风翼折返
});
test('起飞券锁定停机坪编号，如意骰能从第二格选择点数',()=>{
  const b=game(2,undefined,3);
  assert.equal(use(b,1),null);
  const r=R.apply(use(b,2),0,-1,1);
  assert.deepEqual(R.choices(r),[2]);
  assert.equal(R.apply(r,0,2).b[2],0);
  const die=R.apply(b,0,-7,0,1,1);
  assert.equal(die.d,5);assert.equal(die.spare[0],0);assert.equal(die.hand[0],2);
});
test('泡泡盾只保护选中的飞机，应挡一次撞击，未保护的飞机照常返航',()=>{
  const s=game(1,[7,11,-1,-1,32,36,-1,-1]);
  const shield=use(s,0);
  assert.equal(shield.guard[0],1);
  assert.ok(R.valid(shield));
  const turn={...shield,p:1,target:-1,used:0};
  const block=fly(turn,1,4);
  assert.deepEqual(block.b,s.b);
  assert.equal(block.guard[0],0);
  const miss=fly(turn,1,5);
  assert.equal(miss.b[1],-1);
  assert.equal(miss.guard[0],1);
});
test('穿云梭掠过中途叠机，正好落到叠机仍同归',()=>{
  const pass=use(game(5),1);
  assert.equal(fly(pass,4,1).b[1],9);
  assert.deepEqual(fly(pass,2,1).b.slice(4,6),[-1,-1]);
  assert.equal(fly(pass,2,1).b[1],-1);
});
test('刹车伞只在末段使用，点数超出也停在终点，胜利不会再掷',()=>{
  const a=game(6,[56,58,58,58,-1,-1,-1,-1]);
  assert.equal(use(game(6),0),null);
  const end=fly(use(a,0),5,0);
  assert.equal(end.b[0],58);
  assert.equal(end.w,0);
  assert.ok(R.valid(end));
});
test('补给磁铁在普通格拿一件，在问号格也只拿一件，被弹回不补给',()=>{
  const m=use(game(7),0);
  for (const n of [1,2]) {
    const after=fly(m,n,0,8);
    assert.equal(after.gift,8);
    assert.equal(after.hand[0],8);
    assert.equal(after.spare[0],0);
  }
  const blocked=game(7,[0,-1,-1,-1,28,-1,-1,-1]);
  blocked.guard[4]=1;
  assert.equal(fly(use(blocked,0),2,0,5).gift,0);
});
test('逆风扇只影响指定的对方外圈飞机，不触发连跳，遇己方提前停，护盾可挡',()=>{
  const old=game(8,[2,6,-1,-1,35,1,53,58]);
  const pushed=use(old,4);
  assert.equal(pushed.b[4],33);
  assert.equal(old.b[4],35);
  assert.equal(use(old,5).b[5],0);
  assert.equal(use(old,6),null);
  assert.equal(use(old,0),null);
  old.guard[4]=1;
  const popped=use(old,4);
  assert.equal(popped.b[4],35);
  assert.equal(popped.guard[4],0);
  assert.equal(popped.p,0);
});
test('接力棒成功落地后加一次掷骰，6 不叠加，三连 6 照常返航',()=>{
  const baton=use(game(9),0);
  assert.equal(fly(baton,2,0).p,0);
  const afterSix=fly(baton,6,0);
  assert.equal(afterSix.six,1); assert.equal(afterSix.used,0);
  assert.equal(fly(afterSix,1,0).p,1);
  const triple=R.apply({...baton,six:2},0,-1,6);
  assert.equal(triple.fx,3); assert.equal(triple.target,-1);
  assert.equal(triple.p,1);
});
test('拒绝无效目标、越界卡槽、虚假掉落、伪造目标、和不合法同步数据',()=>{
  const old=game(4,undefined,2);
  for (const i of [1.1,9,-1,'1',null,undefined]) assert.equal(use(old,i),null);
  for (const i of [2,0.1,'0',null]) assert.equal(use(old,1,i),null);
  assert.equal(R.apply(old,0,-1,2,10),null);
  for(const fields of [{hand:[10,0]},{spare:[-1,0]},{pick:5},{guard:[1]}, {target:7},{v:3}])
    assert.equal(R.valid({...old,...fields}),false);
});
test('旧版同桌保留四种道具、单格背包和队伍护盾',()=>{
  const classic=R.fresh(1,0,[1,2],1);
  assert.equal(R.apply(classic,0,-2,0).shield[0],1);
  assert.ok(R.valid(classic));
  assert.equal(R.apply(classic,0,-1,1,5),null);
  const withPlane={...classic,b:[0,-1,-1,-1,-1,-1,-1,-1]};
  assert.equal(fly(withPlane,1,0,4).gift,0);
  assert.equal(fly(withPlane,1,0,4).spare[0],0);
});
