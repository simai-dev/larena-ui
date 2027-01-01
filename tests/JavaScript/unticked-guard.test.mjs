// A record the person unticked never reaches a bulk action. Stubs only: the stub view repeats the write with the first
// payload and the digest, as sf-view 1.29.1 does.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const whole = readFileSync(new URL('../../resources/js/sf-runtime-bridge.js', import.meta.url), 'utf8');
const from = whole.indexOf('const larenaMarksChanged = ');
const source = whole.slice(from, whole.indexOf('\n  };\n', whole.indexOf('const larenaUnticked = ')) + 6);
assert.ok(from >= 0 && whole.includes('raise: larenaUnticked(view, larenaKeepsSelection(view, '), 'the list\'s port goes through both');
const CHANGED = {answer: 'refused', reason: 'not-confirmed', message: 'The marks have changed. Check them and repeat the action.'};
const guard = new Function(`${source}; return larenaUnticked;`)();
const CONFIRM = {answer: 'refused', reason: 'confirm_required', data: {confirm: {digest: 'd1', summary: 'Удалить навсегда?'}}};
const task = () => new Promise((done) => setTimeout(done, 2));

function page() {
    const listeners = [];
    return {addEventListener: (type, listener) => listeners.push([type, listener]),
        press(path, act, type = 'click') { for (const [one, listener] of listeners) if (one === type) listener({type, composedPath: () => path}); act?.(); }};
}

// `newer`: the view checks the marks itself and its page row has no «all» any more.
function list({kind = 'table', document = page(), newer = false, answer = async (intent, payload) => (payload.confirm ? {answer: 'applied'} : CONFIRM)} = {}) {
    const listeners = {};
    const sent = [];
    const shown = [];
    const marks = new Set();
    const part = {name: 'part', closest: () => view};
    const view = {
        layoutKind: kind, ownerDocument: document, pagination: newer ? null : {actionForAll: false},
        get selection() { return [...marks]; },
        get markedIds() { return ['board', 'calendar'].includes(this.layoutKind) ? [] : [...marks]; },
        addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
    };
    const say = (type, detail, target = part) => (listeners[type] ?? []).forEach((listener) => listener({type, detail, target}));
    const select = (target) => say(`sf-view-${view.layoutKind}-select`, {ids: [...marks]}, target);
    const port = () => guard(view, async (intent, payload, options) => { sent.push([intent, payload.confirm ?? null, payload.record_ids ?? 'all']); return answer(intent, payload, options); });
    const own = {
        view, sent, shown, marks, say, document, part, select, raise: port(), port,
        // The person: pressed inside the list. The view: in a task of its own, no press.
        tick(...ids) { document.press([part], () => { for (const id of ids) { marks.add(id); } select(); }); return task(); },
        untick(...ids) { document.press([part], () => { for (const id of ids) marks.delete(id); select(); }); return task(); },
        viewMarks(...ids) { for (const id of ids) { marks.add(id); select(); } },
        viewClears() { marks.clear(); select(); },
        all() { view.pagination.actionForAll = true; say('sf-pagination-action-for-all-change', {'action-for-all': true}, {}); },
        // 1.29.1, view/index.js _raise and _askConfirm.
        async act({intent = 'bulk.apply_selected', ids = [...marks], question = () => {}, reason = null} = {}) {
            const payload = intent === 'bulk.apply_under_filter' ? {action_id: 'delete', filters: {b: 1, a: 2}, confirmed_total: 60} : {action_id: 'delete', record_ids: ids};
            const before = new Set(marks);
            let last = await own.raise(intent, payload, {signal: null});
            while (last.reason === 'confirm_required') {
                await question();
                if (newer && payload.record_ids && ids.some((id) => before.has(id) && !marks.has(id))) { last = {answer: 'refused', reason: 'not-confirmed'}; break; }
                last = await own.raise(intent, {...payload, confirm: last.data.confirm.digest, ...(reason ? {reason} : {})}, {signal: null});
            }
            if (last.reason === 'not-confirmed') shown.push(last.message ?? 'Действие отменено.');
            return last;
        },
    };
    return own;
}
const confirmed = (own) => own.sent.filter(([, confirm]) => confirm);

for (const kind of ['table', 'cards', 'board', 'calendar']) {
    test(`${kind}: a record unticked before the confirmation stops the action, and the person is told`, async () => {
        for (const reason of [null, 'Дубликат']) {
            const own = list({kind});
            await own.tick('r1', 'r2', 'r3');
            const answer = await own.act({reason, question: () => own.untick('r2')});
            assert.deepEqual(answer, CHANGED);
            assert.deepEqual([confirmed(own).length, own.sent.length, own.shown], [0, 1, [CHANGED.message]]);
            // The same action pressed again goes with what is marked now.
            await own.act();
            assert.deepEqual(own.sent.at(-1), ['bulk.apply_selected', 'd1', ['r1', 'r3']]);
        }
    });
    test(`${kind}: nothing changed, or one more marked, or unticked and ticked again: the action goes as it was`, async () => {
        for (const question of [() => {}, () => own.tick('r9'), async () => { await own.untick('r2'); await own.tick('r2'); }]) {
            var own = list({kind});
            await own.tick('r1', 'r2');
            assert.equal((await own.act({question})).answer, 'applied');
            assert.deepEqual(confirmed(own), [['bulk.apply_selected', 'd1', ['r1', 'r2']]]);
        }
    });
}

