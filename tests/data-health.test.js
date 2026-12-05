'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fundingWindow, status, describe, hiringGroups } = require('../data-health');
const now = Date.parse('2026-12-05T13:00:00Z');
const rows = [
  { d: '2026-11-28', a: 10 },
  { d: '2026-11-29', a: 20 },
  { d: '2026-12-05', a: 0 },
  { d: '2026-12-06', a: 100 },
  { d: 'bad-date', a: 200 }
];
test('old coverage never reports -100 percent; distinguishes unavailable and real zero', () => {
  for (const asOf of [null, '2026-11-30', 'n/a']) {
    const w = fundingWindow(rows, asOf, now);
    assert.equal(w.usable, false); assert.equal(w.delta, null);
  }
  assert.equal(fundingWindow(rows, '2026-12-04', now).delta, null);
  const fresh = fundingWindow(rows, '2026-12-05', now);
  assert.equal(fresh.usable, true); assert.deepEqual(fresh.current, rows.slice(1,3));
  assert.equal(fresh.delta, 100);
  const zero = fundingWindow([rows[0]], '2026-12-05', now);
  assert.equal(zero.usable, true); assert.equal(zero.total, 0); assert.equal(zero.delta, -100);
});
test('unavailable, partial and stale cannot advance a freshness badge spuriously', () => {
  const age = x => String(x);
  assert.equal(describe(null, age, now), 'Waiting for first check');
  assert.equal(describe(status(null, 2, 0, {}, now), age, now), 'Unavailable');
  const available = status(null, 2, 1, {sourceAt: now - 1000}, now);
  assert.equal(describe(available, age, now), 'Partial 1/2 · As of ' + (now - 1000));
  const failed = status(available, 2, 0, {}, now + 100);
  assert.equal(failed.lastSuccess, now);
  assert.equal(describe(failed, age, now + 100), 'Unavailable now · last success ' + now);
  assert.match(describe(available, age, now + 3600000), /Partial · Stale/);
});
test('verified roles require explicit verification and an HTTPS URL', () => {
  const x = hiringGroups([{company:'A', roles:[{title:'BD',url:'https://example.com/a'}]},
    {company:'B', roles:[{title:'PM',url:'https://example.com/b',verified:true}]},
    {company:'C', roles:[{title:'Risk',url:'javascript:alert(1)',verified:true}]}]);
  assert.deepEqual(x.opened.map(c=>c.company), ['B']);
  assert.deepEqual(x.speculative.map(c=>c.company), ['A','C']);
});
test('rolling funding windows retain known deals without suggesting stale coverage is complete', () => {
  const batch = [{d:'2026-06-05',a:1},{d:'2026-11-05',a:5},{d:'2026-11-06',a:6},{d:'2026-12-06',a:999}];
  const short = fundingWindow(batch, null, now, '30d'), long = fundingWindow(batch, null, now, '6m');
  assert.deepEqual(short.current, [batch[2]]);
  assert.equal(short.usable,false);
  assert.equal(short.delta,null);
  assert.equal(long.total,12);
  assert.equal(new Date(fundingWindow([], null, Date.parse('2026-08-31'), '6m').start).toISOString().slice(0,10), '2026-02-28');
});
test('hiring results expire, deduplicate and do not infer hiring from funding', () => {
  const { hiringWatch } = require('../data-health');
  const role = {company:'Demo', title:'BD', url:'https://demo.com/bd', verified:true, checkedAt:'2026-12-05'};
  const x = hiringWatch([role, {...role,url:role.url+'/',checkedAt:'2026-12-01'}, {...role,url:'https://demo.com/future',checkedAt:'2026-12-06'}],
    [{company:'Funded', raise:'$1M'},{company:'Old',roles:[{...role,url:'https://demo.com/old',checkedAt:'2026-11-28'}]}], now);
  assert.deepEqual(x.current.map(x=>x.url), [role.url]);
  assert.deepEqual(x.previous.map(x=>x.company), ['Old']);
  assert.deepEqual(x.leads.map(x=>x.company), ['Funded']);
});
