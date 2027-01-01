(function () {
  'use strict';

  // The rows a person marked belong to the conditions they saw: another search, filter, saved filter, saved view or kind
  // of list takes the marks away before the new rows are asked for, and once more when they come (rows ticked while the old
  // ones were still on screen). A page or a sort keeps them, unless the whole page is ticked: the view then ticks every row
  // that comes, so rows nobody marked take the marks away. A data view that cannot drop its marks applies nothing to them.
  // The same block stands in larena/admin (form-state.js) and in larena/ui (sf-runtime-bridge.js).
  const larenaKeepsSelection = (view, raise) => {
      const plain = (value) => (Array.isArray(value) ? value.map(plain) : value && typeof value === 'object'
          ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, plain(value[key])])) : value ?? null);
      const conditions = () => {
          const query = view.query || {};
          const filters = query.filters && !Array.isArray(query.filters) ? query.filters : {};
          return JSON.stringify([query.search || '', plain(filters), query.saved_filter ?? null, query.saved_view_id ?? null, view.layoutKind ?? null]);
      };
      let marked = null;
      let whole = null;
      let shown = null;
      let latest = null;
      let owed = false;
      let stale = false;
      for (const kind of ['table', 'cards', 'board', 'calendar']) view.addEventListener?.(`sf-view-${kind}-select`, (event) => {
          const ids = new Set((Array.isArray(event.detail?.ids) ? event.detail.ids : []).map(String));
          marked = ids.size > 0 ? conditions() : null;
          whole = view.records?.length > 0 && view.records.every((record) => ids.has(String(record?.id))) ? ids : null;
          if (ids.size === 0) stale = false;
          // «All under the filter» holds while every row on screen is ticked: one taken off, and the action is for the ticked.
          if (view.pagination?.actionForAll && (view.records ?? []).some((record) => !ids.has(String(record?.id)))) view.pagination.setActionForAll?.(false);
      }, true);
      const drop = () => {
          if (typeof view.clearSelection === 'function') view.clearSelection();
          else stale = true;
          // The view clears its table and its cards; a board and a calendar hold marks of their own.
          view.board?.clearSelection?.();
          view.querySelector?.(':scope > sf-view-calendar')?.clearSelection?.();
          if ((view.layoutKind === 'board' || view.layoutKind === 'calendar') && view.selection?.length > 0) stale = true;
          if (view.pagination?.actionForAll) view.pagination.setActionForAll?.(false);
          marked = whole = null;
      };
      return async (intent, payload, ...rest) => {
          if (stale && (intent === 'bulk.apply_selected' || (intent === 'bulk.apply_under_filter' && view.pagination?.actionForAll))) {
              const words = document.querySelector?.('[data-larena-selection-stale]')?.dataset?.larenaSelectionStale;
              return {answer: 'refused', reason: 'selection-stale', message: words || 'The list has changed. Mark the records again.'};
          }
          if (intent === 'view.open') drop();
          if (intent !== 'query.change') return raise(intent, payload, ...rest);
          const now = conditions();
          const before = marked ?? shown;
          if (before !== null && before !== now) {
              drop();
              owed = true;
          }
          shown = now;
          const asked = latest = {};
          const answer = await raise(intent, payload, ...rest);
          const unmarked = whole !== null && (answer?.data?.records ?? []).some((record) => !whole.has(String(record?.id)));
          if ((owed || unmarked) && asked === latest) {
              owed = false;
              drop();
          }
          return answer;
      };
  };

  // What is said instead of sending: the view shows the host's own sentence before its «Действие отменено.».
  const larenaMarksChanged = () => ({answer: 'refused', reason: 'not-confirmed',
      message: globalThis.document?.querySelector?.('[data-larena-selection-changed]')?.dataset?.larenaSelectionChanged
          || 'The marks have changed. Check them and repeat the action.'});
  // A record the person unticked never reaches a bulk action. sf-view before the fixed version repeats a write the host
  // asked to confirm (confirm_required) with the records of the first press and does not look at the marks again; and a
  // record unticked while the answer to a switch of the kind is on its way is marked again by the view itself.
  // The port goes through this block: outermost, over larenaKeepsSelection. Temporary: it is taken away with the first
  // sf-view that checks the marks itself, and does nothing but agree with it until then.
  const larenaUnticked = (view, raise) => {
      const WRITES = new Set(['bulk.apply_selected', 'bulk.apply_under_filter', 'record.mutate']);
      const KINDS = ['table', 'cards', 'board', 'calendar'];
      const kindNow = () => (KINDS.includes(view.layoutKind) ? view.layoutKind : 'table');
      const forAll = () => view.pagination?.actionForAll === true;
      // The table and the cards keep the marks of other pages too; a board and a calendar hold their own.
      const markedNow = () => {
          const kind = kindNow();
          return new Set([...(view.selection ?? []), ...(kind === 'table' || kind === 'cards' ? view.markedIds ?? [] : [])].map(String));
      };
      // One state for a view, however many times its port is set.
      const states = (globalThis.larenaUntickedStates ??= new WeakMap());
      let state = states.get(view);
      if (!state) {
          state = {asked: new Map(), said: {}, off: {}, offAll: {}, press: false, down: false, path: [], allAtPress: false};
          for (const kind of KINDS) Object.assign(state, {said: {...state.said, [kind]: new Set()}, off: {...state.off, [kind]: new Set()}, offAll: {...state.offAll, [kind]: new Set()}});
          states.set(view, state);
          const own = state;
          // A mark changes within the very press that changes it; the view puts its marks back in a task of its own.
          const page = view.ownerDocument;
          const press = (event) => {
              if (event.type === 'pointerdown') own.down = true;
              if (event.type === 'pointerup' || event.type === 'pointercancel') { own.down = false; return; }
              if (own.press) return;
              own.press = true;
              own.path = event.composedPath?.() ?? [];
              own.allAtPress = forAll();
              setTimeout(() => { own.press = false; }, 0);
          };
          for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown', 'keyup', 'change']) page?.addEventListener?.(type, press, true);
          for (const kind of KINDS) view.addEventListener?.(`sf-view-${kind}-select`, (event) => {
              // A list inside a record card of this list says its own marks.
              const list = event.target?.closest?.('sf-view, sf-data-view');
              if (list && list !== view) return;
              const now = new Set((Array.isArray(event.detail?.ids) ? event.detail.ids : []).map(String));
              // Taken off: pressed inside the list itself. A switch of the kind or a new page empties the list of its marks too,
              // and puts them back; those presses are outside it.
              if (own.press && own.path.includes(event.target)) {
                  for (const id of own.said[kind]) if (!now.has(id)) { own.off[kind].add(id); if (own.allAtPress) own.offAll[kind].add(id); }
              }
              // Marked anew: by any press, or while a card is held down on a phone.
              if (own.press || own.down) {
                  for (const id of now) if (!own.said[kind].has(id)) { own.off[kind].delete(id); own.offAll[kind].delete(id); }
              }
              own.said[kind] = now;
          }, true);
          // «All under the filter» chosen anew is a new choice. The view's own putting back of it says nothing.
          view.addEventListener?.('sf-pagination-action-for-all-change', (event) => { if (event.detail?.['action-for-all'] === true) own.offAll[kindNow()].clear(); }, true);
      }
      const plain = (value) => (Array.isArray(value) ? value.map(plain) : value && typeof value === 'object'
          ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, plain(value[key])])) : value ?? null);
      const keyOf = (intent, payload) => JSON.stringify([intent, payload?.action_id ?? null, (payload?.record_ids ?? []).map(String), plain(payload?.filters), payload?.search ?? null]);
      return async (intent, payload, options, ...rest) => {
          if (!WRITES.has(intent)) return raise(intent, payload, options, ...rest);
          const all = intent === 'bulk.apply_under_filter';
          const ids = (payload?.record_ids ?? []).map(String);
          const key = keyOf(intent, payload);
          // Of «all» only when it is chosen: a toolbar's action for everything found does not rest on it.
          const putBack = (chosen) => (all ? chosen && state.offAll[kindNow()].size > 0 : intent === 'bulk.apply_selected' && ids.some((id) => state.off[kindNow()].has(id)));
          if (!payload?.confirm) {
              if (putBack(forAll())) {
                  const words = globalThis.document?.querySelector?.('[data-larena-selection-stale]')?.dataset?.larenaSelectionStale;
                  return {answer: 'refused', reason: 'selection-stale', message: words || 'The list has changed. Mark the records again.'};
              }
              state.asked.delete(key);
              state.asked.set(key, {kind: kindNow(), marked: markedNow(), all: forAll()});
              if (state.asked.size > 8) state.asked.delete(state.asked.keys().next().value);
          }
          const first = state.asked.get(key);
          // Every record that was marked at the first press and is in the action is marked yet; for «all» every mark is, and
          // «all» itself. One marked since is not in the action and does not stop it; nor does a row's own menu look at marks.
          const stillMarked = () => {
              if (!first) return !putBack(forAll());
              if (first.kind !== kindNow() || putBack(first.all)) return false;
              const now = markedNow();
              // An action for everything found that was not started by «all» (a toolbar's «publish all») rests on no marks.
              const held = all ? (first.all ? [...first.marked] : []) : ids.filter((id) => first.marked.has(id));
              return held.every((id) => now.has(id)) && (!all || !first.all || forAll());
          };
          if (payload?.confirm && !stillMarked()) {
              state.asked.delete(key);
              return larenaMarksChanged();
          }
          const answer = await raise(intent, payload, {...options, stillMarked}, ...rest);
          // Kept after a refusal: a question that asks for a reason (reason_required, reason_invalid) sends the confirmed request again.
          if (answer?.answer !== 'refused') state.asked.delete(key);
          return answer;
      };
  };

  function connectTablePreferences(target, form, lifecycle) {
    if (!form?.dataset?.larenaTablePreferences) return;
    var state = JSON.parse(form.dataset.larenaTablePreferences);
    if (!state || !Number.isInteger(state.revision)) return;
    target.setTableSettings({columnSettings: state.columns || {}}, 'larena-preferences-load');
    // Column changes go where the page says: into the open saved view (with that view's revision)
    // or into the person's own layer.
    var settingsTarget = state.target && state.target.kind === 'saved_view' ? state.target : null;
    var revision = settingsTarget ? settingsTarget.revision : state.revision;
    var pending = Promise.resolve();
    var failed = false;
    var inFlight = 0;
    var status = form.querySelector('[data-larena-preferences-status]');
    var ru = document.documentElement.lang.startsWith('ru');
    function notice(message) {
      if (!status) return;
      status.hidden = false;
      status.textContent = message;
    }
    function offerRefresh() {
      if (!status || lifecycle.signal.aborted) return;
      var refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.textContent = ru ? 'Обновить ревизию' : 'Refresh revision';
      status.replaceChildren(document.createTextNode(ru
        ? 'Настройки изменились в другом окне. Ваш выбор остаётся на экране. '
        : 'Settings changed elsewhere. Your draft remains on screen. '), refresh);
      refresh.addEventListener('click', async function () {
        refresh.disabled = true;
        try {
          var response = await fetch(window.location.href, {credentials: 'same-origin',
            headers: {Accept: 'application/json'}, signal: lifecycle.signal});
          var fresh = await response.json();
          var layer = settingsTarget ? fresh.table_preferences?.target : fresh.table_preferences?.personal;
          if (!response.ok || fresh.status !== 'ok' || !Number.isInteger(layer?.revision)
            || (settingsTarget && (layer?.kind !== 'saved_view'
              || layer?.saved_view_id !== settingsTarget.saved_view_id))) throw new Error('preferences-refresh-rejected');
          revision = layer.revision;
          var retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = ru ? 'Сохранить мой вариант' : 'Save my draft';
          status.replaceChildren(document.createTextNode(ru
            ? 'Ревизия обновлена. Ваш вариант остаётся на экране. '
            : 'Revision refreshed. Your draft remains on screen. '), retry);
          retry.addEventListener('click', function () {
            failed = false;
            target.dispatchEvent(new CustomEvent('sf-view-table-save',
              {detail: {kind: 'columns', columnSettings: latest}}));
          }, {once: true, signal: lifecycle.signal});
        } catch (error) {
          if (!lifecycle.signal.aborted) {
            refresh.disabled = false;
            status.firstChild.textContent = ru
              ? 'Не удалось обновить ревизию. Ваш вариант остаётся на экране. '
              : 'Could not refresh the revision. Your draft remains on screen. ';
          }
        }
      }, {signal: lifecycle.signal});
    }
    window.addEventListener('beforeunload', function (event) {
      if (inFlight) { event.preventDefault(); event.returnValue = ''; }
    }, {signal: lifecycle.signal});
    // Only field columns are settings; the row actions column also reports a width.
    function fieldColumns(source) {
      var columns = JSON.parse(JSON.stringify(source || {}));
      var keys = form.dataset.larenaPreferenceKeys ? JSON.parse(form.dataset.larenaPreferenceKeys) : null;
      if (Array.isArray(keys)) {
        Object.keys(columns).forEach(function (key) { if (keys.indexOf(key) === -1) delete columns[key]; });
      }
      return columns;
    }
    var latest = fieldColumns(state.columns);
    connectSharedColumns(target, form, lifecycle, function () { return latest; });
    // save {kind: columns} (standard 1.3.8) carries the table's column settings.
    target.addEventListener('sf-view-table-save', function (event) {
      if (event.target !== target || lifecycle.signal.aborted || event.detail?.kind !== 'columns') return;
      var columns = fieldColumns(event.detail?.columnSettings);
      latest = columns;
      if (failed) return;
      inFlight += 1;
      notice(ru ? 'Сохраняем настройки столбцов…' : 'Saving column settings…');
      // Serialize changes so a resize followed by hide cannot overwrite a newer revision.
      pending = pending.then(async function () {
        if (failed) return;
        var response = await fetch(form.dataset.larenaPreferencesUrl, {
          method: 'POST', credentials: 'same-origin',
          headers: {'Content-Type': 'application/json', Accept: 'application/json',
            'X-CSRF-TOKEN': form.dataset.larenaPreferencesCsrf},
          body: JSON.stringify(settingsTarget
            ? {action: 'dataview.saved_view.layout',
              scope_ref: form.querySelector('[name="scope_ref"]').value,
              payload: {saved_view_id: settingsTarget.saved_view_id, base_revision: revision, columns: columns}}
            : {action: 'dataview.preferences.save',
              scope_ref: form.querySelector('[name="scope_ref"]').value,
              payload: {structure_id: form.querySelector('[name="structure_id"]').value,
                base_revision: revision, columns: columns}})
        });
        var receipt = await response.json();
        if (!response.ok || receipt.status !== 'ok') throw new Error(
          receipt.reason_code === 'cms_revision_conflict' ? 'preferences-conflict' : 'preferences-save-rejected');
        revision += 1;
      }).catch(function (error) {
        failed = true;
        if (error.message === 'preferences-conflict') offerRefresh();
      }).finally(function () {
        inFlight -= 1;
        if (failed) {
          if (!status?.querySelector('button')) notice(ru
            ? 'Настройки не сохранены. Перезагрузите страницу и повторите изменение.'
            : 'Settings were not saved. Reload the page and try the change again.');
        } else if (!inFlight) notice(ru ? 'Настройки столбцов сохранены.' : 'Column settings saved.');
      });
    });
  }

  // Column settings for everyone are saved only when a person asks for it, and only if the server
  // still holds the shared revision this page was rendered with.
  function connectSharedColumns(target, form, lifecycle, columns) {
    var panel = document.querySelector('[data-larena-shared-settings]');
    var button = panel?.querySelector('#admin-share-columns');
    if (!panel || !button) return;
    var status = form.querySelector('[data-larena-preferences-status]');
    var revision = Number.parseInt(panel.dataset.larenaSharedRevision || '0', 10);
    if (!Number.isInteger(revision)) return;
    function offerSharedRefresh() {
      if (!status) return;
      var ru = document.documentElement.lang.startsWith('ru');
      var refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.textContent = ru ? 'Обновить общую ревизию' : 'Refresh shared revision';
      status.replaceChildren(document.createTextNode(ru
        ? 'Общие настройки изменились. Ваш выбор остаётся на экране. '
        : 'Shared settings changed. Your draft remains on screen. '), refresh);
      refresh.addEventListener('click', async function () {
        refresh.disabled = true;
        try {
          var response = await fetch(window.location.href, {credentials: 'same-origin',
            headers: {Accept: 'application/json'}, signal: lifecycle.signal});
          var fresh = await response.json();
          if (!response.ok || fresh.status !== 'ok'
            || !Number.isInteger(fresh.table_preferences?.shared?.revision)) throw new Error('shared-refresh-rejected');
          revision = fresh.table_preferences.shared.revision;
          var retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = ru ? 'Применить мой вариант для всех' : 'Apply my draft for everyone';
          status.replaceChildren(document.createTextNode(ru
            ? 'Общая ревизия обновлена. Ваш вариант остаётся на экране. '
            : 'Shared revision refreshed. Your draft remains on screen. '), retry);
          retry.addEventListener('click', function () { button.click(); }, {once: true, signal: lifecycle.signal});
        } catch (error) {
          if (!lifecycle.signal.aborted) {
            refresh.disabled = false;
            status.firstChild.textContent = ru
              ? 'Не удалось обновить общую ревизию. Ваш вариант остаётся на экране. '
              : 'Could not refresh the shared revision. Your draft remains on screen. ';
          }
        }
      }, {signal: lifecycle.signal});
    }
    button.addEventListener('click', async function () {
      if (lifecycle.signal.aborted) return;
      button.setAttribute('disabled', '');
      try {
        var response = await fetch(form.dataset.larenaPreferencesUrl, {
          method: 'POST', credentials: 'same-origin', signal: lifecycle.signal,
          headers: {'Content-Type': 'application/json', Accept: 'application/json',
            'X-CSRF-TOKEN': form.dataset.larenaPreferencesCsrf},
          body: JSON.stringify({action: 'dataview.preferences.save_shared',
            scope_ref: form.querySelector('[name="scope_ref"]').value,
            payload: {structure_id: form.querySelector('[name="structure_id"]').value,
              base_revision: revision, columns: columns()}})
        });
        var receipt = await response.json();
        if (!response.ok || receipt.status !== 'ok') throw new Error(
          receipt.reason_code === 'cms_revision_conflict' ? 'shared-preferences-conflict' : 'shared-preferences-rejected');
        revision += 1;
        if (status) { status.hidden = false; status.textContent = panel.dataset.larenaSharedSaved || ''; }
      } catch (error) {
        if (lifecycle.signal.aborted) return;
        if (status) {
          status.hidden = false;
          if (error.message === 'shared-preferences-conflict') offerSharedRefresh();
          else status.textContent = panel.dataset.larenaSharedFailed || '';
        }
      } finally {
        button.removeAttribute('disabled');
      }
    }, {signal: lifecycle.signal});
  }

  function connectPagination(pagination, form, target, lifecycle, appendRows) {
    if (!form?.dataset?.larenaPaginationQuery) return;
    var query = JSON.parse(form.dataset.larenaPaginationQuery);
    if (!query || !query.structure_id || !query.scope_ref) return;
    function navigate(page, size) {
      if (!Number.isInteger(page) || page < 1 || page > 100000) return;
      if (![10, 20, 50, 100].includes(size)) return;
      var url = new URL(form.action, window.location.href);
      Object.entries(query).forEach(function (entry) {
        var key = entry[0], value = entry[1];
        if (value === null || value === undefined || value === '' || value === false) return;
        url.searchParams.set(key, value === true ? '1' : String(value));
      });
      url.searchParams.set('page', String(page));
      url.searchParams.set('per_page', String(size));
      window.location.assign(url.href);
    }
    pagination.addEventListener('sf-pagination-change', function (event) {
      if (event.target !== pagination) return;
      navigate(event.detail?.current, query.per_page || 20);
    }, {signal: lifecycle.signal});
    pagination.addEventListener('sf-pagination-size-change', function (event) {
      if (event.target !== pagination) return;
      navigate(1, event.detail?.['page-size']);
    }, {signal: lifecycle.signal});
    var fallback = pagination.querySelector('[data-larena-pagination-next]');
    var nextHref = fallback?.getAttribute('href') || null;
    if (fallback) fallback.remove();
    var loading = false;
    var status = form.querySelector('[data-larena-pagination-status]');
    var ru = document.documentElement.lang.startsWith('ru');
    pagination.addEventListener('sf-pagination-load-more', async function (event) {
      if (event.target !== pagination || loading || !nextHref) return;
      loading = true;
      // Every request of this instance is numbered; a response that is no longer the newest,
      // or that belongs to a disposed instance, is dropped instead of being applied.
      var issued = lifecycle.next();
      if (status) { status.hidden = false; status.textContent = ru ? 'Загружаем записи…' : 'Loading records…'; }
      try {
        var url = new URL(nextHref, window.location.href);
        if (url.origin !== window.location.origin) throw new Error('pagination-origin');
        var response = await fetch(url.href, {credentials: 'same-origin', headers: {Accept: 'text/html'}, signal: lifecycle.signal});
        if (!response.ok) throw new Error('pagination-response');
        if (!lifecycle.current(issued)) return;
        var html = await response.text();
        if (html.length > 2097152) throw new Error('pagination-size');
        // Parse the backend's existing JSON hydration contract; never insert its HTML or execute scripts.
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var nextForm = doc.querySelector('[data-larena-dataview-query]');
        var nextQuery = JSON.parse(nextForm?.dataset?.larenaPaginationQuery || 'null');
        if (!nextQuery || nextQuery.scope_ref !== query.scope_ref || nextQuery.structure_id !== query.structure_id)
          throw new Error('pagination-scope');
        var node = Array.from(nextForm.querySelectorAll('script[data-larena-smart-hydration]')).find(function (item) {
          return JSON.parse(item.textContent || '{}').component === 'sf-view-table';
        });
        var descriptor = JSON.parse(node?.textContent || 'null');
        if (!descriptor || !Array.isArray(descriptor.props?.data?.rows)) throw new Error('pagination-data');
        if (!lifecycle.current(issued)) return;
        appendRows(descriptor.props.data.rows);
        nextHref = nextForm.querySelector('[data-larena-pagination-next]')?.getAttribute('href') || null;
        pagination.setAttribute('current', String(nextQuery.page));
        pagination.setAttribute('total', String(descriptor.props.data.pagination.total));
        if (status) status.textContent = ru ? 'Записи загружены.' : 'Records loaded.';
      } catch (error) {
        if (lifecycle.signal.aborted) return;
        if (status) status.textContent = ru ? 'Не удалось загрузить записи. Повторите попытку.' : 'Could not load records. Try again.';
      } finally { loading = false; }
    }, {signal: lifecycle.signal});
    return {clearContinuation: function () { nextHref = null; }};
  }

  function connectCmsPort(target, form, lifecycle, acceptRows, pagination, paginationPort) {
    if (!form?.dataset?.larenaPortUrl?.startsWith('/')) return;
    var scope = form.querySelector('[name="scope_ref"]')?.value;
    var structure = form.querySelector('[name="structure_id"]')?.value;
    if (!scope || !structure) return;
    var status = form.querySelector('[data-larena-port-status]');
    var records = form.closest('[data-larena-minimal-cms]')?.querySelector('[data-larena-row-revisions]');
    var labels = {};
    try { labels = JSON.parse(form.dataset.larenaPortActionLabels || '{}'); } catch { labels = {}; }
    var ru = document.documentElement.lang.startsWith('ru');
    var latest = 0;
    function notice(kind) {
      if (!status || lifecycle.signal.aborted) return;
      status.hidden = false;
      status.dataset.state = kind;
      status.textContent = kind === 'loading' ? (ru ? 'Загружаем записи…' : 'Loading records…')
        : kind === 'empty' ? (ru ? 'Записей нет.' : 'No records.')
          : kind === 'error' ? (ru ? 'Не удалось загрузить записи. Предыдущий список сохранён.' : 'Could not load records. Previous records remain visible.')
            : (ru ? 'Записи загружены.' : 'Records loaded.');
    }
    function display(value) {
      if (value === null || value === undefined) return '';
      if (typeof value === 'string') return value;
      if (typeof value === 'number' || typeof value === 'boolean') return String(value);
      return JSON.stringify(value);
    }
    function tableRows(data) {
      var columns = Array.isArray(data.columns) ? data.columns.map(function (column) { return column.key; }) : [];
      var actionTypes = {
        'record.edit': ['edit', 'larena.record.edit', labels.edit || 'Edit'],
        'record.view': ['visibility', 'larena.record.view', labels.view || 'View'],
        'record.delete': ['delete', 'larena.record.delete', labels.delete || 'Delete'],
        'record.restore': ['restore', 'larena.record.restore', labels.restore || 'Restore'],
      };
      return data.records.map(function (record) {
        var row = {id: record.id};
        columns.forEach(function (key) { row[key] = display(record.values?.[key]); });
        row.actions = (record.actions || []).filter(function (action) { return actionTypes[action]; }).map(function (action) {
          var type = actionTypes[action];
          return {component: {type: 'button-icon', props: {kind: 'icon', appearance: 'ghost', scheme: 'on-surface',
            icon: type[0], value: type[1], ariaLabel: type[2]}}};
        });
        return row;
      });
    }
    target.addEventListener('sf-view-table-query', async function (event) {
      if (event.target !== target || lifecycle.signal.aborted || event.detail?.reason !== 'context') return;
      var sequence = event.detail?.sequence;
      var ids = event.detail?.context?.record_ids;
      if (!Number.isSafeInteger(sequence) || sequence < 1 || !Array.isArray(ids)) return;
      latest = sequence;
      notice('loading');
      try {
        var response = await fetch(form.dataset.larenaPortUrl, {
          method: 'POST', credentials: 'same-origin', signal: lifecycle.signal,
          headers: {'Content-Type': 'application/json', Accept: 'application/json',
            'X-CSRF-TOKEN': form.dataset.larenaPreferencesCsrf || ''},
          body: JSON.stringify({scope_ref: scope, structure_id: structure, intent: 'query.change',
            payload: {sequence: sequence, query: {record_ids: ids}}}),
        });
        var answer = await response.json();
        if (lifecycle.signal.aborted || sequence !== latest) return;
        if (!response.ok || answer.answer !== 'applied' || answer.sequence !== sequence
          || !Array.isArray(answer.data?.records) || !Array.isArray(answer.data?.columns)
          || !Number.isInteger(answer.data?.total)) throw new Error('port_query_unavailable');
        var projected = tableRows(answer.data);
        var normalized = normalizeTableRows(target, projected);
        if (!target.applyQueryResult?.(sequence, normalized)) return;
        acceptRows(projected, normalized);
        paginationPort?.clearContinuation();
        if (pagination) {
          pagination.setAttribute('current', '1');
          pagination.setAttribute('total', String(answer.data.total));
          pagination.setAttribute('selection-total', String(normalized.length));
          pagination.setAttribute('selected-count', '0');
          pagination.removeAttribute('show-action-for-all');
        }
        if (records) {
          records.dataset.larenaRowRevisions = JSON.stringify(Object.fromEntries(answer.data.records.map(function (record) {
            return [record.id, record.revision];
          })));
          records.dataset.larenaMatchedCount = String(answer.data.total);
          records.dataset.larenaBulkAll = '';
        }
        notice(normalized.length ? 'populated' : 'empty');
      } catch (error) {
        if (lifecycle.signal.aborted || sequence !== latest) return;
        target.setDataState?.('error');
        notice('error');
      }
    }, {signal: lifecycle.signal});
  }

  function normalizeTableRows(target, rows) {
    return (rows || []).map(function (row) {
        var wire = function (action) {
          var intent = action.component?.props?.value;
          if (intent !== 'larena.record.edit' && intent !== 'larena.record.view'
            && intent !== 'larena.record.delete' && intent !== 'larena.record.restore') return action;
          return Object.assign({}, action, {component: Object.assign({}, action.component, {
            props: Object.assign({}, action.component.props, {'@click': function (event) {
              event.preventDefault();
              event.stopPropagation();
              var url = new URL(window.location.href);
              url.searchParams.set('record_id', String(row.id));
              var operation = intent.replace('larena.record.', '');
              var mode = operation === 'restore' ? 'delete' : operation;
              url.searchParams.set('record_mode', mode);
              url.hash = mode === 'view' ? 'admin-record-view' : 'admin-record-editor';
              window.location.assign(url.href);
            }})
          })});
        };
        var actions = (row.actions || []).map(wire);
        var normalized = Object.assign({}, row, {actions: actions});
        // A cell may carry the same record intent, such as the linked record name.
        Object.keys(normalized).forEach(function (key) {
          var cell = normalized[key];
          if (key !== 'actions' && cell && typeof cell === 'object' && !Array.isArray(cell) && cell.component) {
            normalized[key] = wire(cell);
          }
        });
        if (actions.length && typeof target.getDefaultRowCell === 'function') {
          var settings = target.getDefaultRowCell({key: 'settings'}, normalized);
          settings.component.props['@click'] = function (event) {
            target.openContextMenu(event, {type: 'left', menu: 'row-settings', row: normalized,
              items: actions.filter(function (action) {
                return typeof action.component?.props?.['@click'] === 'function';
              }).map(function (action) {
                var props = action.component.props;
                return {component: 'sf-button', props: {appearance: 'ghost', scheme: 'on-surface',
                  text: props.ariaLabel, iconStart: props.icon,
                  '@click': function (click) {
                    target.closeContextMenu(false);
                    props['@click'](click);
                  }}};
              })});
          };
          normalized.settings = settings;
        }
        return normalized;
      });
  }

  // One lifecycle per hydrated instance: every listener, observer and request belongs to it, and
  // disposing the instance releases all of them without touching any other instance on the page.
  function instanceLifecycle(target) {
    if (target.larenaLifecycle) return target.larenaLifecycle;
    var controller = new AbortController();
    var observers = [];
    var lifecycle = {
      signal: controller.signal,
      sequence: 0,
      next: function () { lifecycle.sequence += 1; return lifecycle.sequence; },
      current: function (issued) { return issued === lifecycle.sequence && !controller.signal.aborted; },
      observe: function (observer) { observers.push(observer); return observer; },
      dispose: function () {
        if (controller.signal.aborted) return;
        controller.abort();
        observers.forEach(function (observer) { observer.disconnect(); });
        observers.length = 0;
        delete target.larenaLifecycle;
      },
    };
    target.larenaLifecycle = lifecycle;
    lifecycle.observe(new MutationObserver(function () {
      if (!target.isConnected) lifecycle.dispose();
    })).observe(document.documentElement, {childList: true, subtree: true});
    return lifecycle;
  }

  function hydrate(descriptor) {
    var target = document.getElementById(descriptor.target);
    if (!target || descriptor.component !== target.localName) {
      throw new Error('larena-smart-hydration-target-mismatch');
    }
    var lifecycle = instanceLifecycle(target);
    if (descriptor.component === 'sf-view-table') {
      if (typeof target.setTableData !== 'function') {
        throw new Error('larena-smart-table-api-unavailable');
      }
      var data = descriptor.props.data || {};
      var rows = normalizeTableRows(target, data.rows);
      target.setTableData(Object.assign({}, data, {rows: []}), 'larena-backend-hydration');
      // setRows normalizes system cells and binds their native row handlers.
      // Supplying raw rows through setTableData leaves the menu button inert.
      if (typeof target.setRows !== 'function') {
        throw new Error('larena-smart-table-rows-api-unavailable');
      }
      target.setRows(rows, 'larena-backend-hydration');
      // A slotted table belongs to sf-view. Its rows and listeners come from the
      // host port, never from the legacy single-table query and pagination bridge.
      if (target.closest('sf-view')) {
        target.setAttribute('data-larena-hydrated', 'true');
        return;
      }
      var workbench = target.closest('[data-larena-dataview-workbench]');
      // The Dataview workbench holds its query form beside the table; the CMS list wraps the table in it.
      var queryForm = (workbench && workbench.querySelector('[data-larena-dataview-query]'))
        || target.closest('form[data-larena-dataview-query]');
      connectTablePreferences(target, queryForm, lifecycle);
      var pagination = (workbench || queryForm) && (workbench || queryForm).querySelector('sf-pagination');
      var paginationPort = null;
      if (pagination) {
        var syncPaginationSelection = function () {
          var selected = target.querySelectorAll('tbody td[data-key="select"] input[type="checkbox"][value]:checked').length;
          pagination.setAttribute('selected-count', String(selected));
          pagination.setAttribute('selection-total', String(rows.length));
        };
        paginationPort = connectPagination(pagination, queryForm, target, lifecycle, function (incoming) {
          var ids = new Set((data.rows || []).map(function (row) { return String(row.id); }));
          data.rows = (data.rows || []).concat(incoming.filter(function (row) {
            if (ids.has(String(row.id))) return false;
            ids.add(String(row.id)); return true;
          }));
          rows = normalizeTableRows(target, data.rows);
          target.setRows(rows, 'larena-page-append');
          pagination.setAttribute('selection-total', String(rows.length));
        });
        pagination.setAttribute('selected-count', '0');
        pagination.setAttribute('selection-total', String(rows.length));
        // Smart Table owns row checkbox changes internally and rerenders their
        // checked attributes without publishing a composed selection event.
        // Observe that rendered projection so async and appended rows remain
        // reflected in the adjacent pagination component.
        var selectionSyncTimer = null;
        lifecycle.observe(new MutationObserver(function (mutations) {
          if (mutations.some(function (mutation) {
            return mutation.type === 'childList' || mutation.attributeName === 'checked';
          })) {
            clearTimeout(selectionSyncTimer);
            selectionSyncTimer = setTimeout(syncPaginationSelection, 0);
          }
        })).observe(target, {subtree: true, childList: true, attributes: true, attributeFilter: ['checked']});
        // select {ids} (standard 1.3.8): the marked rows of this page.
        target.addEventListener('sf-view-table-select', function (event) {
          if (event.target !== target) return;
          var ids = event.detail?.ids;
          if (!Array.isArray(ids) || ids.length > rows.length) return;
          pagination.setAttribute('selected-count', String(ids.length));
          pagination.setAttribute('selection-total', String(rows.length));
        }, {signal: lifecycle.signal});
      }
      connectCmsPort(target, queryForm, lifecycle, function (projected, normalized) {
        data.rows = projected;
        rows = normalized;
      }, pagination, paginationPort);
    }
    target.setAttribute('data-larena-hydrated', 'true');
  }

  function applyNativeInputAttributes(target) {
    if (!target || target.localName !== 'sf-input') return;
    var input = target.querySelector('input');
    if (!input) return;
    ['autocomplete'].forEach(function (attribute) {
      if (target.hasAttribute(attribute)) {
        input.setAttribute(attribute, target.getAttribute(attribute) || '');
      } else {
        input.removeAttribute(attribute);
      }
    });
  }

  function syncNativeInputAttributes(root) {
    var scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    if (root && root.localName === 'sf-input') applyNativeInputAttributes(root);
    if (root && typeof root.closest === 'function') applyNativeInputAttributes(root.closest('sf-input'));
    scope.querySelectorAll('sf-input').forEach(applyNativeInputAttributes);
  }

  function applyReadOnlyTable(target) {
    if (!target || target.localName !== 'sf-view-table' || !target.closest('[data-larena-read-only="true"]')) return;
    // toolbar="false" hides the built-in toolbar (sf-view-table setting toolbar); no internal class is touched.
    ['selectable', 'settings', 'actions', 'toolbar'].forEach(function (attribute) {
      if (target.getAttribute(attribute) !== 'false') target.setAttribute(attribute, 'false');
    });
  }

  function syncReadOnlyTables(root) {
    var scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    if (root && root.localName === 'sf-view-table') applyReadOnlyTable(root);
    if (root && typeof root.closest === 'function') applyReadOnlyTable(root.closest('sf-view-table'));
    scope.querySelectorAll('[data-larena-read-only="true"] sf-view-table').forEach(applyReadOnlyTable);
  }

  // The list's port declared in the element (a data-sf-port island; SF.EarlyPort, Framework core runtime): Core sent
  // the list's first call while the component code was loading. A connector's first query takes that answer when it
  // is the call the connector would send itself: the same endpoint, port edition and body (the asker's sequence and
  // reason aside). Any other first query lets the early call go, and the connector asks as always. Without
  // SF.EarlyPort or an island nothing changes. The answer is the one the port gave, with the asker's sequence.
  var earlyAsked = new WeakSet();
  var portAnswers = ['applied', 'conflict', 'refused', 'unavailable'];
  function earlyPortAnswer(view, version, url, intent, payload, body) {
    var early = window.SF && window.SF.EarlyPort;
    if (!early || typeof early.take !== 'function' || intent !== 'query.change' || earlyAsked.has(view)) return Promise.resolve(null);
    earlyAsked.add(view);
    var island = Array.prototype.find.call(view.children || [], function (child) {
      return child.localName === 'script' && child.hasAttribute('data-sf-port');
    });
    var spec;
    try { spec = JSON.parse(island ? island.textContent || 'null' : 'null'); } catch { spec = null; }
    if (!spec || typeof spec.port !== 'string' || typeof spec.url !== 'string') return Promise.resolve(null);
    var canonical = typeof early.canonical === 'function' ? early.canonical : JSON.stringify;
    var bare = function (sent) {
      var copy = {...(sent && typeof sent === 'object' ? sent : {})};
      copy.payload = {...(copy.payload && typeof copy.payload === 'object' ? copy.payload : {})};
      delete copy.payload.sequence;
      delete copy.payload.reason;
      // No filters is no filters, printed as a list or as an object, as Core's own matching rule has it (early-port.js):
      // a list that answered echo.filters `[]` (PHP's empty array) asked with it on a reload and was asked twice.
      var query = copy.payload.query;
      if (query && typeof query === 'object' && Array.isArray(query.filters) && query.filters.length === 0) {
        copy.payload.query = {...query, filters: {}};
      }
      return canonical(copy);
    };
    var same = false;
    try {
      same = new URL(spec.url, window.location.href).href === new URL(url, window.location.href).href
        && spec.version === version && Boolean(spec.first && spec.first.body) && bare(spec.first.body) === bare(body);
    } catch { same = false; }
    // Asked with a payload no early call has, the early call is let go (taken once, matched or not).
    var taken = early.take({port: spec.port, version: spec.version, url: spec.url, intent: intent,
      payload: same ? payload : {sequence: payload?.sequence, larena_early_port: 'another-call'}});
    if (!taken || typeof taken.then !== 'function') return Promise.resolve(null);
    return taken.then(function (answer) {
      return answer && portAnswers.includes(answer.answer) ? answer : null;
    }, function () { return null; });
  }
  window.LarenaEarlyPort = Object.freeze({answer: earlyPortAnswer});

  function connectCmsComposite(view) {
    var form = view.closest('form[data-larena-dataview-query]');
    var records = view.closest('[data-larena-row-revisions]');
    if (!form || !records || !form.dataset.larenaPortUrl?.startsWith('/')) return;
    var storageWorkbench = records.dataset.larenaStorageWorkbenchComposite === '1';
    // A list whose page asks for it keeps the open saved view in its query (the Storage section).
    var openViewInQuery = records.dataset.larenaOpenViewInQuery === '1';
    var scope = form.querySelector('[name="scope_ref"]')?.value;
    var structure = form.querySelector('[name="structure_id"]')?.value;
    if (!scope || !structure || view.dataset.larenaPortConnected === 'true') return;
    var endpoint = new URL(form.dataset.larenaPortUrl, window.location.href);
    if (endpoint.origin !== window.location.origin) return;
    var field = function (name) { return form.elements.namedItem(name); };
    var parse = function (value, fallback) {
      try { return JSON.parse(value); } catch { return fallback; }
    };
    var page = parse(form.dataset.larenaPaginationQuery || 'null', {}) || {};
    var sortField = field('sort_field')?.value || page.sort_field || '';
    var chosenFilters = parse(field('filters')?.value || page.filters || '{}', {});
    var current = {
      filters: chosenFilters, search: field('search')?.value || page.search || '',
      sort: sortField ? [{key: sortField, direction: (field('sort_direction')?.value || page.sort_direction) === 'desc' ? 'desc' : 'asc'}] : [],
      page: Number(page.page) || 1, per_page: Number(page.per_page) || 20,
    };
    if (field('dataview_id')?.value) current.dataview_id = field('dataview_id').value;
    if (field('include_deleted')?.value === '1') current.include_deleted = true;
    if (storageWorkbench && field('include_archived')?.value === '1') current.include_archived = true;
    if (field('loaded_saved_view_id')?.value) current.saved_view_id = field('loaded_saved_view_id').value;
    // A list with the person's saved filters opened by its address says which one is open (none, for conditions that
    // came with the address), so the person's default one does not take their place.
    if (Object.hasOwn(page, 'saved_filter')) current.saved_filter = page.saved_filter;
    if (Array.isArray(page.filters_chosen)) current.filters_chosen = page.filters_chosen;
    view.query = current;
    var table = view.table;
    if (view.pagination && records.dataset.larenaBulkAll === '1') {
      view.pagination.setAttribute('show-action-for-all', '');
    }
    if (table && typeof table.setFilterFields === 'function') {
      var fields = parse(records.dataset.larenaFilterFields || '[]', []);
      if (Array.isArray(fields)) table.setFilterFields(fields);
    }
    var actions = {'record.view': 'view', 'record.edit': 'edit', 'record.delete': 'delete',
      'record.restore': 'restore'};
    var latestQuerySequence = null;
    // The table's save form has «Save for all»; the composite does not pass it on with the view, so
    // the page keeps it for the save of that view that follows.
    var saveForAll = null;
    view.addEventListener?.('sf-view-table-template-save', function (event) {
      // The table names what it saves as a list of one; an earlier one sent the view itself.
      var detail = Array.isArray(event.detail?.templates) ? event.detail.templates[0] : event.detail;
      var flag = detail?.data?.template_save_for_all;
      saveForAll = detail ? {key: detail.key, shared: flag === true || flag === '1' || flag === 'on'} : null;
    }, true);
    var syncMatchedCount = function (total) {
      var count = String(total);
      records.dataset.larenaMatchedCount = count;
      if (storageWorkbench) {
        var heading = records.closest?.('.larena-workbench-records')?.querySelector('.larena-workbench-section-header p');
        if (heading && /\d[\d\s.,]*\s*$/.test(heading.textContent || '')) {
          heading.textContent = heading.textContent.replace(/\d[\d\s.,]*\s*$/, count);
        }
      }
      var badge = document.getElementById('admin-record-count');
      if (!badge) return;
      var oldCount = badge.getAttribute('text');
      var label = badge.getAttribute('aria-label');
      if (oldCount && label?.endsWith(oldCount)) {
        badge.setAttribute('aria-label', label.slice(0, -oldCount.length) + count);
      }
      // The badge renders its own text from the attribute; writing into its markup breaks its renderer.
      badge.setAttribute('text', count);
    };
    var recordAddress = function (id) {
      var url = new URL(window.location.href);
      url.searchParams.set('record_id', id);
      url.searchParams.set('record_mode', 'view');
      return url.pathname + url.search;
    };
    var projectRecord = function (record, keys) {
      // The host supplies Property/owner-projected display cells. Raw reference IDs
      // in record.values are never placed into the table DOM.
      if (!record || !record.display_values || Array.isArray(record.display_values)) {
        throw new Error('port_display_projection_missing');
      }
      var row = {id: record.id, revision: record.revision,
        actions: storageWorkbench ? [] : (record.actions || []).map(function (action) { return actions[action]; }).filter(Boolean)};
      keys.forEach(function (key) { row[key] = record.display_values[key] ?? null; });
      // The record's own address, the one «view» opens here (navigateRecord) and «Copy link» copies from the open
      // card: the view draws the title cell of such a record as a real link; a plain click still opens the card here.
      if (row.actions.includes('view') && typeof record.id === 'string' && record.id !== '') row.href = recordAddress(record.id);
      return row;
    };
    var project = function (data) {
      if (!Array.isArray(data?.records) || !Array.isArray(data?.columns) || !Number.isSafeInteger(data?.total)) {
        throw new Error('port_projection_invalid');
      }
      var keys = data.columns.map(function (column) { return column.key; });
      var projected = data.records.map(function (record) { return projectRecord(record, keys); });
      records.dataset.larenaRowRevisions = JSON.stringify(Object.fromEntries(data.records.map(function (record) {
        return [record.id, record.revision];
      })));
      syncMatchedCount(data.total);
      if (storageWorkbench) {
        var legacy = records.closest?.('.larena-workbench-records')?.querySelector('[data-larena-storage-legacy]');
        if (legacy) legacy.open = false;
      }
      return {...data, records: projected};
    };
    var navigateRecord = function (id, mode, structureId, ticket) {
      var url = new URL(window.location.href);
      if (structureId) url.searchParams.set('structure_id', structureId);
      if (id) url.searchParams.set('record_id', id);
      else url.searchParams.delete('record_id');
      url.searchParams.set('record_mode', mode);
      url.hash = mode === 'view' ? 'admin-record-view' : 'admin-record-editor';
      // The record panel opens over the list in place when the admin page offers it, for the opening that holds ticket.
      if (window.LarenaRecordPanel && window.LarenaRecordPanel.open(url.href, ticket === undefined ? undefined : {ticket: ticket})) return;
      window.location.assign(url.href);
    };
    // A record a person asked to open is never left unopened without a word: when the port refuses, does not answer,
    // or the panel does not show the record in time, the page follows the record's own address (the one its title
    // link carries) and says why in the console. Release check 1.7.63: a visible title link did nothing.
    var RECORD_OPEN_WAIT = 8000;
    var openWatch = null;
    var followRecordAddress = function (id, why) {
      if (openWatch) { window.clearTimeout?.(openWatch.timer); openWatch = null; }
      if (new URL(window.location.href).searchParams.get('record_id') === id) return;
      if (typeof console !== 'undefined') console.warn('larena: record ' + id + ' did not open here (' + why + '); following its address');
      window.location.assign(recordAddress(id));
    };
    var watchRecordOpen = function (id, ask) {
      if (openWatch) window.clearTimeout?.(openWatch.timer);
      var watch = {id: id, timer: null};
      openWatch = watch;
      if (typeof window.setTimeout !== 'function') return;
      watch.timer = window.setTimeout(function () {
        // A record opened after this one (here, by its link, or a close) ends the wait without a word.
        if (openWatch === watch && ask.current()) followRecordAddress(id, 'no record in ' + RECORD_OPEN_WAIT + ' ms');
      }, RECORD_OPEN_WAIT);
    };
    // Only the record asked last is opened (Z-046, повтор). Every open of records, every «edit» and every «Create» takes
    // a ticket the moment it is asked; a port answer that comes back when its ticket is no longer the last opens
    // nothing and follows no address, whether the later opening has finished or not. The view still gets the answer as
    // it came. Where the admin page has its record panel the ticket is the panel's (LarenaRecordPanel.reserve), so a
    // record opened by its link, by «Назад» or a close also ends the earlier asks; without the panel the list counts
    // its own asks.
    var latestRecordAsk = 0;
    var takeRecordTicket = function () {
      var panel = window.LarenaRecordPanel;
      if (panel && typeof panel.reserve === 'function' && typeof panel.isCurrent === 'function') {
        var ticket = panel.reserve();
        return {ticket: ticket, current: function () { return panel.isCurrent(ticket) === true; }};
      }
      var own = ++latestRecordAsk;
      return {ticket: undefined, current: function () { return own === latestRecordAsk; }};
    };
    var permissions = parse(records.dataset.larenaPortCapabilities || '[]', []);
    var keepsFilters = Array.isArray(permissions) && permissions.includes('saved-filters');
    // The list head names the view on screen, and takes the first saved one for it when none is open. The list without
    // a view is one of them there: «All records», which is not stored.
    var withAllRecords = function (answer) {
      var views = answer?.data?.saved_views;
      if (view.getAttribute?.('head') !== 'list' || !Array.isArray(views)
        || views.some(function (entry) { return entry?.key === 'default'; })) return answer;
      var label = document.querySelector?.('[data-larena-all-records]')?.dataset?.larenaAllRecords || 'All records';
      return {...answer, data: {...answer.data, saved_views: [{key: 'default', label: label, level: 'system', default: true, revision: 0,
        query: {filters: {}, search: '', sort: []}, roles: {}, layout: {columns: []}, settings: {}, data: {}}].concat(views)}};
    };
    var shownRecords = [];
    // The query of the shown rows; "Show more" appends the next pages of the same query.
    var listQuery = current;
    var post = async function (intent, sent, signal) {
      var response = await fetch(endpoint.href, {method: 'POST', credentials: 'same-origin', signal: signal,
        headers: {'Content-Type': 'application/json', Accept: 'application/json',
          'X-CSRF-TOKEN': form.dataset.larenaPreferencesCsrf || ''},
        body: JSON.stringify({scope_ref: scope, structure_id: structure, intent: intent, payload: sent})});
      var answer = await response.json();
      if (!portAnswers.includes(answer?.answer)) {
        throw new Error('port_answer_invalid');
      }
      return answer;
    };
    // After the record panel saved a record, only that row is written again: the page that holds
    // it is asked once and the row is patched into the table (updateRecord). A record the shown
    // rows do not hold (a new one, or one that left the filter) asks the table for its page again.
    view.larenaRefreshRecord = async function (id) {
      var key = String(id || '');
      var index = shownRecords.findIndex(function (row) { return String(row.id) === key; });
      if (!key || index < 0) { view.refresh?.('record-unknown'); return false; }
      var perPage = Number(listQuery?.per_page) || 20;
      var asked = {...listQuery, page: (Number(listQuery?.page) || 1) + Math.floor(index / perPage)};
      try {
        var answer = await post('query.change', {sequence: Number.MAX_SAFE_INTEGER, query: asked});
        var columns = Array.isArray(answer?.data?.columns) ? answer.data.columns.map(function (column) { return column.key; }) : null;
        var record = columns && Array.isArray(answer.data.records)
          ? answer.data.records.find(function (item) { return String(item?.id) === key; }) : null;
        if (answer.answer !== 'applied' || !record) { view.refresh?.('record-unknown'); return false; }
        var row = projectRecord(record, columns);
        if (Number.isSafeInteger(answer.data.total)) syncMatchedCount(answer.data.total);
        shownRecords[index] = row;
        records.dataset.larenaRowRevisions = JSON.stringify(Object.fromEntries(shownRecords.map(function (item) {
          return [item.id, item.revision];
        })));
        return view.updateRecord?.(row.id, row) === true;
      } catch {
        view.refresh?.('record-unknown');
        return false;
      }
    };
    // The edition of the data view port the admin speaks comes with the page (meta larena-port-editions, the pinned release).
    let edition;
    try { edition = JSON.parse(document.querySelector?.('meta[name="larena-port-editions"]')?.content || '{}')['simai.dataview-port']; } catch { edition = undefined; }
    view.setHostPort({version: edition, capabilities: Array.isArray(permissions) ? permissions : [],
    raise: larenaUnticked(view, larenaKeepsSelection(view, async function (intent, payload, options) {
      if (intent === 'query.change') latestQuerySequence = payload?.sequence;
      // A linked value of a cell (record.open {field, value, href}) opens its record in the admin's panel, with no
      // page load; an address the panel does not take opens as a page.
      if (intent === 'record.open' && !Array.isArray(payload?.record_ids) && typeof payload?.href === 'string') {
        var linked;
        try { linked = new URL(payload.href, window.location.href); } catch (error) { return {answer: 'refused', reason: 'href_invalid'}; }
        if (linked.origin !== window.location.origin) return {answer: 'refused', reason: 'href_foreign'};
        var panel = window.LarenaRecordPanel;
        if (!(panel?.open?.(linked.toString()) || panel?.push?.(linked.toString()))) window.location.assign(linked.toString());
        return {answer: 'applied'};
      }
      if ((intent === 'record.mutate' && payload?.action_id === 'delete')
        || intent === 'bulk.apply_selected' || intent === 'bulk.apply_under_filter') {
        // One record from its row menu, or several: the message says which, with their number.
        var single = intent === 'record.mutate';
        var count = single ? 1 : (intent === 'bulk.apply_under_filter' ? Number(records.dataset.larenaMatchedCount) || 0
          : (Array.isArray(payload?.record_ids) ? payload.record_ids.length : 0));
        var message = (single && records.dataset.larenaConfirmRecordDelete)
          || (intent === 'bulk.apply_under_filter' && records.dataset.larenaConfirmBulkDeleteAll)
          || records.dataset.larenaConfirmBulkDelete || 'Confirm this action?';
        message = message.replace(':count', String(count));
        // The admin's question window; the browser's own only on a page without it. «Отмена» is the person's answer, not a
        // failure of the records: the data view keeps quiet about `not-confirmed`.
        var agreed = typeof window.LarenaAsk === 'function' ? await window.LarenaAsk(message, {danger: true}) : window.confirm(message);
        if (!agreed) return {answer: 'refused', reason: 'not-confirmed'};
        // A record unticked while the question stood is not written to.
        if (options?.stillMarked?.() === false) return larenaMarksChanged();
      }
      // One record asked to open (its title, a double click, «view» of its menu): watched until it is on screen.
      var openedId = intent === 'record.open' && Array.isArray(payload?.record_ids) && payload.record_ids.length === 1
        && typeof payload.record_ids[0] === 'string' && payload.record_ids[0] !== '' ? payload.record_ids[0] : null;
      var recordAsk = null;
      if (intent === 'record.open' && Array.isArray(payload?.record_ids)) {
        recordAsk = takeRecordTicket();
        if (openedId) watchRecordOpen(openedId, recordAsk);
        // Several records at once are not watched, and the wait for a record asked before them is over.
        else if (openWatch) { window.clearTimeout?.(openWatch.timer); openWatch = null; }
      } else if ((intent === 'record.mutate' && payload?.action_id === 'edit') || intent === 'view.create_record') {
        recordAsk = takeRecordTicket();
        // An «edit» or a «Create» asked after an open ends the wait for that open's record.
        if (openWatch) { window.clearTimeout?.(openWatch.timer); openWatch = null; }
      }
      var askedLast = function () { return recordAsk !== null && recordAsk.current(); };
      var sent = {...payload};
      if (intent === 'view.save') {
        sent = {key: payload?.key, query: payload?.query || {}};
        if (typeof payload?.label === 'string' && payload.label.trim()) sent.label = payload.label.trim();
        if (Number.isInteger(payload?.revision)) sent.revision = payload.revision;
        for (var property of ['roles', 'layout', 'settings']) {
          if (payload && Object.hasOwn(payload, property)) sent[property] = payload[property];
        }
        if (saveForAll && saveForAll.key === payload?.key && saveForAll.shared) sent.target = 'shared';
        saveForAll = null;
      }
      // A view keeps how to show, not what: the conditions on screen and the open saved filter go along with it.
      if (intent === 'view.open' && keepsFilters) {
        sent.query = {filters: view.query?.filters || {}, saved_filter: view.query?.saved_filter ?? null, search: view.query?.search || ''};
        if (Array.isArray(view.query?.filters_chosen)) sent.query.filters_chosen = view.query.filters_chosen;
      }
      // While a saved view is open in such a list, a column change is saved into that view.
      if (openViewInQuery && intent === 'settings.save_personal' && typeof view.query?.saved_view_id === 'string') {
        sent.saved_view_id = view.query.saved_view_id;
      }
      if (intent === 'bulk.apply_selected' || intent === 'bulk.apply_under_filter') {
        if (sent.action_id === 'bulk_delete') sent.action_id = 'archive';
        // The person confirmed the selection in the dialog above; the host port reads that as its confirmation.
        if (intent === 'bulk.apply_selected') sent.confirmed = true;
        // The composite names the filters of an action under the filter; the search narrows the same list,
        // so the host counts what the person saw.
        if (intent === 'bulk.apply_under_filter' && typeof view.query?.search === 'string') sent.search = view.query.search;
      }
      try {
        // The list's first query may already be answered by the early call Core sent for it.
        var answer = await earlyPortAnswer(view, edition, endpoint.href, intent, sent,
          {scope_ref: scope, structure_id: structure, intent: intent, payload: sent})
          || await post(intent, sent, options?.signal);
        // The composite drops an obsolete reply after raise resolves; host-owned counters
        // and row revisions must wait for that same newest query. An answer without rows (the new
        // column settings after a save) goes to the data view as it is.
        if (answer.answer === 'applied' && answer.data && Array.isArray(answer.data.records)
          && (intent !== 'query.change' || payload?.sequence === latestQuerySequence)) {
          answer.data = project(answer.data);
          if (intent === 'query.change') {
            // The data view adds the rows of "Show more" under the shown ones; the revisions of
            // every shown row stay known, so a bulk action on earlier rows still checks them.
            shownRecords = payload?.reason === 'show-more' ? shownRecords.concat(answer.data.records) : answer.data.records;
            if (payload?.reason !== 'show-more' && payload?.query) {
              // The host may have opened the list with the person's default saved filter: the rows are that filter's.
              var filtered = answer.data.echo?.saved_filter != null;
              listQuery = filtered ? {...payload.query, saved_filter: answer.data.echo.saved_filter, filters: answer.data.echo.filters || {}} : payload.query;
            }
            records.dataset.larenaRowRevisions = JSON.stringify(Object.fromEntries(shownRecords.map(function (row) {
              return [row.id, row.revision];
            })));
          }
        }
        if (openViewInQuery && (intent === 'view.open' || intent === 'view.delete')) {
          // The Storage list keeps the open saved view in its query: the queries that follow show
          // that view's column layout. Deleting it, or opening something else, leaves it.
          var opened = {...(view.query || {})};
          // «All records» is the list without a saved view: a column change made there is the list's own, not a view's.
          var stored = payload?.key !== 'default'
            || answer.data?.saved_views?.some?.(function (entry) { return entry?.key === 'default'; }) === true;
          if (intent === 'view.open' && answer.answer === 'applied' && stored) opened.saved_view_id = payload?.key;
          else if (intent === 'view.open' || (answer.answer === 'applied' && opened.saved_view_id === payload?.key)) delete opened.saved_view_id;
          view.query = opened;
        }
        if (answer.answer === 'applied' && intent === 'record.open') {
          if (askedLast()) navigateRecord(payload.record_ids[0], 'view', null, recordAsk.ticket);
        } else if (openedId && askedLast() && openWatch?.id === openedId) {
          followRecordAddress(openedId, 'the port answered ' + answer.answer + (answer.reason ? ' ' + answer.reason : ''));
        }
        if (answer.answer === 'applied' && intent === 'record.mutate' && payload.action_id === 'edit' && askedLast()) {
          navigateRecord(payload.record_ids[0], 'edit', null, recordAsk.ticket);
        }
        if (answer.answer === 'applied' && intent === 'view.create_record' && askedLast()) {
          // A composite «Create» item may name another structure (a section from the catalog list).
          var created = parse(view.dataset.larenaCreateItems || '[]', []);
          var item = Array.isArray(created) ? created.find(function (entry) { return entry && entry.id === payload?.item; }) : null;
          // An item may carry the address the host built for it (the Storage section keeps the storage in its path).
          if (item && typeof item.href === 'string' && item.href.startsWith('/admin/')) {
            var target = new URL(item.href, window.location.href);
            if (!(window.LarenaRecordPanel && target.pathname === window.location.pathname
              && window.LarenaRecordPanel.open(target.href, recordAsk.ticket === undefined ? undefined : {ticket: recordAsk.ticket}))) {
              window.location.assign(target.href);
            }
          } else {
            navigateRecord('', 'create', item && typeof item.structure_id === 'string' ? item.structure_id : null, recordAsk.ticket);
          }
        }
        return withAllRecords(answer);
      } catch (error) {
        if (options?.signal?.aborted) throw error;
        if (openedId && askedLast() && openWatch?.id === openedId) followRecordAddress(openedId, 'the port did not answer: ' + (error?.message || 'port_unavailable'));
        return {answer: 'unavailable', reason: error?.message || 'port_unavailable'};
      }
    }))});
    view.dataset.larenaPortConnected = 'true';
    if (storageWorkbench) {
      var surface = records.querySelector?.('[data-larena-composite-surface]');
      if (surface) surface.hidden = false;
    }
  }

  new MutationObserver(function (mutations) {
    mutations.forEach(function (mutation) {
      if (mutation.type === 'attributes') {
        applyNativeInputAttributes(mutation.target);
        applyReadOnlyTable(mutation.target);
        return;
      }
      mutation.addedNodes.forEach(function (node) {
        if (node instanceof Element) {
          syncNativeInputAttributes(node);
          syncReadOnlyTables(node);
        }
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['autocomplete', 'data-larena-read-only', 'selectable', 'settings', 'actions'] });

  async function boot() {
    // Each part starts as soon as its own component is defined: a list asks for its data the moment sf-view is
    // there, never after the fields or other tables (that wait alone held the rows back by 1.3-1.8 s).
    var parts = [];
    if (document.querySelector('sf-view')) {
      parts.push(customElements.whenDefined('sf-view').then(function () {
        document.querySelectorAll('sf-view').forEach(connectCmsComposite);
      }));
    }
    var descriptors = document.querySelectorAll('script[type="application/json"][data-larena-smart-hydration]');
    Array.prototype.forEach.call(descriptors, function (node) {
      if (node.dataset.larenaHydrated === 'true') return;
      var descriptor = JSON.parse(node.textContent || '{}');
      node.dataset.larenaHydrated = 'true';
      parts.push(customElements.whenDefined(descriptor.component).then(function () { hydrate(descriptor); }));
    });
    if (document.querySelector('sf-input')) {
      parts.push(customElements.whenDefined('sf-input').then(function () { syncNativeInputAttributes(document); }));
    }
    if (document.querySelector('[data-larena-read-only="true"] sf-view-table')) {
      parts.push(customElements.whenDefined('sf-view-table').then(function () { syncReadOnlyTables(document); }));
    }
    await Promise.all(parts);
    window.dispatchEvent(new CustomEvent('larena-smart-ready'));
    document.documentElement.dataset.larenaSmartReady = 'true';
  }

  // A record panel loaded into the page later hydrates its own Smart elements the same way.
  window.LarenaSmartBridge = Object.freeze({
    hydrate: boot,
    // The record panel saved a record: write its row again in every list connected to the port.
    // Without a record id (a create, delete or restore) the lists ask for their page again.
    // drawn, when given, is told of each list that has read its page again.
    refreshRecord: function (id, drawn) {
      // Only lists answered by a port can ask again; a list with rows in place cannot. A records list rewrites the one
      // row it knows; any other connected list (a host port's: the fields of a storage, the users) reads its page again,
      // so a field added in the panel shows in the list at once.
      var views = Array.prototype.slice.call(document.querySelectorAll('sf-view[data-larena-port-connected="true"]'))
        .filter(function (view) { return typeof view.larenaRefreshRecord === 'function' || typeof view.refresh === 'function'; });
      views.forEach(function (view) {
        if (id && typeof view.larenaRefreshRecord === 'function') void view.larenaRefreshRecord(id);
        else {
          var read = view.refresh?.('record-saved');
          if (typeof drawn === 'function') Promise.resolve(read).then(function () { drawn(view); }, function () {});
        }
      });
      return views.length > 0;
    },
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
  // A content region swapped in by the admin's region navigation (interface fragments) brings new lists and
  // Smart elements; they are hydrated and connected the same way. What is already done is skipped.
  if (typeof document.addEventListener === 'function') document.addEventListener('sf-region-load', function () { void boot(); });
})();
