import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../resources/js/sf-runtime-bridge.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

async function harness(data, {bulkAll = false, storageWorkbench = false, openViewInQuery = false, island = null, early = null, panel = null, capabilities = null, head = null, start = {}} = {}) {
    const calls = [];
    const surface = {hidden: true};
    const legacy = {open: true};
    const heading = {textContent: 'Items found: 3'};
    const badgeText = {textContent: '450'};
    const badge = {attributes: {text: '450', 'aria-label': 'Элементы: 450'},
        getAttribute(name) { return this.attributes[name] ?? null; },
        setAttribute(name, value) { this.attributes[name] = value; },
        querySelector(selector) { return selector === '.sf-badge-text' ? badgeText : null; }};
    const records = {dataset: {larenaFilterFields: JSON.stringify([{key: 'owner', label: 'Owner', filter: {control: 'entity-multi-select'}}]),
        larenaPortCapabilities: JSON.stringify(capabilities ?? (storageWorkbench ? [] : ['saved-views', 'row-actions'])),
        larenaRowRevisions: '{}', larenaMatchedCount: '0', larenaBulkAll: bulkAll ? '1' : '',
        larenaStorageWorkbenchComposite: storageWorkbench ? '1' : '', larenaOpenViewInQuery: openViewInQuery ? '1' : ''},
    querySelector: selector => selector === '[data-larena-composite-surface]' ? surface : null,
    closest: selector => selector === '.larena-workbench-records'
        ? {querySelector: target => target === '[data-larena-storage-legacy]' ? legacy
            : target === '.larena-workbench-section-header p' ? heading : null} : null};
    const inputs = {scope_ref: {value: 'scope:cms'}, structure_id: {value: 'workbench.demo_solutions'},
        filters: {value: '{}'}, search: {value: ''}, sort_field: {value: ''}, per_page: {value: '20'},
        include_archived: {value: '1'}};
    const form = {dataset: {larenaPortUrl: storageWorkbench ? '/admin/storage-workbench/port' : '/admin/cms/port', larenaPreferencesCsrf: 'csrf',
        larenaPaginationQuery: JSON.stringify({page: 1, per_page: 20, search: 'needle', sort_field: 'owner', sort_direction: 'desc', ...start})},
    querySelector: selector => ({'[name="scope_ref"]': inputs.scope_ref,
        '[name="structure_id"]': inputs.structure_id})[selector] ?? null,
    elements: {namedItem: name => inputs[name] ?? null}};
    const table = {setFilterFields(fields) { this.fields = fields; }};
    const pagination = {attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }};
    const view = {dataset: {}, table, pagination,
        children: island ? [{localName: 'script', hasAttribute: (name) => name === 'data-sf-port', textContent: JSON.stringify(island)}] : [],
        closest: selector => selector === 'form[data-larena-dataview-query]' ? form
        : selector === '[data-larena-row-revisions]' ? records : null,
    getAttribute: name => name === 'head' ? head : null,
    listeners: {}, addEventListener(type, listener) { this.listeners[type] = listener; },
    setHostPort(port) { this.port = port; }};
    const document = {readyState: 'complete', documentElement: {dataset: {}},
        getElementById: id => id === 'admin-record-count' ? badge : null,
        // The page names the port editions it speaks (meta larena-port-editions).
        querySelector: selector => selector === 'sf-view' ? view
            : selector === 'meta[name="larena-port-editions"]' ? {content: '{"simai.dataview-port":"9.8.7"}'} : null,
        querySelectorAll: selector => selector === 'sf-view' ? [view] : []};
    const assigned = [];
    const location = new URL('http://localhost/admin/cms');
    location.assign = (href) => assigned.push(String(href));
    const confirmed = [];
    const timers = [];
    const warnings = [];
    const window = {location, dispatchEvent() {}, confirm: (message) => { confirmed.push(message); return true; },
        setTimeout: (run, wait) => { timers.push({run, wait, cleared: false}); return timers.length; },
        clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; },
        ...(panel ? {LarenaRecordPanel: panel} : {}),
        ...(early ? {SF: {EarlyPort: early}} : {})};
    const context = {document, window, URL, JSON, Object, AbortController, console: {warn: (text) => warnings.push(String(text))},
        customElements: {whenDefined: async () => {}},
        MutationObserver: class { observe() {} disconnect() {} },
        CustomEvent: class { constructor(type) { this.type = type; } },
        fetch: async (url, options) => { calls.push({url, options}); return {json: async () =>
            typeof data === 'function' ? data(calls.length) : data}; }};
    vm.runInNewContext(source, context);
    await tick();
    return {view, table, pagination, records, calls, surface, legacy, badge, badgeText, heading, assigned, confirmed, timers, warnings, location, window};
}

