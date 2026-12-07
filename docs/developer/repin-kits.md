# Repinning the SIMAI Framework kits (release train)

Larena uses the SIMAI Framework kits as they are (owner decision 2026-12-07): a new kit version reaches Larena as a new
runtime lock, written from the kit's release files, with no change to Larena code. `scripts/repin-kits.py` is the one
command that writes and checks that lock (`resources/sf/runtime-lock.json`).

## Как Поезду поднять набор (кратко)

1. Скачать файлы выпуска каждого набора в свою папку: `package-receipt.json`, архив `package-<имя>.tar`,
   и `pair-range.json`, если набор собран над другим выпуском ui.
2. `python3 scripts/repin-kits.py write --ui-repository <клон simai/ui> --release ui-<12> --registry <коммит> --kit <папка> … [--page-sets 'admin view']`
   — пишет замок; если набор не подходит к выпуску ui, останавливается и называет набор и причину.
3. Обновить тесты пакета и Root по списку «identities that moved», отпечатки admin — ключом `--admin <клон larena/admin> --write-admin`.
4. `python3 scripts/repin-kits.py check …` с теми же папками — сверка без записи; гейт пакета.

## Inputs

- `--ui-repository` (or `SIMAI_UI_REPOSITORY`): a simai/ui checkout. The release lock
  `contracts/releases/<release>.lock.json` is read at `--ui-ref` (default `origin/main`); the runtime is the exact
  `distr` tree of the release's core commit, proved to be the archive the release lock names.
- `--release ui-<12>` (write): the free release to pin.
- `--registry REV` (write): the simai/ui commit that binds the contract registry to the release ("Bind the registry to
  the release ui-…"). When the release does not change, the lock's registry commit is kept.
- `--kit DIR`, once per kit: the kit's release files. The receipt names the kit (`package`), the archive is any `*.tar`
  in the folder whose sha256 is the receipt's, `pair-range.json` beside them (or `--range NAME=FILE`) accepts a kit built
  over another release. Every kit the lock pins must be given.
- `--ui-builder` (or `SIMAI_UI_BUILDER_ROOT`): a simai/ui-builder checkout at 993e4be or later; its
  `scripts/set-pair-range.py check` checks a pair range over the release, exactly as the packager does.
- `--licence NAME=REF`, only for a kit whose receipt names no licence and that the lock did not pin before.
- `--drop TAG`, for a component the lock carries and Larena no longer loads (the run stops on such a component
  otherwise).

No path to a personal folder is built in; nothing secret is read or printed.

## What `write` does

- Every kit: the archive matches the receipt (sha256, file count, required files, the set passport), and the kit fits
  the release: built over it, or its pair range is the kit's (release, hashes, built-over pair, interface digest) and
  every requirement holds over the release. Otherwise the run stops with the reason, for example
  `kit pro (pro-…) is built over ui-…, the lock pins ui-…: bring its pair range …` or
  `kit admin (admin-…) does not fit ui-…: core_runtime: …`, and writes nothing.
- The lock: `ui`, `packages.<kit>` (in the old lock's order, new kits after), `pair_id`, `bundle_id`,
  `framework_registry`, `boot` and `components`. Components come from the pinned bytes: a set's elements from its
  `set.json` and each element's `smart.manifest.json` (files, `requires` from `composition.uses`, list/object inputs as
  `island`), a free component from the release (its current folder, built files and `component.json` settings), and a
  kit with no passport (pro) keeps its components by folder. An element may use another element of its own set
  (sf-view uses sf-view-table): it is named in `requires` whatever the order of set.json. No attribute is added on top
  of what a kit or the release ships (the former `size` on sf-view, sf-view-table and sf-pagination is gone: the data
  view draws at the set's own size). `boot.smart_base` is the built `smart-base.min.js` when the release ships it.
  `boot.sets` lists the sets an admin page names on the core script (`data-sf-sets="admin view"`): `--page-sets`, else
  the old lock's; each must be a given kit with a set passport. Composing the same inputs again gives the same bytes.
  A kit element's `attributes` in the lock are a record of what the kit declared, not a gate: rendering takes any
  plain attribute the kit ships (`SourceBackedComponentRegistry::assertPropsAllowed`), so a kit version that adds or
  renames one needs no Larena edit. Free Framework components keep their settings list from the release.
- What moves elsewhere is printed, not written: the identities that changed (old → new, for this package's tests and
  Root's release manifest and composer locks) and, with `--admin DIR`, the `AdminProductAssetManifest` digests of
  larena/ui and larena/admin files that no longer match. `--write-admin` rewrites those digests in that checkout; the
  script writes nothing else outside this package.

## What `check` does

Reads the lock and compares it with the release and the kit files without writing: each archive against its lock entry
(sha256, file count, tree), each pair range over the pinned release, the identities, and that composing the lock again
from the same inputs gives the lock as it is (each difference is named). With `--admin DIR` stale admin digests fail
the check too. Exit 0 when everything agrees, 1 otherwise, 64 on unreadable input.

## Example (the lock pinned on 2026-12-07: ui-1528362d8563, View 1.25.0, Admin 1.3.0)

The View set (`view-ace1f218e26f`, simai/ui-view) replaced Pro; the Admin set is 1.3.0 as released; Chart and Editor
stay, accepted over the release by their pair ranges.

```sh
python3 scripts/repin-kits.py write --ui-repository "$SIMAI_UI_REPOSITORY" --ui-builder "$SIMAI_UI_BUILDER_ROOT" \
  --release ui-1528362d8563 --registry 24d6df6f6 --page-sets 'admin view' \
  --kit "$KITS/view" --kit "$KITS/admin" --kit "$KITS/chart" --kit "$KITS/editor" --admin "$LARENA_ADMIN" --write-admin
python3 scripts/repin-kits.py check --ui-repository "$SIMAI_UI_REPOSITORY" --ui-builder "$SIMAI_UI_BUILDER_ROOT" \
  --kit "$KITS/view" --kit "$KITS/admin" --kit "$KITS/chart" --kit "$KITS/editor" --admin "$LARENA_ADMIN"
```

Tests: `composer run test:repin-kits` (`tests/Python/repin_kits_test.py`, a made-up release and two kits).