test('unticked while the first request is on its way', async () => {
    let own;
    own = list({answer: async (intent, payload) => { if (payload.confirm) return {answer: 'applied'}; await own.untick('r1'); return CONFIRM; }});
    await own.tick('r1', 'r2');
    assert.equal((await own.act()).reason, 'not-confirmed');
    assert.equal(confirmed(own).length, 0);
});

test('a new confirmation in the same window is held to the first press', async () => {
    let asked = 0;
    const own = list({answer: async (intent, payload) => (payload.confirm === 'd2' ? {answer: 'applied'} : {...CONFIRM, data: {confirm: {digest: payload.confirm ? 'd2' : 'd1'}}})});
    await own.tick('r1', 'r2');
    assert.equal((await own.act({question: () => { asked += 1; return asked === 2 ? own.untick('r2') : undefined; }})).reason, 'not-confirmed');
    assert.deepEqual(confirmed(own).map(([, confirm]) => confirm), ['d1']);
});

test('the kind switched under the question, or every mark taken away: nothing goes', async () => {
    for (const change of [(own) => { own.view.layoutKind = 'cards'; }, (own) => own.viewClears()]) {
        const own = list();
        await own.tick('r1');
        assert.equal((await own.act({question: () => change(own)})).reason, 'not-confirmed');
    }
});

test('record.mutate: a row\'s own menu does not look at other marks; its own mark taken off stops it', async () => {
    const own = list();
    await own.tick('r1', 'r2');
    assert.equal((await own.act({intent: 'record.mutate', ids: ['r5'], question: () => own.untick('r1')})).answer, 'applied');
    assert.equal((await own.act({intent: 'record.mutate', ids: ['r2'], question: () => own.untick('r2')})).reason, 'not-confirmed');
});

test('«all»: a record unticked, or «all» ended, before the confirmation', async () => {
    for (const change of [(own) => own.untick('r2'), (own) => { own.view.pagination.actionForAll = false; }]) {
        const own = list();
        await own.tick('r1', 'r2', 'r3');
        own.all();
        assert.equal((await own.act({intent: 'bulk.apply_under_filter', question: () => change(own)})).reason, 'not-confirmed');
        assert.equal(confirmed(own).length, 0);
    }
    const own = list();
    await own.tick('r1', 'r2');
    own.all();
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).answer, 'applied');
});

// 1.29.1: the marks held over a switch are put back with its answer, the one just unticked too, and «all» with them.
for (const kind of ['table', 'cards']) for (const all of [true, false]) {
    test(`${kind}, ${all ? '«all»' : 'marked'}: unticked while the switch is answered and put back by the view: nothing goes until it is marked anew`, async () => {
        const own = list({kind});
        await own.tick('r1', 'r2', 'r3');
        if (all) own.all();
        // The switch there and back: pressed outside the list, which is emptied and marked again.
        own.document.press([{name: 'head'}], () => own.viewClears());
        own.viewMarks('r1', 'r2', 'r3');
        await task();
        await own.untick('r2');
        if (all) own.view.pagination.actionForAll = true;
        own.viewMarks('r2');
        const intent = all ? 'bulk.apply_under_filter' : 'bulk.apply_selected';
        const answer = await own.act({intent});
        assert.deepEqual([answer.answer, answer.reason, own.sent.length], ['refused', 'selection-stale', 0]);
        assert.ok(answer.message);
        if (all) own.all(); else { await own.untick('r2'); await own.tick('r2'); }
        assert.equal((await own.act({intent})).answer, 'applied');
    });
}

test('a switch there and back, a page turned or the same rows read again block nothing', async () => {
    const own = list();
    await own.tick('r1', 'r2');
    own.all();
    for (const path of [[{name: 'head'}], [{name: 'page row'}]]) {
        own.document.press(path, () => own.viewClears());
        await task();
        own.viewMarks('r1', 'r2');
    }
    own.viewClears();
    own.viewMarks('r1', 'r2');
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).answer, 'applied');
    assert.equal((await own.act()).answer, 'applied');
});

test('a card held down on a phone marks it again', async () => {
    const own = list({kind: 'cards'});
    await own.tick('r1', 'r2');
    await own.untick('r2');
    own.document.press([], () => {}, 'pointerdown');
    await task();
    own.viewMarks('r2');
    own.document.press([], () => {}, 'pointerup');
    assert.equal((await own.act()).answer, 'applied');
});