test('composite consumes only owner-projected cells and scoped port answers', async () => {
    const h = await harness({answer: 'applied', sequence: 1, data: {
        columns: [{key: 'owner'}], total: 1,
        records: [{id: 'record-1', revision: 3, actions: ['record.view'],
            values: {owner: 'user:secret'}, display_values: {owner: 'Alice'}}],
        echo: {filters_chosen: {}, search: '', sort: [], page: 1, per_page: 20},
    }});
    assert.equal(h.view.port.version, '9.8.7', 'the edition the page names');
    assert.deepEqual(Array.from(h.view.port.capabilities), ['saved-views', 'row-actions']);
    assert.equal(h.view.query.search, 'needle');
    assert.deepEqual(JSON.parse(JSON.stringify(h.view.query.sort)), [{key: 'owner', direction: 'desc'}]);
    assert.equal(h.table.fields[0].key, 'owner');
    const answer = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query}, {});
    assert.equal(answer.answer, 'applied');
    // A record that offers «view» carries the address of its card, so the view draws its title as a real link.
    assert.deepEqual(JSON.parse(JSON.stringify(answer.data.records)), [{id: 'record-1', revision: 3,
        actions: ['view'], owner: 'Alice', href: '/admin/cms?record_id=record-1&record_mode=view'}]);
    assert.ok(!JSON.stringify(answer.data.records).includes('user:secret'));
    assert.equal(h.badge.attributes.text, '1');
    assert.equal(h.badge.attributes['aria-label'], 'Элементы: 1');
    assert.equal(h.badgeText.textContent, '450', 'the badge markup is left to the badge');
    assert.equal(h.calls[0].url, 'http://localhost/admin/cms/port');
    assert.deepEqual(JSON.parse(h.calls[0].options.body), {scope_ref: 'scope:cms',
        structure_id: 'workbench.demo_solutions', intent: 'query.change',
        payload: {sequence: 1, query: JSON.parse(JSON.stringify(h.view.query))}});
});

test('all-record action appears only with the host permission', async () => {
    const allowed = await harness({answer: 'applied'}, {bulkAll: true});
    const denied = await harness({answer: 'applied'});
    assert.equal(allowed.pagination.attributes['show-action-for-all'], '');
    assert.equal(denied.pagination.attributes['show-action-for-all'], undefined);
});

test('selected bulk carries one or two revisions through the scoped host port', async () => {
    const h = await harness({answer: 'refused', reason: 'host_decides'});
    for (const revisions of [{one: 3}, {one: 3, two: 5}]) {
        const ids = Object.keys(revisions);
        const answer = await h.view.port.raise('bulk.apply_selected', {
            action_id: 'bulk_delete', record_ids: ids, revisions,
        }, {});
        assert.equal(answer.answer, 'refused');
        const call = h.calls.at(-1);
        assert.equal(call.options.headers['X-CSRF-TOKEN'], 'csrf');
        assert.deepEqual(JSON.parse(call.options.body), {
            scope_ref: 'scope:cms', structure_id: 'workbench.demo_solutions',
            intent: 'bulk.apply_selected',
            // The person confirmed in the dialog, so every host port receives the confirmation.
            payload: {action_id: 'archive', confirmed: true, record_ids: ids, revisions},
        });
    }
});

test('Storage workbench selected archive confirms on the owner port and hides unsupported row actions', async () => {
    const h = await harness({answer: 'applied', sequence: 1, data: {
        columns: [{key: 'owner'}], total: 1,
        records: [{id: 'record-1', revision: 3, actions: ['record.delete'],
            values: {owner: 'user:secret'}, display_values: {owner: 'Alice'}}],
        echo: {filters_chosen: {}, search: '', sort: [], page: 1, per_page: 20},
    }}, {storageWorkbench: true});
    assert.equal(h.view.query.include_archived, true);
    assert.deepEqual(Array.from(h.view.port.capabilities), []);
    assert.equal(h.surface.hidden, false);
    assert.equal(h.legacy.open, true);
    const answer = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query}, {});
    assert.equal(h.legacy.open, false);
    assert.equal(h.heading.textContent, 'Items found: 1');
    assert.deepEqual(JSON.parse(JSON.stringify(answer.data.records)), [{id: 'record-1', revision: 3,
        actions: [], owner: 'Alice'}]);
    assert.ok(!JSON.stringify(answer.data.records).includes('user:secret'));
    await h.view.port.raise('bulk.apply_selected', {action_id: 'bulk_delete',
        record_ids: ['record-1'], revisions: {'record-1': 3}}, {});
    assert.equal(h.calls.at(-1).url, 'http://localhost/admin/storage-workbench/port');
    assert.deepEqual(JSON.parse(h.calls.at(-1).options.body).payload, {
        action_id: 'archive', confirmed: true, record_ids: ['record-1'], revisions: {'record-1': 3},
    });
});

test('older query answer cannot restore a stale outer count or row revisions', async () => {
    const replies = [];
    const h = await harness(() => new Promise(resolve => replies.push(resolve)));
    const result = (sequence, total) => ({answer: 'applied', sequence, data: {
        columns: [{key: 'owner'}], total,
        records: [{id: `record-${sequence}`, revision: sequence, actions: [], display_values: {owner: 'Alice'}}],
    }});
    const first = h.view.port.raise('query.change', {sequence: 1, query: {}}, {});
    const second = h.view.port.raise('query.change', {sequence: 2, query: {}}, {});
    await tick();
    replies[1](result(2, 215));
    await second;
    replies[0](result(1, 450));
    await first;
    assert.equal(h.badge.attributes.text, '215');
    assert.equal(h.records.dataset.larenaMatchedCount, '215');
    assert.deepEqual(JSON.parse(h.records.dataset.larenaRowRevisions), {'record-2': 2});
});

