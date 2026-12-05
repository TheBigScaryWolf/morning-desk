const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('dashboard renders partial, stale and independent fixture feeds without runtime exceptions',async()=>{
const fixed=Date.parse('2026-12-05T13:00:00Z');
class FDate extends Date { constructor(...a){super(...(a.length?a:[fixed]));}static now(){return fixed;} }
class El{
 constructor(id='',parent=null){this.id=id;this.parent=parent;this.children=[];this.attrs={};this.style={};this.className='';this._text='';this.nodeType=1;this.clientWidth=420;this.classList={toggle(){},add(){}};this.events={};}
 set textContent(t){this._text=t;this.children=[];}
 get textContent(){return String(this._text)+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 append(...c){this.children.push(...c.filter(x=>x!=null));}
 insertBefore(n,b){this.children.splice(Math.max(0,this.children.indexOf(b)),0,n);}
 replaceChildren(...c){this._text='';this.children=c.map(x=>x==null?String(x):x);}
 addEventListener(n,f){this.events[n]=f;}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 focus(){}
 closest(){return this.parent??this;}
 querySelector(q){let m=q.match(/data-feed-state="([^"]+)/);if(m)return this.children.find(x=>x?.attrs?.['data-feed-state']===m[1])??null; return null;}
 querySelectorAll(){return[];}
}
const repo=require('node:path').resolve(__dirname, '..')+'/', page=fs.readFileSync(repo+'index.html','utf8');
const els=new Map([...page.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new El(id)]));
const doc={getElementById:id=>els.get(id),createElement:()=>new El(),createElementNS:()=>new El(),createTextNode:t=>String(t)};
const hits=[], errs=[];
const ctx={document:doc,console:{warn:(...x)=>errs.push(x),log:()=>{}},
 Date:FDate,URL,AbortController,location:{protocol:'https:'},clearTimeout(){},setTimeout(){},setInterval(){},
 localStorage:{getItem(){return null;},setItem(){}},addEventListener(){},requestAnimationFrame:f=>f(),
 fetch:async raw=>{
 const u=new URL(raw,'https://fixture.local/'); hits.push(u.pathname);
 function p(d){return {ok:true,json:async()=>d};}
 if(u.pathname==='/funding-history.json')return p({meta:{updatedAt:'2026-11-30'},rows:[{d:'2026-11-24',a:100,n:'Sample'}]});
 if(u.pathname.endsWith('/intel.json'))return p(JSON.parse(fs.readFileSync(repo+'intel.json')));
 if(u.pathname.endsWith('/simple/price'))return p({bitcoin:{usd:50000,usd_24h_change:0}});
 if(u.pathname.endsWith('/global'))return p({data:{total_market_cap:{usd:1000000000},market_cap_percentage:{btc:60},market_cap_change_percentage_24h_usd:0}});
 if(u.pathname.endsWith('/categories'))return p([{id:'layer-1',name:'Layer 1',market_cap:100,market_cap_change_24h:0}]);
 if(u.host==='api.alternative.me')return p({data:[{value:'8',value_classification:'Extreme fear',timestamp:String(Date.parse('2026-12-05')/1000)}]});
 if(u.host==='stablecoins.llama.fi'&&u.pathname.endsWith('/all'))return p([{date:String(Date.parse('2026-12-05')/1000),totalCirculatingUSD:{peggedUSD:25000000}}]);
 if(u.host==='www.okx.com')return p({data:[{oiUsd:'123456789'}]});
 if(u.host==='www.tftc.io')return p({days:[{date:'2026-12-04',netFlowUsd:0},{date:'2026-12-05',netFlowUsd:null}]});
 if(u.host==='api.binance.com'&&u.pathname.endsWith('/ticker/24hr'))return p([{symbol:'BTCUSDT',quoteVolume:'20',openPrice:'40000',lastPrice:'50000'}]);
 return {ok:false,status:403};
 }};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['intel.js','data-health.js','hiring-watch.js']) vm.runInContext(fs.readFileSync(repo+f,'utf8'),ctx);
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
await new Promise(setImmediate);await new Promise(setImmediate);
const read=id=>els.get(id).textContent;
assert.match(read('live-at'),/Partial/);
assert.match(read('k-oi'),/Partial 1\/4/);
assert.match(read('fund-sum'),/partial coverage/);
assert.match(read('fund-body'),/Sample/);
assert.match(read('hire-body'),/Wormhole Labs/);
assert.doesNotMatch(read('hire-body'),/null$/);
assert.doesNotMatch(read('hire-body'),/Cournot Protocol/);
els.get('hire-tabs').children[1].events.click();
assert.match(read('hire-body'),/Cournot Protocol/);
assert.doesNotMatch(read('hire-body'),/Wormhole Labs/);
els.get('fund-weeks').children[0].events.click();
assert.match(read('fund-sum'),/coverage stale/);
assert.match(read('fund-body'),/does not mean none happened/);
assert.ok(page.indexOf('id="markets"') < page.indexOf('id="movers"'));
assert.ok(page.indexOf('id="movers"') < page.indexOf('id="funding"'));
assert.ok(page.indexOf('id="funding"') < page.indexOf('id="hiring"'));
assert.match(read('sec-body'),/Layer 1/);
assert.match(read('etf-btc-stats'),/4 Dec/);
assert.match(read('etf-btc-stats'),/\$0\.00/);
const before=hits.filter(p=>p.endsWith('/categories')).length;
els.get('refresh').events.click();
await new Promise(setImmediate);
assert.equal(hits.filter(p=>p.endsWith('/categories')).length,before+1);
assert.deepEqual(errs.filter(x=>x.some(y=>y?.name==='TypeError'||y?.name==='ReferenceError')),[]);
});
