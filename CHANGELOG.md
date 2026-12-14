# Changelog

- Runtime lock: the View set moves to `view-5440809a1c9b` (@simai-studio/view 1.27.0: sf-view-properties 1.39.0, sf-view 1.51.1), built over `ui-1528362d8563` and accepted over the pinned GB34 `ui-56abd2750024` by its pair range. sf-view-properties gets the `section` attribute and announces the open tab with `sf-view-properties-section`, which larena-admin#98 (`claude/record-section-url`) writes into the panel's address. The admin page loads sf-view-properties from this View set (`view/smart/view-properties`; no Pro set is pinned). Chart, Admin and Editor, the free release and the registry are unchanged. Written by `scripts/repin-kits.py write` from the sets' release files; no Larena code edited; tests name the new identities. larena/admin repins the `runtime-lock.json` digest; Root's release manifest follows (`claude/view-1-27`).
- `ui.input` passes `error-message` to sf-input (Framework review): the field could be marked `invalid` but had no way to say what is wrong. The manifest takes `error-message` (string, up to 255) beside `hint`, as `ui.file_upload` does; the pinned sf-input shows it under the field in place of the hint while the field is invalid. The atlas gets the matching control and example. Tests: `SmartManagerTest` (an invalid field renders `error-message`), `SmartComponentLibraryTest` (control list). The runtime lock and Root are unchanged.
- Runtime lock: the pair moves to GB34 `ui-56abd2750024` (simai/ui Build 56abd2750, Bind f8618232d, ui-source a8449c5d8, npm @simai-studio/ui 5.20261214.139; core.runtime 1.91.0) with the Editor set `editor-a339b751a27f` (sf-editor 1.12.0, the newest editor release; built over GB32, accepted over GB34 by its pair range). Chart `chart-105ea59b8819`, Admin `admin-5e9efe2d552a` and View `view-ace1f218e26f` stay, each accepted over GB34 by its pair range. The pair brings sf-input-rich 1.11.3 (the caret stays when the host echoes the value; one `change` when the field loses focus), the content.table look C467 (no frame, stripes) and the sticky content-scroll shell C466. Written by `scripts/repin-kits.py write` from the sets' release files (coordinator 14.12, one move, its own ladder); no Larena code edited; tests name the new identities. larena/admin repins the `runtime-lock.json` digest; Root's release manifest and editor contract hashes follow in the same letter (`claude/framework-pair-gb34`).
- Runtime lock: the Editor set is `editor-c644fd8e17e1` (sf-editor 1.7.3 on the 1.7 line, over the same pair `ui-1528362d8563`): the editor no longer saves its untouched empty starter section, area and paragraph (found on test 1.7.69: an empty paragraph over the heading). Repinned with `scripts/repin-kits.py write` from the set's release files; no Larena code edited; tests name the new identities.
- Editor set 1.7.2: the lock pins `editor-8a482ebafe02` (sf-editor 1.7.2, commit `8a482ebafe02`, archive `75976e9f…`) over the same pair `ui-1528362d8563`, accepted by its pair range (interface unchanged from 1.7.0). The fix: an empty page opened through the document port is drawn editable (its first document has an id from the target and the `ui-layout` profile) instead of read-only with `document_id_invalid` (stands on 1.7.68, 2026-12-09). Written by `scripts/repin-kits.py write`; chart, admin, view, the free release and the registry unchanged.
- The Editor set is raised to 1.7.0 (owner decision 2026-12-08 on the one editor): the runtime lock pins `editor-dd821b37ecdb` (simai/ui-editor, sf-editor 1.7.0, built over the pinned pair ui-1528362d8563 itself, `core.runtime` 1.43.0+) in place of `editor-bf638d73f3ea` (1.6.3); the free release, the registry and the Chart, Admin and View sets are unchanged. Written by `scripts/repin-kits.py write` from the set's release files, no Larena code edited; the pair is `ui-1528362d8563-chart-105ea59b8819-admin-5e9efe2d552a-editor-dd821b37ecdb-view-ace1f218e26f`. The storage page editor (`/admin/storage/{structure}/{record}/document/{field}`) loads the set from the product's own copy (`SF_BOOT_CONFIG.packages.editor.base`), no CDN. Tests name the new identities. larena/admin repins the digest of `runtime-lock.json`; Root's release manifest follows on the train.
- A record a person asked to open is never left unopened without a word (release check 1.7.63: on a slow stand the title link of a record in `/admin/storage/<structure>` did nothing for 12 s and said nothing). `sf-runtime-bridge.js` (`connectCmsComposite`) watches a `record.open` of one record: when the port refuses or does not answer, or the record is not on screen (its `record_id` in the address) within 8 s, the page follows the record's own address — the one its title link carries — and writes the reason to the console. A click with Ctrl/Cmd or the middle button was never intercepted and still is not (the view set follows the link itself).
- `UiResourcePackManifest`: two loops over lists that are empty since the Framework sets ship as they are (`adminFrontendCarrierAssetGraph()`, `adminFrontendPackageOwnedCarrierPublicationAssets()`) are removed; the methods answer the same empty graph and list. PHPStan refused the package gate on them (`foreach.emptyArray`).
- A record's title is a link in the records lists of the shared bridge too (Stands, trial build: in the storage records table `/admin/storage/<structure>` the set drew `<button class="sf-table-title-link">` with no address). `sf-runtime-bridge.js` (`connectCmsComposite`, the `data-larena-port-url` lists) gives every record that offers «view» the address of its card as `href`: the page's address with `record_id` and `record_mode=view`, the one a click opens and «Copy link» copies. A plain click still opens the card in place. No CSS and no click handler of ours. The admin's manifest pins this file: larena-admin refreshes its digest after this change.
- Framework kits as they ship (owner decision 2026-12-07, task msg-9ea2e581): the runtime lock pins SIMAI Framework ui-1528362d8563 (registry 24d6df6f6) with the View set 1.25.0 (`view-ace1f218e26f`, simai/ui-view: sf-view, sf-view-table, sf-view-properties and the set's other views) in place of Pro, the Admin set 1.3.0 (`admin-5e9efe2d552a`) as released, and Chart and Editor unchanged, accepted over the release by their pair ranges (sets index @simai-studio/sets 1.1.52). `boot.smart_base` is `smart-base.min.js`; `boot.sets` (`["admin", "view"]`, `FrontendRuntimeLock::pageSets()` → `admin view`) is what an admin page names in `data-sf-sets` on the core script. simai/ui-view joins `ComponentPackageRequirements::SOURCE_REPOSITORIES`/`RELEASE_REPOSITORIES` (built from package/). `scripts/repin-kits.py`: an element may use an element of its own set (sf-view → sf-view-table), `--page-sets`, no `size` attribute added over the set. Removed, as Larena's own layer over the set: `resources/css/admin-dataview.css` and `AdminDataviewAssetManifest` (own 42/48 px rows, fonts, hidden `.sf-table-toolbar`), the min-widths over sf-view-table and sf-pagination in `admin-ui-lab.css`, and the element stubs `resources/simai/smart/*` and `resources/assets/smart/table/table.js` (`UiResourcePackManifest` lists no package-owned carrier; preview routes keep only their two stylesheets). The `ui.dataview` manifest lists the table's assets as the set declares them.
- Step 1 of the move to Framework kits as they ship (owner decision 2026-12-07, task msg-9ea2e581; small releases): only the pair is raised. The runtime lock pins SIMAI Framework ui-1528362d8563 (@simai-studio/ui 5.20261204.638, registry 24d6df6f6) with the View set 1.25.0 (`view-ace1f218e26f`, simai/ui-view: sf-view, sf-view-table, sf-view-properties 1.36.0 and the set's other views) in place of Pro, the Admin set 1.3.0 (`admin-5e9efe2d552a`) as released, and Chart and Editor unchanged, accepted over the release by their pair ranges (sets index @simai-studio/sets 1.1.52). The least the pair needs beside the lock: simai/ui-view joins `ComponentPackageRequirements::SOURCE_REPOSITORIES`/`RELEASE_REPOSITORIES` and the lock's package paths (built from package/); `scripts/repin-kits.py` lets an element use an element of its own set (sf-view → sf-view-table) and pins `smart-base.min.js` when the release ships it (the new loader takes the built file itself); the `ui.dataview` manifest lists the asset graph of the set's sf-view-table. Larena's own styles, stand-in scripts and the way pages link the runtime are not touched in this step.
- Kits are taken as they ship (owner decision 2026-12-07): `SourceBackedComponentRegistry::assertPropsAllowed` no longer holds a kit's element (package other than `framework`: pro, admin, chart, editor) to the lock's list of its attributes. A name the lock does not list passes when it can be a plain attribute (lower-case words joined by hyphens, a scalar value), never an event handler (`on…`), a host name (`data-*`, `slot`, `hidden`, `style`, `is`) or a list/object the kit's manifest does not put in the settings island (`ui_smart_prop_unknown` as before). Free Framework components keep their settings list from the pinned release. `SmartComponentLibraryTest` no longer holds Larena's own manifests of kit tags (`ui.dataview`, `ui.admin_menu`) to the kit's attribute list. The old sf-table contract (`resources/contracts/smart.data-view.json`, `smart.data-view` 1.0.0 of the ui-smart era) and its host adapter `resources/adapters/ui.dataview.json` are removed: only the developer commands `ui:list`/`ui:describe` read them, no admin route; `ui.dataview` now reports no adapter. The runtime lock itself is unchanged.
- `scripts/repin-kits.py` repins the SIMAI Framework kits in one command (owner decision 2026-12-07: kits as they are; the release train raises a kit by a new lock, not by Larena edits). `write` composes `resources/sf/runtime-lock.json` from a simai/ui release (`--release`, `--registry`) and each kit's release files (`--kit DIR`: receipt, archive, optional pair range), refuses a kit that does not fit the release with the reason (built over another release without a pair range, a pair range the release does not keep, an archive or range of other bytes, a component gone from the release unless `--drop`), and prints what moves elsewhere: changed identities and, with `--admin`, stale `AdminProductAssetManifest` digests (`--write-admin` rewrites them). `check` compares the lock with the release and the kits without writing; on the pinned lock it passes and composes the same bytes. Replaces the personal lock5/lock5-range/rehash-admin scripts; no personal paths. Tests: `composer run test:repin-kits` (in the quality gate); guide: docs/developer/repin-kits.md.
- The former package name `larena` is no longer read (the component package is `pro`, owner decision q-4ac7d07595; the lock and the stand already use it): `FrontendRuntimeLock` refuses a lock in the former shape (schema_version 5, a top-level `larena` slot, `boot.larena_base`) instead of reading it as `packages.larena`, and its transition aliases `larenaId()` and `larenaBase()` are gone; `ComponentPackageRequirements` treats such a lock as `component_package_lock_invalid`; the packager drops `--larena-package-archive` (every package is named with `--package-archive <name>=<path>`) and refuses the former lock shape as `runtime_lock_schema_invalid`.
- simai/larena-ui is no longer an allowed component set repository: `ComponentPackageRequirements::SOURCE_REPOSITORIES` and `RELEASE_REPOSITORIES` drop it, so a lock whose set is built from or released on simai/larena-ui (the former `larena-<12>` releases) fails as `component_package_source_repository_invalid` / `component_package_release_repository_invalid` and `FrontendRuntimeLock` refuses it. The pinned sets come from simai/ui-pro, simai/ui-chart, simai/ui-admin and simai/ui-editor. Merged together with the Root change that drops the same source from `acquire-sf-runtime-artifact.php`.
- The old `sf-admin-menu` fallback is gone (Framework return LG17-1 on GB17): `resources/simai/smart/admin-menu/admin-menu.js` is removed and `UiResourcePackManifest` no longer lists `admin.menu` as a required element, carrier, source status or asset (`admin.menu.smart`), so the demo stands' asset route cannot serve a second definition beside the Admin set. The menu comes only from the Admin set (`admin/smart/admin-menu`); `UiContractTest` checks that no route asset is an admin-menu copy.
- A component set built over another SIMAI Framework pair is accepted through its pair range (SIMAI Framework decision 2026-11-09, `simai.framework.set-pair-range` v1), next to exact pins and pair receipts: the lock entry may carry `pair_range: {sha256, asset: "pair-range.json", interface_sha256, checked_over}` (not together with `pair_receipt`); `ComponentPackageRequirements::pairError` and `FrontendRuntimeLock` accept the set when `checked_over` is `ui.release` and refuse a malformed entry as `component_package_pair_range_invalid:<set>`. The packager takes `--pair-range <set>=<path>`, checks the file's hash, schema, keys, release, package hashes, built-over pair and interface digest against the lock (`component_package_pair_range_missing:<set>`, `component_package_pair_range_mismatch:<set>:<field>`), then every requirement over the pinned pair with simai/ui-builder `scripts/set-pair-range.py check` (993e4be or later, `--ui-builder` or `SIMAI_UI_BUILDER_ROOT`; `component_package_pair_range_outside:<set>:<requirement>`), and keeps the file as `sources/pair-range-<set>.json`. Larena's browser probes at repin stay mandatory for a set accepted by range.
- Pin SIMAI Framework ui-8e1a016a28a0 with the component package `pro` (pro-04b7726e91a3): the package Framework renamed from larena (owner decision q-4ac7d07595) is `packages.pro` in the lock and in `SF_BOOT_CONFIG.packages`, mounted at `pro/`, released on simai/ui-pro (`ComponentPackageRequirements::RELEASE_REPOSITORIES` gains it). Its components sit in the folders of the smart tag rename R3 (`smart/view`, `smart/view-table`, `smart/view-properties`); the lock still keys them by the tags pages use today (`sf-data-view`, `sf-table`, `sf-property-view`, which the package keeps as dated aliases until 2027-01-01). `sf-toggle`, removed from Framework on 2026-11-02, leaves the lock.
- `SfElementDocumentNodeTypes` registers pinned Framework elements (`sf-*`) as Document node types for `RegisteredDocumentRenderer`: the Document gives the elements and the named slot each child fills (the child carries `slot="…"`), the host gives each node's Framework attributes and its page attributes; `host.slot-placeholder` keeps a named slot empty (`<span slot="…" hidden></span>`). `Smart::render()` takes host attributes (`slot`, `hidden`, `style`, `data-*` the element does not own; placed first, otherwise `ui_smart_host_attribute_invalid`) and trusted inner content from the same renderer; without them an element renders as before.
- Component sets are checked against the runtime lock: a Larena package declares the sets it needs in composer.json `extra.larena.component_packages.<set> = {releases: "*" | ["<set>-<12>", …], repository?}`; `ComponentPackageRequirements` (no dependencies, also run as `scripts/check-component-packages.php`, `composer run component-packages:check` in the quality gate) fails with `component_package_missing`, `component_package_release_not_accepted`, `component_package_repository_mismatch`, `component_package_framework_mismatch`, `component_package_receipt_missing`, `component_package_release_invalid` or `component_package_declaration_invalid`, and reports pinned sets nobody declares as `unrequested`. `undeclaredBootPackages()` names the pinned sets a page leaves out of `SF_BOOT_CONFIG.packages`.
- The runtime lock names its component packages in `packages.<name>` (schema_version 6), each with its release, commit, archive hash, mount (its name), builder inputs and `licence: {ref, tier}`; the one package today is `larena` (Apache-2.0, bundled-larena). A lock written before (schema_version 5, a top-level `larena` slot and `boot.larena_base`) is still read as `packages.larena`. A package's base is `<mount>/<tree>/`; the boot config declares every package (`SF_BOOT_CONFIG.packages.<name> = {base}`). Identity is composed in lock order: `ui-<12>` + `-<name>-<12>` per package, then `-registry-<8>-exact-git-tree-v2`, so the single-package bundle id is unchanged. The packager takes `--package-archive <name>=<path>` per package (`--larena-package-archive` names the one pinned package).
- Keep unsaved column choices visible on a revision conflict and let the user refresh the layer revision before retrying.

## Unreleased — current Framework pair

- Pin the Framework pair `ui-b67a48087c27-smart-2ce766aa8dcc` (registry `71efd13e`), with the property view arrangement, related records and phone step, replacing `ui-27bae24b8864-smart-7013a3918410`.
- Pin the Framework pair `ui-27bae24b8864-smart-7013a3918410` (registry `95547a06`), with the property view panel laid out, replacing `ui-571f3dc8fc5b-smart-8a820884d00e`.
- Pin the Framework pair `ui-571f3dc8fc5b-smart-8a820884d00e` (registry `daf5f3e6`), with the property view panel stack, slots and file upload, replacing `ui-836001d88fa5-smart-fef30d766b5f`.
- Pin the Framework pair `ui-836001d88fa5-smart-fef30d766b5f` (registry `1fde2a13`), with the modeless property view panel, replacing `ui-aa2dc925113d-smart-57f5d9dc68a5`.
- Pin the Framework pair `ui-aa2dc925113d-smart-57f5d9dc68a5` (registry `9f5de6a9`), with every reference field's candidates kept, replacing `ui-98f97dae7b79-smart-69b2f94dbc1f`.
- Pin the Framework pair `ui-98f97dae7b79-smart-69b2f94dbc1f` (registry `f965fe13`), with the record picker in sf-property-view, replacing `ui-2bb868506729-smart-b4638dec898e`.
- Pin the Framework pair `ui-2bb868506729-smart-b4638dec898e` (registry `e447e808`), with sf-property-view styled and tag-loaded, replacing `ui-3ce7598e932f-smart-f999163c2388`.
- Pin the Framework pair `ui-3ce7598e932f-smart-f999163c2388` (registry `d0959190`), with the first sf-property-view, replacing `ui-4ebf9f7f4d63-smart-9a9898d9b1f0`.
- Pin the Framework pair `ui-4ebf9f7f4d63-smart-9a9898d9b1f0` (registry `cdbce90c`), with tonal choice cells and boolean words from the field, replacing `ui-05f1c93eae4d-smart-237fa22bac3a`.
- Pin the Framework pair `ui-05f1c93eae4d-smart-237fa22bac3a` (registry `404eac9c`), with every Property type rendered in table cells, replacing `ui-e3060d23fb21-smart-2e67938d3596`.
- Pin the Framework pair `ui-e3060d23fb21-smart-2e67938d3596` (registry `816a8e7a`), with the filter templates tab fixed, replacing `ui-3e83509fd810-smart-9501b9b58e06`.
- Pin the Framework pair `ui-3e83509fd810-smart-9501b9b58e06` (registry `51c8170e`), with the data view table round five, replacing `ui-13fb3b08c318-smart-e4396290ec1f`.
- Pin the Framework pair `ui-13fb3b08c318-smart-e4396290ec1f` (registry `b7695882`), with the data view table round four, replacing `ui-727a22fe189e-smart-7d932ed51408`.
- The admin event bridge sets the menu's «Recent» list (`setRecentResults`) and remembers a result opened from the search panel.
- The records count beside the heading is updated through the badge's `text` attribute only; writing into the badge's markup broke its renderer (`Cannot set properties of null`).
- `view.save` passes the view's label; the delete confirmation names one record or the number of checked records.
- Pin the Framework pair `ui-727a22fe189e-smart-7d932ed51408` (registry `8ca0191d`), with the admin menu search panel in place, replacing `ui-a928c76c79da-smart-8e60c9cdbf32`.
- `ui.admin_menu` takes `search-mode`, `search-label`, `search-shortcut`, `search-hint` and `search-keys-hint`; the admin event bridge answers `sf-admin-menu-search` from `/admin/quick-search` (the newest query wins, the menu's own sections group is not repeated).
- Pin the Framework pair `ui-a928c76c79da-smart-8e60c9cdbf32` (registry `147ba77c`), with stable table cells, replacing `ui-26434c2bab11-smart-f0b1097df368`.
- A composite «Create» item that names another structure (`data-larena-create-items`) opens that structure's record panel.
- Pin the Framework pair `ui-26434c2bab11-smart-f0b1097df368` (registry `9e51f3dd`), with the round-3 fixes, replacing `ui-7e13732dc09f-smart-c80a0f2e441b`.
- `LarenaSmartBridge.refreshRecord(id)` writes a saved record's row again from the page that holds it (`updateRecord`), or asks port-backed lists for their page; the Storage records count beside the heading follows the list.
- Pin the Framework pair `ui-7e13732dc09f-smart-c80a0f2e441b` (registry `3ccc1927`), with the data view table round 3, replacing `ui-66bf83821f2b-smart-66cc68814180`.
- The runtime bridge exposes `LarenaSmartBridge.hydrate()` for content loaded later and opens a record through the admin's in-place record panel when the page offers one.
- Pin the Framework pair `ui-66bf83821f2b-smart-66cc68814180` (registry `56a68e13`), with the Inter font in the Framework core, replacing `ui-ea764e2281ac-smart-66cc68814180`.
- Pin the Framework pair `ui-ea764e2281ac-smart-66cc68814180` (registry `1fe47f1e`), with the round-2 fixes, replacing `ui-84c633342c57-smart-1f3da4c3470e`.
- Pin the Framework pair `ui-84c633342c57-smart-1f3da4c3470e` (registry `96f2be14`), with the data view table round 2, replacing `ui-c051aa62458e-smart-85d1858d7632`.
- Pin the Framework pair `ui-c051aa62458e-smart-85d1858d7632` (registry `d5a3b15e`), with the column move and pinned-cell fixes, replacing `ui-c33663c3822b-smart-5e974280513e`.
- Pin the Framework pair `ui-c33663c3822b-smart-5e974280513e` (registry `b68ec231`), with the table fixes and count on request, replacing `ui-ed549e7282ef-smart-6a58ac134bdb`.
- Pin the Framework pair `ui-ed549e7282ef-smart-6a58ac134bdb` (registry `65f2a16a`) with the data view table behaviour, replacing `ui-5e466412cac0-smart-c969ab09e15b`; the bridge declares data view port 1.2.0 and the pagination allow-list gains `action-choose-label`, `actions-region-label` and `clear-selection-label`.
- Pin the Framework pair `ui-5e466412cac0-smart-c969ab09e15b` (registry `640a1653`), handed over by the Framework owner on 2026-10-03 with the data view table presentation, replacing `ui-5e466412cac0-smart-a794c2e9c492`.
- Pin the Framework pair `ui-5e466412cac0-smart-a794c2e9c492` (registry `6932972a`), handed over by the Framework owner on 2026-10-03 with the data view table defect fixes, replacing `ui-3b0f4adecf3e-smart-ff82c2636e0e`. The host port bridge no longer appends the rows of "Show more": the data view does it.
- The `sf-pagination` allow-list and the `ui.pagination` contract use the label attributes of the pinned Framework manifest (`previous-label`, `next-label`, `last-label`, `actions-label`); the stale names `previous-page-label`, `next-page-label`, `last-page-text`, `go-to-page-label` and `show-total-text` from 2026-08-20 are gone, so every pagination label can be translated.
- The host port bridge adds the rows of "Show more" under the rows already shown, with their revisions, instead of replacing the page.
- Pin the Framework pair `ui-3b0f4adecf3e-smart-ff82c2636e0e` (registry `945f9a99`), bound by the Framework owner on 2026-10-03, replacing `ui-227b90a6355a-smart-5c48c415d04d`.
- Pin the Framework pair `ui-227b90a6355a-smart-5c48c415d04d` (registry `70a87a25`), bound by the Framework owner on 2026-10-02, replacing `ui-f36cee75e553-smart-ae58fee26055`.
- Pin the Framework pair `ui-f36cee75e553-smart-ae58fee26055` (registry `8ce17733`), bound by the Framework owner on 2026-10-02, replacing `ui-0315c0ffebb6-smart-41fd1892b345`.
- Pin the Framework pair `ui-0315c0ffebb6-smart-41fd1892b345` (registry `c66d7212`), bound by the Framework owner on 2026-10-01, replacing `ui-e5a1228a9d8a-smart-c184f5944ae6`.

## Unreleased

- The runtime lock can pin the SIMAI Chart component set next to `pro`: `simai/ui-chart` joins `ComponentPackageRequirements::SOURCE_REPOSITORIES` and `RELEASE_REPOSITORIES`, a package built from it names `package_path: package` (every other source keeps `components`), and the packager accepts a set archive that carries its passport `set.json` at the root beside the `smart/` tree: the file is counted in `files`, fingerprinted with the tree and published at `<mount>/set.json`; any other file outside the tree is still refused (`runtime_package_tree_invalid`).

- SIMAI Framework's smart tag rename R3 (pair ui-8e1a016a28a0, package pro-04b7726e91a3): the lock keys the components by their new tags (`sf-view`, `sf-view-table`, `sf-view-properties`, `sf-button-icon`, `sf-input-textarea`, `sf-input-rich`) and the free ones by their new folders (`smart/button-icon`, `smart/input-textarea`, `smart/input-rich`, and `smart/icon` for `sf-icon`; the old folders go after 2026-12-01). The menu's recent search results go through its setting `recentResults` (`setRecentResults()` goes after 2026-12-01). The composition registry still binds the registered list to `sf-table`, the element the Framework's port manifest names. The bridges, sheets, adapters and asset keys (`simai.framework.sf_view_table.js` …) use the new tags and listen to the new event names (`sf-view-table-save` …). `SourceBackedComponentRegistry::currentTag()` reads an old tag (`RENAMED`) as its new one, so a package or an older adapter that still names `sf-table` draws `sf-view-table`; the table goes with the Framework's aliases on 2027-01-01. View-settings keys (`sf-table/…`), class components and CSS variables keep their names, as the Framework keeps them.

- `ui.icon_button` accepts `filled`, as the Framework's `sf-icon-button` does (a filled star for a favourite page).

- Pin Framework Core `56cd91e1d7a3` and Smart `90208335806d` with registry `7d7edec0`. The `sf-data-view` selected action now reaches the host port with current revisions for one or more checked records; row actions retain their separate permission check.

- Bind a slotted CMS `sf-data-view` to the scoped 1.1.0 host port. The composite owns query lifecycle; the Larena bridge refuses records without owner-projected `display_values` and never inserts raw reference values into table cells.

- Register the pinned `sf-data-view` script and its table/pagination dependencies in Larena's runtime lock so the CMS host can load the new composite through the verified asset graph.

- Pin Framework Core `56cd91e1d7a3` and Smart `5e7adda70be4` with registry `980b3a9f`: the separate `sf-data-view` and endpoint-backed filter options are available for Larena laboratory integration.

- Pin the Framework pair ui-56cd91e1d7a3-smart-903ad66c4f4f: Stage C declares simai.dataview-port 1.0.0 on sf-table; host conformance remains to be proven

- Pin the Framework pair ui-cb1cda301648-smart-81741eac168d: Core cb1cda30 whose manifests declare their own version (smart manifest 2.1.0, composition type manifest 1.1.0); standards reissued as 1.0.2.

- Pin the Framework pair ui-bc8dfd7e4bdb-smart-81741eac168d: data view stage B (events, data bindings and settings persistence in the type manifest).

- Pin the Framework pair ui-d81ccde2bdd5-smart-a916bbadf3aa: data view stage A (template delete event, instance isolation, declared data states).

- Pin the Framework pair ui-d81ccde2bdd5-smart-d448fb5563cc: keyboard filter chips, bubbling modal events and the sf-pagination "for all" fix.

- Pin the Framework pair ui-1f1c9d42d964-smart-6c5d313aca4d with sf-table host intents and bubbling drawer events on top of ui-1f1c9d42d964-smart-121e8882d016, which brought shared Floating UI positioning and the composition editor surfaces as Smart components; ui-eb212efe40cd-smart-9e8d8e762e03 stays available for rollback.

- Connect the CMS records list pagination and table preferences through its query form; ui.input declares its native input type and ui.checkbox submits as a list.

- Let the CMS records pagination span the list as in the table design.

- Pin the Framework pair ui-eb212efe40cd-smart-9e8d8e762e03 with the docked sf-drawer, the composition editor overlay, sortable drag and drop and the inline text editor; the previous pair stays available for rollback.

- Pin the Framework pair ui-2b9aa9635ad0-smart-db547bb87b6b with named regions, scope routing and region field kinds; bind registered lists to the published sf-table ports and answer route context queries through the table sequence.

- Dispose Dataview host listeners and abort pending requests on removal or child replacement; reconnect inserted instances once and ignore detached responses.

- Pin the Auth-ready generated Smart runtime that renders safe structured
  table links while preserving the separately identified immutable carrier.

- Preserve the selected record operation when a hydrated table action opens
  the Minimal CMS viewer, editor, delete confirmation or restore form.

- Present compact Dataview View and Search controls without visible field
  labels while retaining their programmatic labels for assistive technology.

- Publish the immutable Framework runtime artifact for the pinned
  `sf-v5.4.0-local.28-3db5af38-0b891dfb` UI/Smart revision pair.

- Render table action icons from their Smart descriptors instead of positional CSS glyph substitutions.

- Connect native pagination to applied backend queries and append backend-projected rows with one Show more control, preserving row actions and selection counts.

- Keep expanded collection filters in document flow so Search and Apply remain reachable.

- Hydrate native table column settings and serialize server saves; show save failures and protect pending changes on navigation.

- Register the source-backed Admin Menu, Breadcrumbs, Icon Button, Avatar,
  Tag and Toggle primitives required by the backend-composed Admin shell.
- Move advanced Dataview query controls behind a reusable progressive
  disclosure while keeping filtering, sorting and pagination server-owned.
- Render bounded structured Admin Menu and Breadcrumb item data through the
  Smart allowlist without accepting arbitrary HTML.
- Pin the local Developer Preview to the reproducible Framework rule-registry
  candidate that removes merge markers, duplicate rule names and the phantom
  `cl-alert` stylesheet request.
- Advance the local candidate to a reproducible full-core regeneration with
  valid rule JavaScript and all referenced font assets present.
- Render optional same-origin continuation links inside `ui.pagination` without exposing opaque paging state to sibling components.
- Compose the saved Dataview selector as a replaceable `ui.dropdown` child of the JSON-defined toolbar.
- Add the replaceable `admin.record_editor` Smart View shell with server-composed field and action slots.

### Verified

- Verify the Minimal CMS Smart Component allowlist, renderer, props and asset safety contract.
- Add the validated Smart View v1 descriptor, registered view resolution and public `Smart::renderView()` path.
- Add bounded recursive composite rendering for Admin collection, table Dataview and toolbar views with exact child asset aggregation.
- Allow fail-closed nested child-prop overrides and compose the Dataview toolbar from replaceable input and submit-button views.
- Add a replaceable dropdown Smart View and compose filter, sort and page-size controls into declared toolbar slots.

### Documentation

- Record the accepted Minimal CMS v1 Smart Component, allowlist and asset ownership boundary.
- Document replaceable JSON views, presets, modifiers and the server-owned composition boundary.

### Non-claims

- No runtime behavior, public contract or package version changes are introduced by the B0 preparation.


### Declarative Document schema candidate

- Added a pinned Framework Document schema shape gate and a binding that refuses changes after validation. JSON object/array identity is checked before PHP conversion.
- Added required configured schema and registered-list Recipe checks to the UI quality gate. Type semantics, Root adoption, exact Recipe 1.0.1 and Chrome acceptance remain pending; this is not a release readiness claim.