test('composite view save sends only host-owned fields with revision and full view content', async () => {
    const h = await harness({answer: 'applied'});
    const answer = await h.view.port.raise('view.save', {key: 'draft', label: 'Draft', revision: 2,
        query: {search: 'needle'}, roles: {title: 'owner'},
        layout: {columns: [{key: 'owner'}]}, settings: {density: 'compact'}}, {});
    assert.equal(answer.answer, 'applied');
    assert.deepEqual(JSON.parse(h.calls[0].options.body).payload, {key: 'draft', label: 'Draft', revision: 2,
        query: {search: 'needle'}, roles: {title: 'owner'},
        layout: {columns: [{key: 'owner'}]}, settings: {density: 'compact'}});
});

test('a view saved with «Save for all» ticked in the table form goes to the host as a view for everyone', async () => {
    const h = await harness({answer: 'applied'});
    const save = key => h.view.port.raise('view.save', {key, label: 'Ours', query: {}}, {});
    h.view.listeners['sf-view-table-template-save']({detail: {key: 'filter_template_1', label: 'Ours', data: {template_save_for_all: '1'}}});
    await save('filter_template_1');
    // The choice is used once: a later save of the composite's own is the person's view.
    await save('filter_template_1');
    h.view.listeners['sf-view-table-template-save']({detail: {key: 'filter_template_2', label: 'Mine', data: {}}});
    await save('filter_template_2');
    assert.deepEqual(h.calls.map(call => JSON.parse(call.options.body).payload.target), ['shared', undefined, undefined]);
    // The table of the data view sends what it saves as a list of one.
    h.view.listeners['sf-view-table-template-save']({detail: {templates: [{key: 'filter_template_3', data: {template_save_for_all: true}}]}});
    await save('filter_template_3');
    h.view.listeners['sf-view-table-template-save']({detail: {templates: [{key: 'filter_template_4', data: {template_save_for_all: false}}]}});
    await save('filter_template_4');
    assert.deepEqual(h.calls.slice(3).map(call => JSON.parse(call.options.body).payload.target), ['shared', undefined]);
});

test('several records are asked about in the page\'s own window, and «Cancel» sends nothing', async () => {
    const h = await harness({answer: 'applied'});
    h.records.dataset.larenaConfirmBulkDelete = 'Selected: :count?';
    const asked = [];
    let agree = false;
    h.window.LarenaAsk = async (text, options) => { asked.push([text, options.danger]); return agree; };
    const archive = () => h.view.port.raise('bulk.apply_selected', {action_id: 'bulk_delete', record_ids: ['a', 'b'], revisions: {a: 1, b: 1}}, {});
    const refused = await archive();
    assert.deepEqual([refused.answer, refused.reason], ['refused', 'not-confirmed']);
    assert.equal(h.calls.length, 0);
    agree = true;
    await archive();
    assert.equal(h.calls.length, 1);
    assert.deepEqual(asked, [['Selected: 2?', true], ['Selected: 2?', true]]);
    assert.deepEqual(h.confirmed, [], 'the browser\'s window is not opened');
});

test('a «Create» item with an address the host built opens that address', async () => {
    const h = await harness({answer: 'applied'});
    h.view.dataset.larenaCreateItems = JSON.stringify([{id: 'record', name: 'Record'},
        {id: 'field-section', name: 'Section', href: '/admin/storage/workbench.sections?record_mode=create#admin-record-editor'}]);
    await h.view.port.raise('view.create_record', {item: 'field-section'}, {});
    assert.deepEqual(h.assigned, ['http://localhost/admin/storage/workbench.sections?record_mode=create#admin-record-editor']);
});

test('an action under the filter names the search and asks with its own message', async () => {
    const h = await harness({answer: 'applied', count: 3});
    h.records.dataset.larenaMatchedCount = '3';
    h.records.dataset.larenaConfirmBulkDelete = 'Selected: :count?';
    h.records.dataset.larenaConfirmBulkDeleteAll = 'All under the filter: :count?';
    h.view.query = {...(h.view.query || {}), search: 'An'};
    await h.view.port.raise('bulk.apply_under_filter', {action_id: 'bulk_delete', filters: {}, confirmed_total: 3}, {});
    assert.deepEqual(h.confirmed, ['All under the filter: 3?']);
    const sent = JSON.parse(h.calls.at(-1).options.body).payload;
    assert.equal(sent.search, 'An');
    assert.equal(sent.action_id, 'archive');
});

