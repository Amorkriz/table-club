const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {library,formats,link,draw,range,matches}=require('../dist/games.js');
const game=id=>library.find(g=>g.id===id);
const valid=n=>library.filter(g=>matches(g,n,''));
test('every game has complete bilingual catalog data, an image, and a unique route',()=>{
  assert.equal(new Set(library.map(g=>g.id)).size,library.length);
  assert.equal(new Set(library.map(linkFor)).size,library.length);
  function linkFor(g) {return link(g)}
  for (const g of library){
    for(const pair of [g.title,g.type,g.hook]) assert.ok(pair.length===2 && pair.every(Boolean));
    assert.ok(g.languages.includes('zh'));
    assert.ok(formats[g.invite]);
    assert.ok(fs.statSync(path.join(__dirname,'../dist/assets',g.image)).size>0);
    assert.equal(link(g),'https://cogniflux.me/'+g.slug+'/');
    assert.deepEqual([...new Set(g.players)].sort((a,b)=>a-b),g.players);
  }
});
test('special player counts are explicit; groups need not be consecutive',()=>{
  assert.equal(range(game('ninja').players),'2 / 4–11');
  assert.ok(valid(2).includes(game('ninja')));
  assert.ok(!valid(3).includes(game('ninja')));
  assert.ok(valid(8).includes(game('tide')));
  assert.ok(!valid(8).includes(game('wonders')));
  assert.ok(valid(6).includes(game('rummy')));
  assert.ok(!valid(6).includes(game('splendor')));
  assert.ok(!matches(game('ninja'),8,game('incan').type[1]));
});
test('every equal-width random interval resolves to one distinct candidate, including a future seventh game',()=>{
  assert.equal(draw([]),null);
  for(const options of [library,valid(3),valid(6),valid(8),valid(11),[...library,{id:'next'}]]){
    const bins=new Map(options.map(g=>[g,0]));
    for(let k=0;k<options.length*100;k++){
      const r=draw(options,()=>(k+.5)/(options.length*100));
      assert.ok(r.face>=1 && r.face<=6);
      bins.set(r.game,bins.get(r.game)+1);
    }
    assert.ok([...bins.values()].every(value=>value===100));
  }
});
test('invite URLs preserve leading zeros, validate formats and follow the correct client',()=>{
  assert.equal(link(game('incan'),'0023'),'https://cogniflux.me/incan-gold/?room=0023');
  assert.equal(link(game('rummy'),'000123'),'https://cogniflux.me/rummy/?room=000123');
  assert.equal(link(game('tide'),' abc23456 '),'https://cogniflux.me/tide-room/#ABC23456');
  for (const id of ['ninja','wonders','splendor']){
    assert.equal(link(game(id),' abc234 '),'https://cogniflux.me/'+id+'/?room=ABC234');
    for(const bad of ['','IOABC2','00ABCD','1ABCDE','ABC22','ABC7777','A&BC22','##ABCD']) assert.equal(link(game(id),bad),null);
  }
  assert.equal(link(game('incan'),'ABC2'),null);
  assert.equal(link(game('rummy'),'12345'),null);
  assert.equal(link(game('tide'),'ABCD11IO'),null);
});

test('all six games accept the chosen language on launch and with an invite',()=>{
  const codes={ninja:'ABC234',incan:'0023',tide:'ABC23456',rummy:'000123',wonders:'ABC234',splendor:'ABC234'};
  for (const [id,code] of Object.entries(codes)) {
    const g=game(id);
    for(const lang of ['zh','en']){
      const base=link(g);
      assert.equal(link(g,undefined,lang),base+'?lang='+lang);
      const invite=new URL(link(g,code,lang));
      assert.equal(invite.searchParams.get('lang'),lang);
      invite.searchParams.delete('lang');
      assert.equal(invite.href,link(g,code));
    }
    assert.equal(link(g,code,'fr'),link(g,code));
  }
});
