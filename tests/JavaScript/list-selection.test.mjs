import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {test} from 'node:test';

// Marked rows belong to the conditions they were seen under: another filter, search, saved view or kind of list drops
// them before the new rows are asked for; a page or a sort does not.
const source = readFileSync(resolve(import.meta.dirname, '../../resources/js/sf-runtime-bridge.js'), 'utf8');
const from = source.indexOf('const larenaKeepsSelection = ');
const to = source.indexOf('\n  };\n', from) + 6;
assert.ok(from >= 0 && to > from);
assert.ok(source.includes('raise: larenaKeepsSelection(view, async function (intent'), 'the list\'s port goes through it');
const document = {querySelector: () => ({dataset: {larenaSelectionStale: 'Отметьте записи заново.'}})};
const keeps = new Function('document', `${source.slice(from, to)} return larenaKeepsSelection;`)(document);

function list({clears = true} = {}) {
    const log = [];
    const waiting = [];
    let select = null;
    const view = {
        query: {search: '', filters: {}, page: 1}, layoutKind: 'table',
        pagination: {actionForAll: false, setActionForAll(on) { this.actionForAll = on; }},
        addEventListener(type, listener) { if (type === 'sf-view-table-select') select = listener; },
        ...(clears ? {clearSelection() { log.push('clear'); select({detail: {ids: []}}); }} : {}),
    };
    const raise = keeps(view, (intent) => { log.push(intent); return new Promise((done) => waiting.push(done)); });
    const ask = (patch) => { view.query = {...view.query, ...patch}; return raise('query.change', {query: view.query}); };
    return {view, log, ask, raise, mark: (...ids) => select({detail: {ids}}), answer: (at = 0, records = undefined) => waiting.splice(at, 1)[0]({answer: 'applied', data: {records}})};
}
const shown = async (own) => { const first = own.ask({}); own.answer(); await first; own.log.length = 0; };

test('another filter, search, saved view or kind of list drops the marks before the rows are asked for', async () => {
    for (const change of [{filters: {state: 'draft'}}, {search: 'о компании'}, {saved_filter: 'mine'}, {saved_view_id: 'mine'}, 'cards']) {
        const own = list();
        await shown(own);
        own.mark('a', 'b');
        own.view.pagination.actionForAll = true;
        if (change === 'cards') own.view.layoutKind = 'cards';
        const asked = own.ask(change === 'cards' ? {} : change);
        assert.deepEqual(own.log, ['clear', 'query.change'], JSON.stringify(change));
        assert.equal(own.view.pagination.actionForAll, false, '«all under the filter» goes with them');
        own.answer();
        await asked;
    }
});

test('a page and a sort keep the marks, and so do the same conditions written another way', async () => {
    const own = list();
    own.view.query.filters = {a: 1, b: 2};
    await shown(own);
    own.mark('a');
    for (const patch of [{page: 2}, {sort: [{key: 'title'}]}, {filters: {b: 2, a: 1}}, {search: undefined}]) {
        const asked = own.ask(patch);
        own.answer();
        await asked;
    }
    assert.ok(!own.log.includes('clear'));
});

test('a whole page ticked: rows nobody marked take the marks away, the same rows keep them', async () => {
    const rows = (...ids) => ids.map((id) => ({id}));
    const own = list();
    await shown(own);
    own.view.records = rows('a', 'b');
    for (const [marks, patch, coming, dropped] of [[['a', 'b'], {page: 2}, rows('c', 'd'), 1], [['a', 'b'], {per_page: 50}, rows('a', 'b', 'c'), 1],
        [['a', 'b'], {}, rows('b', 'a'), 0], [['a'], {page: 1}, rows('c', 'd'), 0]]) {
        own.log.length = 0;
        own.mark(...marks);
        const asked = own.ask(patch);
        own.answer(0, coming);
        await asked;
        assert.equal(own.log.filter((one) => one === 'clear').length, dropped, JSON.stringify([marks, patch]));
    }
});

test('the person\'s own saved filter the host opened the list with is no change', async () => {
    const own = list();
    await shown(own);
    own.view.query = {...own.view.query, saved_filter: 'mine', filters: {state: 'draft'}};
    own.mark('a');
    const asked = own.ask({page: 2});
    own.answer();
    await asked;
    assert.ok(!own.log.includes('clear'));
});

test('rows ticked while the old ones were still on screen are dropped when the new ones come', async () => {
    const own = list();
    await shown(own);
    const first = own.ask({search: 'a'});
    own.mark('old');
    const second = own.ask({page: 2});
    own.answer(0);
    await first;
    assert.equal(own.log.filter((one) => one === 'clear').length, 1, 'an answer that is no longer awaited changes nothing');
    own.answer(0);
    await second;
    assert.equal(own.log.filter((one) => one === 'clear').length, 2);
});

test('opening a saved view drops the marks', () => {
    const own = list();
    void own.raise('view.open', {key: 'mine'});
    assert.deepEqual(own.log, ['clear', 'view.open']);
});

test('a data view that cannot drop its marks applies nothing to them until they are taken anew', async () => {
    const own = list({clears: false});
    await shown(own);
    own.mark('a');
    void own.ask({search: 'b'});
    assert.deepEqual(await own.raise('bulk.apply_selected', {}), {answer: 'refused', reason: 'selection-stale', message: 'Отметьте записи заново.'});
    assert.deepEqual(own.log, ['query.change']);
    own.mark();
    own.mark('c');
    void own.raise('bulk.apply_selected', {});
    assert.equal(own.log.at(-1), 'bulk.apply_selected');
});

test('«all under the filter» ends when a row on screen is taken off, and stays while every one is ticked', async () => {
    const own = list();
    await shown(own);
    own.view.records = [{id: 'a'}, {id: 2}];
    own.view.pagination.actionForAll = true;
    own.mark('a', '2');
    assert.equal(own.view.pagination.actionForAll, true);
    own.mark('a');
    assert.equal(own.view.pagination.actionForAll, false);
    own.view.pagination.actionForAll = true;
    own.mark();
    assert.equal(own.view.pagination.actionForAll, false);
});

test('a board drops its own marks; a calendar that cannot applies nothing to them', async () => {
    const board = list();
    await shown(board);
    Object.assign(board.view, {layoutKind: 'board', selection: ['a'], board: {clearSelection() { board.view.selection = []; board.log.push('board'); }}});
    void board.ask({search: 'a'});
    assert.deepEqual(board.log, ['clear', 'board', 'query.change']);
    void board.raise('bulk.apply_selected', {});
    assert.equal(board.log.at(-1), 'bulk.apply_selected');

    const calendar = list();
    await shown(calendar);
    Object.assign(calendar.view, {layoutKind: 'calendar', selection: ['a']});
    void calendar.ask({search: 'a'});
    assert.equal((await calendar.raise('bulk.apply_selected', {})).reason, 'selection-stale');
});