test('missing owner display projection refuses the page without exposing raw IDs', async () => {
    const h = await harness({answer: 'applied', sequence: 1, data: {
        columns: [{key: 'owner'}], total: 1,
        records: [{id: 'record-1', revision: 3, actions: [], values: {owner: 'user:secret'}}],
    }});
    const answer = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query}, {});
    assert.equal(answer.answer, 'unavailable');
    assert.equal(answer.reason, 'port_display_projection_missing');
});

test('a saved record writes only its own row again, asking the page that holds it once', async () => {
    const page = (owner, revision) => ({answer: 'applied', data: {
        columns: [{key: 'owner'}], total: 2,
        records: [{id: 'record-1', revision: 1, actions: [], display_values: {owner: 'Alice'}},
            {id: 'record-2', revision, actions: [], display_values: {owner}}],
    }});
    const h = await harness((call) => (call === 1 ? page('Bob', 1) : page('Carol', 2)));
    const patched = [];
    let refreshed = 0;
    h.view.updateRecord = (id, row) => { patched.push([id, row]); return true; };
    h.view.refresh = () => { refreshed += 1; };
    await h.view.port.raise('query.change', {sequence: 1, query: {page: 1, per_page: 20, search: 'needle'}}, {});
    assert.equal(await h.view.larenaRefreshRecord('record-2'), true);
    assert.equal(refreshed, 0);
    assert.equal(JSON.parse(h.calls[1].options.body).payload.query.search, 'needle');
    assert.equal(patched.length, 1);
    assert.equal(patched[0][0], 'record-2');
    assert.equal(patched[0][1].owner, 'Carol');
    assert.deepEqual(JSON.parse(h.records.dataset.larenaRowRevisions), {'record-1': 1, 'record-2': 2});
    // A record the shown rows do not hold asks the table for its page again.
    assert.equal(await h.view.larenaRefreshRecord('record-9'), false);
    assert.equal(refreshed, 1);
});

