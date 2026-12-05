(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskData = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const DAY = 864e5;
  const utcDay = (t) => Math.floor(t / DAY) * DAY;
  const isoDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + 'T00:00:00Z') : NaN;
  function fundingWindow(rows, fetchedThrough, now = Date.now()) {
    const currentStart = utcDay(now) - 6 * DAY, previousStart = currentStart - 7 * DAY;
    const through = Date.parse(fetchedThrough);
    const usable = Array.isArray(rows) && Number.isFinite(through) && utcDay(through) >= utcDay(now) - DAY && through <= now;
    const dated = Array.isArray(rows) ? rows.map(row => ({ row, t: isoDay(row.d) })).filter(x => Number.isFinite(x.t) && x.t <= utcDay(now)) : [];
    const current = dated.filter(x => x.t >= currentStart).map(x => x.row);
    const prior = dated.filter(x => x.t >= previousStart && x.t < currentStart).map(x => x.row);
    const priorTotal = prior.reduce((sum, row) => sum + (Number.isFinite(row.a) ? row.a : 0), 0);
    const total = current.reduce((sum, row) => sum + (Number.isFinite(row.a) ? row.a : 0), 0);
    // A feed pulled yesterday covers an incomplete current window, so do not claim a full-window comparison.
    const delta = usable && utcDay(through) === utcDay(now) && priorTotal > 0 ? (total / priorTotal - 1) * 100 : null;
    return { current, prior, total, priorTotal, through, usable, delta };
  }
  function status(previous, expected, actual, options = {}, now = Date.now()) {
    const lastSuccess = actual > 0 ? now : previous?.lastSuccess ?? null;
    const sourceAt = actual > 0 ? options.sourceAt ?? null : previous?.sourceAt ?? null;
    return { expected, actual, lastSuccess, sourceAt, maxAge: options.maxAge ?? previous?.maxAge ?? 15 * 60e3, reason: options.reason || '' };
  }
  function describe(state, ago, now = Date.now()) {
    if (!state) return 'Waiting for first check';
    if (!state.actual) return state.lastSuccess == null ? 'Unavailable' : 'Unavailable now · last success ' + ago(state.lastSuccess);
    const t = state.sourceAt ?? state.lastSuccess;
    const partial = state.actual < state.expected;
    if (now - t > state.maxAge) return (partial ? 'Partial · ' : '') + 'Stale · as of ' + ago(t);
    return (partial ? 'Partial ' + state.actual + '/' + state.expected + ' · ' : '') + (state.sourceAt != null ? 'As of ' : 'Checked ') + ago(t);
  }
  function hiringGroups(items) {
    const opened = [], speculative = [];
    for (const item of items || []) {
      const confirmed = (item.roles || []).filter(r => r?.verified === true && typeof r.url === 'string' && /^https:\/\//.test(r.url) && r.title);
      if (confirmed.length) opened.push({ ...item, roles: confirmed });
      else speculative.push({ ...item, roles: [] });
    }
    return { opened, speculative };
  }
  return { fundingWindow, status, describe, hiringGroups };
});