test('two lists on a page, and a list inside a record card of the first', async () => {
    const document = page();
    const one = list({document});
    const two = list({document});
    await one.tick('r1', 'r2');
    await two.tick('r1', 'r2');
    assert.equal((await one.act({question: () => two.untick('r2')})).answer, 'applied');
    const inner = {closest: () => ({name: 'the inner list'})};
    document.press([inner], () => one.say('sf-view-table-select', {ids: []}, inner));
    await task();
    assert.equal((await one.act()).answer, 'applied');
    assert.equal((await two.act()).answer, 'applied');
});

test('a view that checks the marks itself: one answer, told once, and nothing of its own stopped', async () => {
    const own = list({newer: true});
    await own.tick('r1', 'r2', 'r3');
    assert.equal((await own.act({question: () => own.untick('r2')})).reason, 'not-confirmed');
    assert.deepEqual([own.sent.length, own.shown.length], [1, 1]);
    assert.equal((await own.act({question: () => own.tick('r7')})).answer, 'applied');
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).answer, 'applied');
});

test('the port set again keeps what is known; other intents pass as they are; the host can ask before it writes', async () => {
    const own = list({answer: async (intent, payload, options) => { await own.untick('r1'); return {answer: options.stillMarked() ? 'applied' : 'refused', reason: 'not-confirmed'}; }});
    await own.tick('r1', 'r2');
    assert.equal((await own.act()).answer, 'refused', 'stillMarked() after the host\'s own question');
    own.raise = own.port();
    own.viewMarks('r1');
    assert.equal((await own.act()).reason, 'selection-stale');
    const seen = [];
    await guard(own.view, async (...all) => { seen.push(all); return {answer: 'applied'}; })('query.change', {a: 1}, {signal: 1});
    assert.deepEqual(seen, [['query.change', {a: 1}, {signal: 1}]]);
});

test('over larenaKeepsSelection, which ends «all» in the same event: what was unticked is known all the same', async () => {
    const own = list();
    await own.tick('r1', 'r2');
    own.all();
    // As its listener does, registered before this one.
    own.document.press([{name: 'x'}], () => {});
    await task();
    const part = {closest: () => own.view};
    own.document.press([part], () => { own.view.pagination.actionForAll = false; own.marks.delete('r2'); own.say('sf-view-table-select', {ids: ['r1']}, part); });
    await task();
    own.view.pagination.actionForAll = true;
    own.viewMarks('r2');
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).reason, 'selection-stale');
});

test('a reason asked for again does not lose the first press', async () => {
    for (const reason of ['reason_required', 'reason_invalid']) {
        const one = list({answer: async (intent, payload) => (!payload.confirm ? CONFIRM : payload.reason ? {answer: 'applied'} : {answer: 'refused', reason})});
        await one.tick('1', '2');
        const payload = {action_id: 'delete', record_ids: ['1', '2']};
        assert.equal((await one.raise('bulk.apply_selected', payload)).reason, 'confirm_required');
        assert.equal((await one.raise('bulk.apply_selected', {...payload, confirm: 'd1'})).reason, reason);
        one.view.layoutKind = 'cards';
        assert.equal((await one.raise('bulk.apply_selected', {...payload, confirm: 'd1', reason: 'why'})).reason, 'not-confirmed');
        assert.equal(one.sent.length, 2);
        one.view.layoutKind = 'table';
        assert.equal((await one.raise('bulk.apply_selected', {...payload, confirm: 'd1', reason: 'why'})).answer, 'applied', 'marks untouched: it goes');
    }
});

test('an action for everything found that «all» did not start rests on no marks', async () => {
    const own = list();
    await own.tick('r1', 'r2');
    assert.equal((await own.act({intent: 'bulk.apply_under_filter', question: () => own.untick('r2')})).answer, 'applied');
});

test('the words come from the page', () => {
    const document = {querySelector: () => ({dataset: {larenaSelectionChanged: 'Отметки изменились.'}})};
    const say = new Function('globalThis', `${source}; return larenaMarksChanged();`)({document});
    assert.equal(say.message, 'Отметки изменились.');
});

test('the list asks first and sends nothing once a record was unticked under the question', () => {
    const agreed = whole.indexOf("if (!agreed) return {answer: 'refused', reason: 'not-confirmed'};");
    const still = whole.indexOf('if (options?.stillMarked?.() === false) return larenaMarksChanged();', agreed);
    assert.ok(agreed > 0 && still > agreed && whole.indexOf('await post(intent, sent', still) > still);
});

test('«all» ended by a record unticked does not stop a toolbar action for everything found; «all» put back by the view does', async () => {
    const own = list();
    await own.tick('r1', 'r2', 'r3');
    own.all();
    own.document.press([own.part], () => { own.marks.delete('r2'); own.select(); own.view.pagination.actionForAll = false; });
    await task();
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).answer, 'applied');
    assert.equal(confirmed(own).length, 1);
    // The view marks the record again and chooses «all» again by itself: the person did neither.
    own.viewMarks('r2');
    own.view.pagination.actionForAll = true;
    assert.equal((await own.act({intent: 'bulk.apply_under_filter'})).reason, 'selection-stale');
    assert.equal(own.sent.length, 2);
});