test('column settings answers reach the data view as they are, and the Storage list keeps an open saved view', async () => {
    const settings = {columns: [{key: 'owner', visible: false}], column_settings: {layers: {personal: {revision: 2, columns: {owner: {visible: false}}}},
        target: {kind: 'personal', revision: 2, key: null}}};
    const h = await harness(count => count === 1 ? {answer: 'applied', data: settings}
        : count === 2 ? {answer: 'applied', data: {columns: [{key: 'owner'}], total: 0, records: []}}
            : {answer: 'applied', data: settings}, {openViewInQuery: true});
    const saved = await h.view.port.raise('settings.save_personal', {columnSettings: {owner: {visible: false}}, base_revision: 1}, {});
    assert.deepEqual(JSON.parse(JSON.stringify(saved.data)), settings, 'an answer without rows is not projected');
    assert.equal(JSON.parse(h.calls[0].options.body).payload.saved_view_id, undefined);
    await h.view.port.raise('view.open', {key: 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa'}, {});
    assert.equal(h.view.query.saved_view_id, 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa');
    await h.view.port.raise('settings.save_personal', {columnSettings: {}, base_revision: 1}, {});
    assert.equal(JSON.parse(h.calls[2].options.body).payload.saved_view_id, 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa',
        'a change while a saved view is open is written into that view');
    await h.view.port.raise('view.delete', {key: 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa'}, {});
    assert.equal(h.view.query.saved_view_id, undefined);
    const cms = await harness({answer: 'applied'});
    await cms.view.port.raise('view.open', {key: 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa'}, {});
    assert.equal(cms.view.query.saved_view_id, undefined, 'the Larena CMS list keeps its own behaviour');
});

test('«All records» leaves the open view, so a column change made there is not sent as one of a view', async () => {
    const mine = 'saved-view-aaaaaaaaaaaaaaaaaaaaaaaa';
    const answered = (...keys) => ({answer: 'applied', data: {columns: [], total: 0, records: [], saved_views: keys.map((key) => ({key}))}});
    const h = await harness(answered(mine), {openViewInQuery: true});
    await h.view.port.raise('view.open', {key: mine}, {});
    assert.equal(h.view.query.saved_view_id, mine);
    await h.view.port.raise('view.open', {key: 'default'}, {});
    assert.equal(h.view.query.saved_view_id, undefined);
    await h.view.port.raise('settings.save_personal', {columnSettings: {}, base_revision: 1}, {});
    assert.equal(Object.hasOwn(JSON.parse(h.calls[2].options.body).payload, 'saved_view_id'), false);
    // A kept view that bears this key is a view as any other.
    const named = await harness(answered('default'), {openViewInQuery: true});
    await named.view.port.raise('view.open', {key: 'default'}, {});
    assert.equal(named.view.query.saved_view_id, 'default');
});

test('a linked value of a cell opens its record without asking the host port, and a foreign address is refused', async () => {
    const h = await harness({answer: 'applied'});
    // No record panel on the page: the record opens as a page, and the host port is not asked.
    const opened = await h.view.port.raise('record.open', {field: 'section', value: 'record-2',
        href: '/admin/cms?structure_id=workbench.demo_sections&record_id=record-2&record_mode=view'}, {});
    assert.equal(opened.answer, 'applied');
    assert.deepEqual(h.assigned, ['http://localhost/admin/cms?structure_id=workbench.demo_sections&record_id=record-2&record_mode=view']);
    assert.equal(h.calls.filter((call) => String(call.options?.body || '').includes('record.open')).length, 0);
    const foreign = await h.view.port.raise('record.open', {field: 'section', value: 'x', href: 'https://elsewhere.test/admin/cms?record_id=x'}, {});
    assert.equal(foreign.answer, 'refused');
});

// The list's port declared in the element (SF.EarlyPort): Core sent the first call early; the bridge's first query
// takes that answer when it is the call the bridge would send, and asks the port itself otherwise.
const earlyAnswer = {answer: 'applied', sequence: 0, data: {columns: [{key: 'owner'}], total: 1,
    records: [{id: 'record-1', revision: 3, actions: [], values: {}, display_values: {owner: 'Alice'}}],
    echo: {search: 'needle', sort: [], page: 1, per_page: 20}}};
const declared = (structure) => {
    const query = {filters: {}, search: 'needle', sort: [{key: 'owner', direction: 'desc'}], page: 1, per_page: 20};
    return {port: 'simai.dataview-port', version: '9.8.7', url: '/admin/cms/port', connect: false, csrf: 'meta:csrf-token',
        first: {intent: 'query.change', payload: {query},
            body: {scope_ref: 'scope:cms', structure_id: structure, intent: 'query.change', payload: {sequence: 1, query, reason: 'host-connected'}}}};
};
const earlyPort = () => {
    const taken = [];
    return {taken, canonical: (value) => JSON.stringify(value, (key, item) => item && typeof item === 'object' && !Array.isArray(item)
        ? Object.fromEntries(Object.keys(item).sort().map((name) => [name, item[name]])) : item),
    take(spec) {
        taken.push(JSON.parse(JSON.stringify(spec)));
        return spec.payload?.query ? Promise.resolve({...earlyAnswer, sequence: spec.payload.sequence}) : null;
    }};
};

test('the first query takes the early answer of the same call, once', async () => {
    const early = earlyPort();
    const h = await harness({answer: 'applied', sequence: 2, data: earlyAnswer.data}, {island: declared('workbench.demo_solutions'), early});
    const first = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query, reason: 'host-connected'}, {});
    assert.equal(h.calls.length, 0, 'no request of its own');
    assert.equal(first.sequence, 1, 'the asker\'s sequence');
    assert.deepEqual(JSON.parse(JSON.stringify(first.data.records)), [{id: 'record-1', revision: 3, actions: [], owner: 'Alice'}]);
    assert.equal(h.badge.attributes.text, '1', 'treated as a fetched answer');
    assert.deepEqual(early.taken.map((spec) => [spec.port, spec.version, spec.url, spec.intent]),
        [['simai.dataview-port', '9.8.7', '/admin/cms/port', 'query.change']]);
    await h.view.port.raise('query.change', {sequence: 2, query: {...h.view.query, page: 2}, reason: 'page-change'}, {});
    assert.equal(early.taken.length, 1, 'asked once');
    assert.equal(h.calls.length, 1);
});

test('no filters printed as a list is the same first query: a reload asks once', async () => {
    // The history entry keeps the query as the port echoed it; a PHP host echoes no filters as `[]` (Серверы 22.12:
    // query.change went twice in 3 openings of 6, the two requests apart only in `{}` and `[]`).
    const early = earlyPort();
    const h = await harness({answer: 'applied', sequence: 1, data: earlyAnswer.data}, {island: declared('workbench.demo_solutions'), early});
    const first = await h.view.port.raise('query.change', {sequence: 1, query: {...h.view.query, filters: []}, reason: 'host-connected'}, {});
    assert.equal(first.answer, 'applied');
    assert.equal(h.calls.length, 0, 'the early answer is taken, no second request');
    // Filters that hold anything are compared as they are.
    const filtered = earlyPort();
    const other = await harness({answer: 'applied', sequence: 1, data: earlyAnswer.data}, {island: declared('workbench.demo_solutions'), early: filtered});
    await other.view.port.raise('query.change', {sequence: 1, query: {...other.view.query, filters: {owner: 'a'}}, reason: 'host-connected'}, {});
    assert.equal(other.calls.length, 1);
});

test('a first query that is not the declared call lets the early one go and asks the port', async () => {
    const early = earlyPort();
    const h = await harness({answer: 'applied', sequence: 1, data: earlyAnswer.data}, {island: declared('workbench.other'), early});
    const first = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query, reason: 'host-connected'}, {});
    assert.equal(first.answer, 'applied');
    assert.equal(h.calls.length, 1, 'asked the port itself');
    assert.equal(early.taken.length, 1);
    assert.equal(early.taken[0].payload.query, undefined, 'taken with a payload no early call has');
});

test('without SF.EarlyPort the first query asks the port as always', async () => {
    const h = await harness({answer: 'applied', sequence: 1, data: earlyAnswer.data}, {island: declared('workbench.demo_solutions')});
    await h.view.port.raise('query.change', {sequence: 1, query: h.view.query, reason: 'host-connected'}, {});
    assert.equal(h.calls.length, 1);
});

test('a record carries the address of its card only when it offers «view», and the page keeps its own query', async () => {
    const h = await harness({answer: 'applied', sequence: 1, data: {columns: [{key: 'owner', role: 'title'}], total: 2, records: [
        {id: 'record 1&x', revision: 3, actions: ['record.view', 'record.edit'], display_values: {owner: 'Alice'}},
        {id: 'record-2', revision: 1, actions: ['record.edit'], display_values: {owner: 'Bob'}},
    ]}});
    const answer = await h.view.port.raise('query.change', {sequence: 1, query: h.view.query}, {});
    assert.equal(answer.data.columns[0].role, 'title', 'the title column reaches the view as the port named it');
    assert.equal(answer.data.records[0].href, '/admin/cms?record_id=record+1%26x&record_mode=view');
    assert.equal(Object.hasOwn(answer.data.records[1], 'href'), false, 'no «view», no address');
    const workbench = await harness({answer: 'applied', sequence: 1, data: {columns: [{key: 'owner'}], total: 1, records: [
        {id: 'record-1', revision: 3, actions: ['record.view'], display_values: {owner: 'Alice'}}]}}, {storageWorkbench: true});
    const shown = await workbench.view.port.raise('query.change', {sequence: 1, query: workbench.view.query}, {});
    assert.equal(Object.hasOwn(shown.data.records[0], 'href'), false, 'the workbench offers no row actions, so no address');
});

test('a record asked to open is never left unopened without a word: its address is followed', async () => {
    const address = 'http://localhost/admin/cms?record_id=record-1&record_mode=view';
    // The port refuses: the page follows the record's address at once and says why.
    const refused = await harness({answer: 'refused', reason: 'operation-denied'});
    const answer = await refused.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-1']}, {});
    assert.equal(answer.answer, 'refused');
    assert.deepEqual(refused.assigned, ['/admin/cms?record_id=record-1&record_mode=view']);
    assert.match(refused.warnings[0], /record-1 did not open here \(the port answered refused operation-denied\)/u);
    // The port does not answer at all (the request fails).
    const broken = await harness(() => { throw new Error('network'); });
    assert.equal((await broken.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-1']}, {})).answer, 'unavailable');
    assert.deepEqual(broken.assigned, ['/admin/cms?record_id=record-1&record_mode=view']);
    // The port answers, the panel takes the record and never shows it: the wait ends in the address.
    const opened = [];
    const silent = await harness({answer: 'applied'}, {panel: {open: (href) => { opened.push(href); return true; }}});
    await silent.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-1']}, {});
    assert.deepEqual(opened, [address + '#admin-record-view']);
    assert.deepEqual(silent.assigned, []);
    assert.equal(silent.timers.length, 1);
    assert.equal(silent.timers[0].wait, 8000);
    silent.timers[0].run();
    assert.deepEqual(silent.assigned, ['/admin/cms?record_id=record-1&record_mode=view']);
    assert.match(silent.warnings[0], /no record in 8000 ms/u);
    // The panel showed the record (the address carries it): the wait ends in nothing.
    const shown = await harness({answer: 'applied'}, {panel: {open: () => true}});
    await shown.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-1']}, {});
    shown.location.search = '?record_id=record-1&record_mode=view';
    shown.timers[0].run();
    assert.deepEqual(shown.assigned, []);
    assert.deepEqual(shown.warnings, []);
    // A selection of several records and other intents are not watched.
    const other = await harness({answer: 'refused', reason: 'x'});
    await other.view.port.raise('record.mutate', {action_id: 'edit', record_ids: ['record-1']}, {});
    assert.deepEqual(other.assigned, []);
    assert.equal(other.timers.length, 0);
});

// Z-046: two records opened one after the other, the port answers the first one late. The record asked last stays
// open (the panel and the address name it); the late answer still reaches the view as it came.
test('a late answer to an earlier open never replaces the record asked last', async () => {
    const shownIds = (hrefs) => hrefs.map((href) => new URL(href, 'http://localhost').searchParams.get('record_id'));
    const race = async (first, second, {panel = true, firstAnswer = {answer: 'applied'}} = {}) => {
        const pending = [];
        const opened = [];
        const h = await harness(() => new Promise((resolve) => pending.push(resolve)),
            panel ? {panel: {open: (href) => { opened.push(href); return true; }}} : {});
        const late = h.view.port.raise(first[0], first[1], {});
        await tick(); await tick();
        const last = h.view.port.raise(second[0], second[1], {});
        await tick(); await tick();
        assert.equal(pending.length, 2, 'both asked the port');
        pending[1]({answer: 'applied'});
        assert.equal((await last).answer, 'applied');
        pending[0](firstAnswer);
        assert.equal((await late).answer, firstAnswer.answer, 'the late answer reaches the view as it came');
        return {h, opened};
    };
    const open = (id) => ['record.open', {action_id: 'view', record_ids: [id]}];
    // Two records, through the panel: only record-2 is opened.
    const panel = await race(open('record-1'), open('record-2'));
    assert.deepEqual(shownIds(panel.opened), ['record-2']);
    assert.match(panel.opened[0], /record_mode=view/u);
    assert.deepEqual(panel.h.assigned, []);
    // Without the panel the page follows the address of record-2 only.
    const page = await race(open('record-1'), open('record-2'), {panel: false});
    assert.deepEqual(shownIds(page.h.assigned), ['record-2']);
    // «Edit» of record-1, then record-2 opened: record-2 in view mode, nothing for record-1.
    const edit = await race(['record.mutate', {action_id: 'edit', record_ids: ['record-1']}], open('record-2'));
    assert.deepEqual(shownIds(edit.opened), ['record-2']);
    assert.match(edit.opened[0], /record_mode=view/u);
    assert.deepEqual(edit.h.assigned, []);
    // Record-1 opened, then «edit» of record-2: record-2 in edit mode, and the wait for record-1 is over.
    const editLast = await race(open('record-1'), ['record.mutate', {action_id: 'edit', record_ids: ['record-2']}]);
    assert.deepEqual(shownIds(editLast.opened), ['record-2']);
    assert.match(editLast.opened[0], /record_mode=edit/u);
    assert.ok(editLast.h.timers.every((timer) => timer.cleared), 'no wait for record-1 is left to follow its address');
    // The same record twice, the first answer a late refusal: the second open stands and no address is followed.
    const twice = await race(open('record-1'), open('record-1'), {firstAnswer: {answer: 'refused', reason: 'operation-denied'}});
    assert.deepEqual(shownIds(twice.opened), ['record-1']);
    assert.deepEqual(twice.h.assigned, []);
    assert.deepEqual(twice.h.warnings, []);
});

// Z-046 (повтор), Станислав on 1.7.120: client A asked, client B opened and loaded in full, and only then A's late answer
// put A back in the address and the panel. The admin's record panel numbers every opening (reserve/isCurrent, open and
// push with {ticket}); the list takes its ticket from it the moment it asks, so a record opened another way (its link,
// «Назад», a close) ends the earlier asks too. This model of the panel keeps the same rules.
const ticketPanel = () => {
    let latest = 0;
    const panel = {location: null, opened: [], asks: 0,
        reserve: () => { panel.asks += 1; return ++latest; },
        isCurrent: (ticket) => ticket === latest,
        open(href, options) {
            const ticket = options?.ticket ?? ++latest;
            if (ticket !== latest) return true;
            panel.opened.push(href);
            panel.location.search = new URL(href).search;
            return true;
        }};
    return panel;
};
const recordOf = (href) => new URL(href, 'http://localhost').searchParams.get('record_id');
const portRace = async () => {
    const pending = [];
    const panel = ticketPanel();
    const h = await harness(() => new Promise((resolve, reject) => pending.push({resolve, reject})), {panel});
    panel.location = h.location;
    return {h, panel, pending};
};

test('a record opened by its link while the port is asked for another: the late answer opens nothing, follows nothing', async () => {
    const {h, panel, pending} = await portRace();
    const late = h.view.port.raise('record.open', {action_id: 'view', record_ids: ['client-A']}, {});
    await tick(); await tick();
    // B opens by its title link, the panel shows it and the address names it.
    panel.open('http://localhost/admin/cms?record_id=client-B&record_mode=view');
    assert.equal(recordOf(h.location.href), 'client-B');
    pending[0].resolve({answer: 'applied'});
    assert.equal((await late).answer, 'applied', 'the view gets the answer as it came');
    assert.deepEqual(panel.opened.map(recordOf), ['client-B'], 'the panel and its data stay B');
    assert.equal(recordOf(h.location.href), 'client-B', 'the address stays B');
    assert.deepEqual(h.assigned, []);
    // The wait for A is over too: run, it follows no address.
    h.timers.forEach((timer) => timer.run());
    assert.deepEqual(h.assigned, []);
    assert.deepEqual(h.warnings, []);
    assert.equal(panel.asks, 1, 'the ticket was the panel\'s');
});

for (const end of ['rejected', 'refused']) {
    test(`a late ${end === 'rejected' ? 'failed request (catch)' : 'refusal'} for a record asked before another opens nothing and leaves for no page`, async () => {
        const {h, panel, pending} = await portRace();
        const late = h.view.port.raise('record.open', {action_id: 'view', record_ids: ['client-A']}, {});
        await tick(); await tick();
        panel.open('http://localhost/admin/cms?record_id=client-B&record_mode=view');
        if (end === 'refused') pending[0].resolve({answer: 'refused', reason: 'operation-denied'});
        else pending[0].reject(new Error('network'));
        assert.equal((await late).answer, end === 'refused' ? 'refused' : 'unavailable');
        assert.deepEqual(h.assigned, [], `${end}: no move to A's address`);
        assert.deepEqual(h.warnings, [], `${end}: nothing said about A`);
        assert.equal(recordOf(h.location.href), 'client-B');
    });
}

test('«Create» takes a ticket too: an open of A answered after «Create» opens nothing', async () => {
    // A asked, «Create» answered first: the create form stays, A's late answer does not replace it.
    const first = await portRace();
    const late = first.h.view.port.raise('record.open', {action_id: 'view', record_ids: ['client-A']}, {});
    await tick(); await tick();
    const create = first.h.view.port.raise('view.create_record', {}, {});
    await tick(); await tick();
    first.pending[1].resolve({answer: 'applied'});
    await create;
    assert.deepEqual(first.panel.opened.map((href) => new URL(href).searchParams.get('record_mode')), ['create']);
    first.pending[0].resolve({answer: 'applied'});
    await late;
    assert.deepEqual(first.panel.opened.length, 1, 'A does not open after «Create»');
    assert.equal(new URL(first.h.location.href).searchParams.get('record_mode'), 'create');
    assert.deepEqual(first.h.assigned, []);
});

test('«Create» of an item on another page, then B opened by its link: the late «Create» answer leaves for no page', async () => {
    const second = await portRace();
    second.h.view.dataset.larenaCreateItems = JSON.stringify([{id: 'section', href: '/admin/catalog/sections?record_mode=create'}]);
    const away = second.h.view.port.raise('view.create_record', {item: 'section'}, {});
    await tick(); await tick();
    second.panel.open('http://localhost/admin/cms?record_id=client-B&record_mode=view');
    second.pending[0].resolve({answer: 'applied'});
    await away;
    assert.deepEqual(second.h.assigned, [], 'no move to the other page');
    assert.equal(recordOf(second.h.location.href), 'client-B');
});

test('several records asked to open end the wait for a record asked before them', async () => {
    const h = await harness({answer: 'applied'}, {panel: {open: () => true}});
    await h.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-1']}, {});
    assert.equal(h.timers.length, 1);
    await h.view.port.raise('record.open', {action_id: 'view', record_ids: ['record-2', 'record-3']}, {});
    assert.equal(h.timers[0].cleared, true, 'the wait for record-1 is over');
    h.timers[0].run();
    assert.deepEqual(h.assigned, [], 'record-1\'s address is not followed');
});

const KEEPS = {capabilities: ['saved-views', 'personal-column-settings', 'saved-filters'], openViewInQuery: true, head: 'list'};
const plain = (value) => JSON.parse(JSON.stringify(value));
const listed = (saved_filter, filters, more = {}) => ({answer: 'applied', data: {columns: [{key: 'owner'}], total: 1, saved_views: [{key: 'saved-view-1', level: 'personal'}],
    records: [{id: 'record-1', revision: 3, actions: [], display_values: {owner: 'Alice'}}], echo: {filters_chosen: ['owner'], filters, saved_filter}, ...more}});

test('a list opened by its address says which saved filter is open, or that none is', async () => {
    const none = await harness({answer: 'applied'}, {...KEEPS, start: {saved_filter: null, filters_chosen: ['owner']}});
    assert.equal(none.view.query.saved_filter, null);
    assert.deepEqual(plain(none.view.query.filters_chosen), ['owner']);
    assert.ok(!('saved_filter' in (await harness({answer: 'applied'}, KEEPS)).view.query), 'the port may open the default one');
});

test('a view opens over the conditions on screen; «All records» is offered in the list head and is no stored view', async () => {
    const filters = {owner: {operator: 'eq', value: 'user:7'}};
    const h = await harness(listed('v1', filters), KEEPS);
    h.view.query = {filters, filters_chosen: ['owner'], saved_filter: 'v1', search: 'acme', page: 4, saved_view_id: 'saved-view-1'};
    const answer = await h.view.port.raise('view.open', {key: 'default'}, {});
    assert.deepEqual(JSON.parse(h.calls[0].options.body).payload, {key: 'default', query: {filters, saved_filter: 'v1', search: 'acme', filters_chosen: ['owner']}});
    assert.deepEqual(plain(answer.data.saved_views.map(view => [view.key, view.level])), [['default', 'system'], ['saved-view-1', 'personal']]);
    assert.ok(!('saved_view_id' in h.view.query), 'the list without a view');
    const other = await harness(listed(null, {}), {openViewInQuery: true});
    const without = await other.view.port.raise('view.open', {key: 'saved-view-1'}, {});
    assert.deepEqual(JSON.parse(other.calls[0].options.body).payload, {key: 'saved-view-1'}, 'as before without saved filters');
    assert.equal(without.data.saved_views.length, 1);
});

test('a saved record is read again under the default filter the port opened the list with', async () => {
    const filters = {owner: {operator: 'eq', value: 'user:7'}};
    const h = await harness(() => listed('v1', filters), KEEPS);
    h.view.updateRecord = () => true;
    await h.view.port.raise('query.change', {sequence: 1, reason: 'host-connected', query: {filters: {}, search: '', page: 1, per_page: 20}}, {});
    assert.equal(await h.view.larenaRefreshRecord('record-1'), true);
    const asked = JSON.parse(h.calls.at(-1).options.body).payload.query;
    assert.deepEqual([asked.saved_filter, asked.filters], ['v1', filters]);
});
