#!/usr/bin/env python3
"""Repin the SIMAI Framework kits Larena bundles: one command for the release train.

The runtime lock (resources/sf/runtime-lock.json) pins one free SIMAI Framework release (simai/ui, `ui-<12>`) and the
component kits Larena bundles over it (pro, chart, admin, editor ...; each a built archive with the receipt the
Framework builder wrote, optionally a pair range). Larena takes a kit as it is: raising a kit is a new lock, written
from the release and the kit files, never an edit of Larena code.

  write  Compose the lock from a release and the kits, check every kit fits the release, write the lock.
  check  Compare the lock with the release and the kit files without writing: hashes, file counts, the pair range of
         every kit over the pinned release, the identities, and that composing again gives the same lock.

Usage:
  repin-kits.py write --ui-repository UI --release ui-<12> [--registry REV] --kit DIR [--kit DIR ...]
      [--range NAME=FILE] [--licence NAME=REF] [--drop TAG] [--page-sets 'admin view'] [--lock FILE]
      [--admin DIR [--write-admin]]
  repin-kits.py check --ui-repository UI --kit DIR [--kit DIR ...] [--range NAME=FILE] [--lock FILE] [--admin DIR]

--ui-repository  a simai/ui checkout (default: SIMAI_UI_REPOSITORY); its release locks are read at --ui-ref
                 (default origin/main), the runtime at the release's core commit.
--kit DIR        a kit's release files: package-receipt.json, the archive it names (any *.tar in DIR whose sha256 is
                 the receipt's) and, when the kit is accepted over another release by its pair range, pair-range.json.
                 The kit's name is the receipt's `package`. Every kit the lock pins must be given.
--range NAME=FILE  the pair range of kit NAME when it is not in its DIR.
--ui-builder     a simai/ui-builder checkout that checks a pair range over the release (default: SIMAI_UI_BUILDER_ROOT);
                 needed only for a kit accepted by its pair range.
--registry REV   the simai/ui commit of the contract registry bound to the release (write; default: the lock's when
                 the release is unchanged).
--page-sets NAMES  the sets an admin page names on the core script (data-sf-sets="admin view"); default: the lock's.
--admin DIR      a larena/admin checkout: list the AdminProductAssetManifest digests of larena/ui and larena/admin
                 files that no longer match; with --write-admin (write only) rewrite them. Nothing else outside this
                 package is written.

A kit built over another release is accepted only through its pair range checked over the pinned release; otherwise
the run stops and says which kit, over which release, and what to bring. Exit 0 ok, 1 refused or differs, 64 bad input.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

PACKAGE_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_LOCK = PACKAGE_ROOT / "resources" / "sf" / "runtime-lock.json"
RECEIPT = "package-receipt.json"
RANGE = "pair-range.json"
PASSPORT = "set.json"
RELEASE = re.compile(r"\Aui-[0-9a-f]{12}\Z")
NAME = re.compile(r"\A[a-z][a-z0-9]*\Z")
# The Framework's former bundle folders of the free components (moved 2026-11-04).
FORMER_FOLDERS = {"buttons": "button", "badges": "badge", "inputs": "input", "tags": "tag", "icons": "icon", "icon-buttons": "button-icon"}
REGISTRY_PATH = "contracts/generated/framework-contract-registry.json"
DOCUMENTATION_PATH = "contracts/generated/documentation-source.json"


class Refused(Exception):
    """The inputs do not make a lock; the message says what and what to bring."""


def load_packager():
    spec = importlib.util.spec_from_file_location("larena_ui_packager", Path(__file__).resolve().parent / "package-frontend-runtime-artifact.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


packager = load_packager()


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def git(repository: Path, *arguments: str) -> bytes:
    return subprocess.check_output(["git", "-C", str(repository), *arguments], stderr=subprocess.DEVNULL)


def git_exists(repository: Path, revision: str, path: str) -> bool:
    return subprocess.run(["git", "-C", str(repository), "cat-file", "-e", f"{revision}:{path}"], capture_output=True).returncode == 0


# ---------------------------------------------------------------- the free release

class Release:
    """A free release as the ui checkout shows it: its release lock and distr at its core commit."""

    def __init__(self, repository: Path, release: str, ref: str):
        if not RELEASE.match(release):
            raise Refused(f"release {release!r}: a free release is ui-<12 hex>")
        try:
            lock = json.loads(git(repository, "show", f"{ref}:contracts/releases/{release}.lock.json"))
        except subprocess.CalledProcessError:
            raise Refused(f"{repository} has no contracts/releases/{release}.lock.json at {ref}: fetch the ui checkout") from None
        core = (lock.get("runtime_sources") or {}).get("core") or {}
        source = ((lock.get("build_inputs") or {}).get("source")) or {}
        if lock.get("compatibility_id") != release or core.get("runtime_path") != "distr" or source.get("owner") != "simai/ui-source":
            raise Refused(f"{release}.lock.json is not the release lock of {release}")
        self.repository, self.id, self.commit = repository, release, str(core["commit"])
        self.source_revision = str(source["commit"])
        self.archive_sha256 = str(core["archive_sha256"])
        try:
            tree = git(repository, "rev-parse", f"{self.commit}:distr").decode().strip()
        except subprocess.CalledProcessError:
            raise Refused(f"{repository} lacks the core commit {self.commit} of {release}: fetch the ui checkout") from None
        if tree != core["runtime_tree"]:
            raise Refused(f"{release}: distr of {self.commit} is not the tree its release lock names")

    def exists(self, path: str) -> bool:
        return git_exists(self.repository, self.commit, path)

    def json(self, path: str) -> dict:
        return json.loads(git(self.repository, "show", f"{self.commit}:{path}"))

    def source(self) -> dict:
        """The lock's ui entry: the exact tree, its archive digest (proved to be the release lock's) and file count."""
        sha = sha256(git(self.repository, "archive", "--format=tar", self.commit, "distr"))
        if sha != self.archive_sha256:
            raise Refused(f"{self.id}: the archive of distr is not the one its release lock names")
        files, _ = packager.tree_receipt(self.repository, self.commit, "distr")
        return {"release": self.id, "repository": "simai/ui", "tag": None, "commit": self.commit, "tree": "distr", "mount": "ui",
                "sha256": sha, "files": files, "source_revision": self.source_revision}


# ---------------------------------------------------------------- the kits

class Kit:
    """A kit's release files: the receipt, the archive it names, the passport and manifests inside, the pair range."""

    def __init__(self, directory: Path, range_path: Path | None):
        receipt_path = directory / RECEIPT
        if not receipt_path.is_file():
            raise Refused(f"{directory}: no {RECEIPT}")
        self.receipt_bytes = receipt_path.read_bytes()
        receipt = self.receipt = json.loads(self.receipt_bytes)
        if receipt.get("schema_id") != "simai.framework.product-package-receipt" or receipt.get("schema_version") != 1:
            raise Refused(f"{receipt_path} is not a product package receipt v1")
        name = self.name = str(receipt.get("package"))
        if not NAME.match(name) or name in ("ui", "contract", "framework"):
            raise Refused(f"{receipt_path}: package name {name!r} cannot be a mount")
        output = receipt["output"]
        if receipt["builder"].get("clean") is not True or output.get("runtime_path") != "smart":
            raise Refused(f"kit {name}: the receipt is not of a clean build of a smart/ tree")
        self.archive = next((path for path in sorted(directory.glob("*.tar"))
                             if path.is_file() and sha256(path.read_bytes()) == output["archive_sha256"]), None)
        if self.archive is None:
            raise Refused(f"kit {name}: no archive in {directory} has the sha256 its receipt names ({output['archive_sha256'][:12]}...)")
        tar_bytes = self.archive.read_bytes()
        with tarfile.open(fileobj=io.BytesIO(tar_bytes)) as archive:
            self.files = {member.name for member in archive.getmembers() if member.isfile()}
            self.members = {path: archive.extractfile(path).read() for path in self.files
                            if path == PASSPORT or path.endswith("/smart.manifest.json") or path.endswith("/component.json")}
        if len(self.files) != output["files_count"]:
            raise Refused(f"kit {name}: the archive has {len(self.files)} files, the receipt {output['files_count']}")
        missing = [item["path"] for item in receipt.get("required_files", []) if item["path"] not in self.files]
        if missing:
            raise Refused(f"kit {name}: the archive lacks required files {', '.join(missing[:5])}")
        outside = sorted(path for path in self.files if not path.startswith("smart/"))
        passport = (receipt.get("set") or {}).get("passport")
        if outside not in ([], [PASSPORT]) or (outside == []) != (passport is None):
            raise Refused(f"kit {name}: files outside smart/ ({', '.join(outside[:5])}) do not match the receipt's passport")
        if outside and (passport != PASSPORT or sha256(self.members[PASSPORT]) != receipt["set"]["sha256"]):
            raise Refused(f"kit {name}: set.json is not the passport the receipt names")
        self.passport = json.loads(self.members[PASSPORT]) if outside else None
        self.commit = str(receipt["package_source"]["revision"])
        self.built_over = str(receipt["framework"]["release"])
        range_path = range_path or (directory / RANGE if (directory / RANGE).is_file() else None)
        self.range_path = range_path
        self.range_bytes = range_path.read_bytes() if range_path else None
        self.range = json.loads(self.range_bytes) if self.range_bytes else None

    def has(self, path: str) -> bool:
        return path in self.files

    def built(self, folder: str, kind: str) -> str | None:
        """smart/<folder>/<kind>/<folder>.min.<kind> when the kit ships it, else the plain file, else None."""
        for candidate in (f"smart/{folder}/{kind}/{folder}.min.{kind}", f"smart/{folder}/{kind}/{folder}.{kind}"):
            if candidate in self.files:
                return f"{self.name}/{candidate}"
        return None

    def manifest(self, folder: str) -> dict:
        raw = self.members.get(f"smart/{folder}/smart.manifest.json")
        return json.loads(raw) if raw else {}

    def entry(self, licence: dict) -> dict:
        receipt, output = self.receipt, self.receipt["output"]
        entry = {
            "release": f"{self.name}-{self.commit[:12]}", "repository": receipt["package_source"]["repository"], "tag": None,
            "commit": self.commit, "tree": "smart", "mount": self.name,
            "sha256": output["archive_sha256"], "files": output["files_count"], "requires_framework": self.built_over,
            "package_path": receipt["package_source"]["path"], "package_tree": receipt["package_source"]["tree"],
            "framework_source": receipt["framework"]["source"],
            "builder": {"repository": receipt["builder"]["repository"], "revision": receipt["builder"]["revision"]},
            "manifest_sha256": output["manifest_sha256"], "receipt_sha256": sha256(self.receipt_bytes), "licence": licence,
        }
        return entry


def read_kits(directories: list[Path], ranges: dict[str, Path]) -> dict[str, Kit]:
    kits: dict[str, Kit] = {}
    for directory in directories:
        kit = Kit(directory, None)
        if kit.name in kits:
            raise Refused(f"kit {kit.name} is given twice")
        if kit.name in ranges:
            kit = Kit(directory, ranges[kit.name])
        kits[kit.name] = kit
    unknown = sorted(set(ranges) - set(kits))
    if unknown:
        raise Refused(f"--range for a kit not given: {', '.join(unknown)}")
    return kits


def accept(kits: dict[str, Kit], packages: dict[str, dict], lock: dict, ui_repository: Path, ui_builder: Path | None) -> None:
    """Every kit fits the pinned release: built over it, or its pair range is the kit's and holds over it (checked by
    simai/ui-builder scripts/set-pair-range.py, as the packager does)."""
    release = lock["ui"]["release"]
    for name, kit in kits.items():
        package = packages[name]
        if kit.range is None:
            if kit.built_over != release:
                raise Refused(f"kit {name} ({package['release']}) is built over {kit.built_over}, the lock pins {release}: "
                              f"bring its pair range (pair-range.json in its folder, or --range {name}=FILE), or a {name} built over {release}")
            continue
        with tempfile.TemporaryDirectory(prefix="repin-kits-") as scratch:
            try:
                packager.pair_range(name, package, lock, kit.range_path, Path(scratch), ui_repository, ui_builder)
            except RuntimeError as error:
                reason = str(error)
                if reason.startswith(f"component_package_pair_range_outside:{name}:"):
                    raise Refused(f"kit {name} ({package['release']}) does not fit {release}: {reason.split(':', 3)[3]}") from None
                raise Refused(f"kit {name}: {reason}") from None


# ---------------------------------------------------------------- composing the lock

def licence(name: str, kit: Kit, old_packages: dict, options: dict[str, str]) -> dict:
    """--licence NAME=REF, else the kit's receipt, else the old lock's entry; a new kit with none stops the run."""
    if name in options:
        return {"ref": options[name], "tier": "bundled-larena"}
    ref = (kit.receipt.get("licence") or {}).get("ref")
    if ref:
        return {"ref": ref, "tier": "bundled-larena"}
    if (old_packages.get(name) or {}).get("licence"):
        return old_packages[name]["licence"]
    raise Refused(f"kit {name} names no licence: give --licence {name}=<ref>")


def free_component(release: Release, folder: str, old: dict | None) -> dict:
    """A free component of the release: its built files and its settings (component.json) plus what the old entry had
    that is not a former name (id, class, aria-label ...)."""
    base = f"distr/smart/{folder}"
    javascript = f"ui/{base}/js/{folder}.min.js" if release.exists(f"{base}/js/{folder}.min.js") else f"ui/{base}/js/{folder}.js"
    css = next((f"ui/{path}" for path in (f"{base}/css/{folder}.min.css", f"{base}/css/{folder}.css") if release.exists(path)),
               (old or {}).get("css"))
    if css and not release.exists(css[3:]):
        css = None
    if release.exists(f"{base}/component.json"):
        component = release.json(f"{base}/component.json")
        settings = component.get("settings") or {}
        current = list(settings) if isinstance(settings, dict) else [item.get("name") for item in settings]
        former = {row["from"] for row in (component.get("aliases") or {}).get("rows", []) if row.get("kind") == "setting" and row.get("to")}
    else:
        manifest = release.json(f"{base}/smart.manifest.json")
        current, former = list((manifest.get("inputs", {}).get("properties") or {})), set()
    kept = [name for name in (old or {}).get("attributes", ["id", "class"]) if name not in former and name not in current]
    return {**(old or {"requires": []}), "source": f"ui/{base}", "javascript": javascript, "css": css,
            "attributes": [*current, *kept], "package": "framework"}


def compose_components(old_components: dict, release: Release, kits: dict[str, Kit], drop: set[str]) -> dict:
    components: dict[str, dict] = {}
    missing: list[str] = []
    set_tags = {item["element"] for kit in kits.values() if kit.passport for item in kit.passport["components"]}

    def add_free(tag: str) -> None:
        """A free component a kit uses that the lock does not carry yet, with the free components it uses in turn."""
        folder = tag[3:]
        if not release.exists(f"distr/smart/{folder}/js/{folder}.js"):
            return
        components[tag] = {}
        manifest = release.json(f"distr/smart/{folder}/smart.manifest.json")
        requires = []
        for used in manifest.get("composition", {}).get("uses", []):
            kind, _, name = used.partition(".")
            if kind != "smart" or name == folder:
                continue
            if f"sf-{name}" not in components:
                add_free(f"sf-{name}")
            if f"sf-{name}" in components:
                requires.append(f"sf-{name}")
        attributes = list(manifest.get("inputs", {}).get("properties") or {})
        entry = free_component(release, folder, {"requires": requires, "attributes": [*attributes, *[a for a in ("id", "class") if a not in attributes]]})
        components[tag] = entry

    for tag, entry in old_components.items():
        if tag in set_tags or tag in drop:
            continue
        package = entry.get("package")
        if package == "framework":
            folder = entry["source"].split("/")[-1]
            folder = FORMER_FOLDERS.get(folder, folder)
            if not release.exists(f"distr/smart/{folder}/js/{folder}.js"):
                missing.append(f"{tag} (no distr/smart/{folder} in {release.id})")
                continue
            components[tag] = free_component(release, folder, entry)
            continue
        kit = kits.get(package)
        if kit is None:
            missing.append(f"{tag} (its kit {package} is not given)")
            continue
        if kit.passport:
            folder = entry["source"].split("/")[-1]
            # A set's shared core (chart-core) has no element: it comes back below when the set's components use it.
            if not (kit.has(f"smart/{folder}/js/{folder}.js") and not kit.has(f"smart/{folder}/smart.manifest.json")):
                missing.append(f"{tag} (kit {package} no longer names it in set.json)")
            continue
        # A kit with no passport (pro): its components stay where the lock has them, by folder.
        folder = entry["source"].split("/")[-1]
        if not kit.has(f"smart/{folder}/js/{folder}.js"):
            missing.append(f"{tag} (kit {package} has no smart/{folder})")
            continue
        attributes = list(entry.get("attributes", []))
        for name in kit.manifest(folder).get("inputs", {}).get("properties") or {}:
            if name not in attributes:
                attributes.append(name)
        components[tag] = {**entry, "source": f"{package}/smart/{folder}", "javascript": kit.built(folder, "js"),
                           "css": kit.built(folder, "css"), "attributes": attributes, "package": package}
    if missing:
        raise Refused("the lock's components are not all in the new release and kits: " + "; ".join(missing)
                      + " (give the kit, or --drop TAG for a component Larena no longer loads)")

    for name, kit in kits.items():
        if not kit.passport:
            continue
        if kit.passport.get("id") != name:
            raise Refused(f"kit {name}: set.json names the set {kit.passport.get('id')!r}")
        own_tags = {item["element"] for item in kit.passport["components"]}
        for item in kit.passport["components"]:
            tag, folder = item["element"], item["folder"]
            manifest = kit.manifest(folder)
            if manifest.get("custom_element") != tag or not kit.has(f"smart/{folder}/js/{folder}.js"):
                raise Refused(f"kit {name}: set.json names {tag} in smart/{folder}, the archive does not carry it there")
            if tag in components and components[tag].get("package") != name:
                raise Refused(f"kit {name}: {tag} is already a component of {components[tag].get('package')}")
            requires = []
            for used in manifest.get("composition", {}).get("uses", []):
                kind, _, used_name = used.partition(".")
                if kind != "smart":
                    continue
                # A set's shared core (chart-core): its own bundle with no element, loaded once before the set's components.
                if f"sf-{used_name}" not in components and kit.has(f"smart/{used_name}/js/{used_name}.js") \
                        and not kit.has(f"smart/{used_name}/smart.manifest.json"):
                    components[f"sf-{used_name}"] = {"source": f"{name}/smart/{used_name}", "javascript": kit.built(used_name, "js"),
                                                     "css": None, "requires": [], "attributes": [], "island": {}, "package": name}
                # An element of the same set (sf-view uses sf-view-table): it is composed with the set, in any order.
                if f"sf-{used_name}" in own_tags:
                    requires.append(f"sf-{used_name}")
                    continue
                if f"sf-{used_name}" not in components:
                    add_free(f"sf-{used_name}")
                if f"sf-{used_name}" not in components:
                    raise Refused(f"kit {name}: {tag} uses smart.{used_name}, which neither the kit nor {release.id} carries")
                requires.append(f"sf-{used_name}")
            inputs = manifest.get("inputs", {}).get("properties") or {}
            attributes = list(inputs)
            island = {key: {"array": "list", "object": "object"}[spec["type"]] for key, spec in inputs.items() if spec.get("type") in ("array", "object")}
            components[tag] = {"source": f"{name}/smart/{folder}", "javascript": kit.built(folder, "js"), "css": kit.built(folder, "css"),
                               "requires": requires, "attributes": [*attributes, *[a for a in ("id", "class") if a not in attributes]],
                               "island": island, "package": name}

    # The old lock's order first, new tags after: an unchanged input gives the same bytes.
    return {tag: components[tag] for tag in [*[t for t in old_components if t in components], *[t for t in components if t not in old_components]]}


def page_set_names(arguments: argparse.Namespace, old: dict, kits: dict[str, Kit]) -> list[str]:
    """The sets an admin page names on the core script (data-sf-sets): --page-sets, else the old lock's. Each is a
    given kit that ships a set passport."""
    if getattr(arguments, "page_sets", None) is not None:
        names = [name for name in arguments.page_sets.replace(",", " ").split() if name]
    else:
        names = list((old.get("boot") or {}).get("sets") or [])
    for name in names:
        if not NAME.match(name) or name not in kits or not kits[name].passport:
            raise Refused(f"page set {name!r} is not a given kit with a set passport")
        if names.count(name) > 1:
            raise Refused(f"page set {name!r} is named twice")
    return names


def compose(arguments: argparse.Namespace, old: dict, kits: dict[str, Kit], release: Release) -> dict:
    old_packages = old.get("packages") or {}
    order = [name for name in old_packages if name in kits] + [name for name in kits if name not in old_packages]
    registry_revision = arguments.registry or (old["framework_registry"]["source"]["commit"] if old["ui"]["release"] == release.id else None)
    if not registry_revision:
        raise Refused(f"the release moves to {release.id}: give --registry, the simai/ui commit that binds its contract registry")
    repository = release.repository
    try:
        registry_revision = git(repository, "rev-parse", f"{registry_revision}^{{commit}}").decode().strip()
        registry_bytes = git(repository, "show", f"{registry_revision}:{REGISTRY_PATH}")
        documentation_bytes = git(repository, "show", f"{registry_revision}:{DOCUMENTATION_PATH}")
    except subprocess.CalledProcessError:
        raise Refused(f"{repository} has no {REGISTRY_PATH} at {registry_revision}") from None
    if (json.loads(registry_bytes).get("compatibility") or {}).get("id") != release.id:
        raise Refused(f"the registry at {registry_revision[:12]} is not bound to {release.id}")
    registry_sha = sha256(registry_bytes)
    files, _ = packager.tree_receipt(repository, registry_revision, "contracts/generated")
    packages = {}
    for name in order:
        kit = kits[name]
        entry = kit.entry(licence(name, kit, old_packages, arguments.licence_options))
        if kit.range is not None:
            entry["pair_range"] = {"asset": RANGE, "checked_over": release.id,
                                   "interface_sha256": str(kit.range.get("interface_sha256")), "sha256": sha256(kit.range_bytes)}
        packages[name] = entry
    # The loader takes the built smart-base.min.js itself (Framework, 2026-12-07); a release without it keeps the plain one.
    smart_base = "ui/distr/core/js/smart-base.min.js" if release.exists("distr/core/js/smart-base.min.js") else "ui/distr/core/js/smart-base.js"
    page_sets = page_set_names(arguments, old, kits)
    pair = f"ui-{release.commit[:12]}" + "".join(f"-{name}-{package['commit'][:12]}" for name, package in packages.items())
    lock = {
        "schema": packager.LOCK_SCHEMA, "schema_version": packager.LOCK_SCHEMA_VERSION, "runtime": "simai-framework",
        "pair_id": pair, "bundle_id": f"{pair}-registry-{registry_sha[:8]}-exact-git-tree-v2",
        "publication_profile": "exact-git-tree-v2", "tag": None,
        "ui": release.source(),
        "packages": packages,
        "framework_registry": {
            "schema_id": "simai.framework.contract-registry", "compatibility_id": release.id, "profile": "plain-assets-v1",
            "relative_path": "contract/" + REGISTRY_PATH, "file_sha256": registry_sha,
            "source": {"tag": None, "commit": registry_revision, "tree": "contracts/generated", "mount": "contract",
                       "sha256": sha256(git(repository, "archive", "--format=tar", registry_revision, "contracts/generated")),
                       "files": files, "tree_oid": git(repository, "rev-parse", f"{registry_revision}:contracts/generated").decode().strip()},
            "documentation_source": {"schema": "docara.documentation_source.v1", "relative_path": "contract/" + DOCUMENTATION_PATH,
                                     "file_sha256": sha256(documentation_bytes)},
        },
        "boot": {"css": "ui/distr/core/css/core.min.css", "javascript": "ui/distr/core/js/core.min.js",
                 "smart_base": smart_base, "ui_base": "ui/distr/", "smart_base_path": "ui/distr/smart/",
                 **({"sets": page_sets} if page_sets else {})},
        "components": compose_components(old.get("components") or {}, release, kits, set(arguments.drop or [])),
    }
    accept(kits, packages, lock, repository, arguments.ui_builder)
    return lock


def encode(lock: dict) -> bytes:
    return (json.dumps(lock, indent=2, ensure_ascii=False) + "\n").encode()


# ---------------------------------------------------------------- what else moves with the lock

ADMIN_PIN = re.compile(r"'resource_owner' => '(larena/(?:ui|admin))', 'resource_path' => '([^']+)', 'resource_sha256' => '([0-9a-f]{64})'")


def admin_pins(admin: Path, lock_bytes: bytes | None) -> tuple[list[tuple[str, str, str, str]], str, str]:
    """The AdminProductAssetManifest digests that no longer match the files they name: (owner, path, pinned, now)."""
    manifest = admin / "src" / "Assets" / "AdminProductAssetManifest.php"
    if not manifest.is_file():
        raise Refused(f"{admin} is not a larena/admin checkout (no src/Assets/AdminProductAssetManifest.php)")
    text = manifest.read_text()
    stale = []

    def now(owner: str, path: str) -> str | None:
        if owner == "larena/ui" and path == "resources/sf/runtime-lock.json" and lock_bytes is not None:
            return sha256(lock_bytes)
        file = (PACKAGE_ROOT if owner == "larena/ui" else admin) / path
        return sha256(file.read_bytes()) if file.is_file() else None

    def swap(match: re.Match) -> str:
        current = now(match.group(1), match.group(2))
        if current is None or current == match.group(3):
            return match.group(0)
        stale.append((match.group(1), match.group(2), match.group(3), current))
        return match.group(0).replace(match.group(3), current)

    rewritten = ADMIN_PIN.sub(swap, text)
    return stale, text, rewritten


def identity_changes(old: dict, new: dict) -> dict[str, str]:
    changes: dict[str, str] = {}

    def note(before: object, after: object) -> None:
        if isinstance(before, str) and isinstance(after, str) and before != after:
            changes[before] = after

    note(old.get("bundle_id"), new["bundle_id"])
    note(old.get("pair_id"), new["pair_id"])
    for key in ("release", "commit", "sha256"):
        note((old.get("ui") or {}).get(key), new["ui"][key])
    for name, package in new["packages"].items():
        for key in ("release", "commit", "sha256", "receipt_sha256"):
            note(((old.get("packages") or {}).get(name) or {}).get(key), package[key])
    for key in ("commit", "sha256"):
        note(old["framework_registry"]["source"].get(key), new["framework_registry"]["source"][key])
    note(old["framework_registry"].get("file_sha256"), new["framework_registry"]["file_sha256"])
    return changes


def report_admin(arguments: argparse.Namespace, lock_bytes: bytes, write: bool) -> list[tuple[str, str, str, str]]:
    if arguments.admin is None:
        return []
    stale, text, rewritten = admin_pins(arguments.admin, lock_bytes)
    for owner, path, pinned, now in stale:
        print(f"admin pin {owner} {path}: {pinned[:12]} -> {now[:12]}")
    if write and stale:
        (arguments.admin / "src" / "Assets" / "AdminProductAssetManifest.php").write_text(rewritten)
        print(f"admin: rewrote {len(stale)} digests in src/Assets/AdminProductAssetManifest.php (commit it in larena/admin)")
    elif stale:
        print(f"admin: {len(stale)} digests to update (run write with --write-admin, or update them by hand)")
    return stale


# ---------------------------------------------------------------- commands

def differences(left: object, right: object, path: str = "") -> list[str]:
    if isinstance(left, dict) and isinstance(right, dict):
        found = []
        for key in sorted(set(left) | set(right)):
            if key not in left:
                found.append(f"{path}{key}: only in the composed lock")
            elif key not in right:
                found.append(f"{path}{key}: only in the lock file")
            else:
                found.extend(differences(left[key], right[key], f"{path}{key}."))
        return found
    return [] if left == right else [f"{path.rstrip('.')}: lock file {json.dumps(left)[:120]}, composed {json.dumps(right)[:120]}"]


def command_check(arguments: argparse.Namespace, lock_path: Path, kits: dict[str, Kit]) -> int:
    lock_bytes = lock_path.read_bytes()
    try:
        lock = packager.runtime_lock(json.loads(lock_bytes))
    except (ValueError, RuntimeError) as error:
        raise Refused(f"{lock_path}: {error}") from None
    absent = sorted(set(lock["packages"]) - set(kits))
    extra = sorted(set(kits) - set(lock["packages"]))
    if absent or extra:
        raise Refused("the kits given are not the lock's: " + ", ".join([*(f"missing {n}" for n in absent), *(f"not pinned {n}" for n in extra)]))
    release = Release(arguments.ui_repository, lock["ui"]["release"], arguments.ui_ref)
    for name, package in lock["packages"].items():
        with tempfile.TemporaryDirectory(prefix="repin-kits-") as scratch:
            try:
                packager.package_receipt(package, kits[name].archive, Path(scratch))
            except RuntimeError as error:
                raise Refused(f"kit {name}: {error}") from None
    arguments.registry = lock["framework_registry"]["source"]["commit"]
    composed = compose(arguments, lock, kits, release)
    problems = differences(lock, composed)
    if lock["pair_id"] != packager.pair_id(lock):
        problems.append("pair_id is not composed from the ui and package commits")
    for problem in problems:
        print("differs: " + problem, file=sys.stderr)
    stale = report_admin(arguments, lock_bytes, write=False)
    if problems or stale:
        print(f"check failed: {len(problems)} lock differences, {len(stale)} admin digests", file=sys.stderr)
        return 1
    print(f"lock ok: {lock['bundle_id']} ({', '.join(package['release'] for package in lock['packages'].values())})")
    return 0


def command_write(arguments: argparse.Namespace, lock_path: Path, kits: dict[str, Kit]) -> int:
    if not arguments.release:
        raise Refused("write needs --release ui-<12>")
    old = json.loads(lock_path.read_bytes())
    try:
        packager.runtime_lock(old)
    except RuntimeError as error:
        raise Refused(f"{lock_path}: {error}") from None
    release = Release(arguments.ui_repository, arguments.release, arguments.ui_ref)
    lock = compose(arguments, old, kits, release)
    lock_bytes = encode(lock)
    unchanged = lock_bytes == lock_path.read_bytes()
    if not unchanged:
        lock_path.write_bytes(lock_bytes)
    print(("lock unchanged: " if unchanged else "lock written: ") + lock["bundle_id"])
    changes = identity_changes(old, lock)
    if changes:
        print("identities that moved (replace them where they are named: this package's tests, Root's release manifest and composer locks):")
        for before, after in sorted(changes.items(), key=lambda item: -len(item[0])):
            print(f"  {before} -> {after}")
    report_admin(arguments, lock_bytes, write=arguments.write_admin)
    return 0


def pairs(values: list[str] | None, what: str) -> dict[str, str]:
    result: dict[str, str] = {}
    for value in values or []:
        name, separator, item = value.partition("=")
        if not separator or not name or not item or name in result:
            raise Refused(f"{what} {value!r}: use NAME=VALUE once per name")
        result[name] = item
    return result


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Repin the SIMAI Framework kits of the Larena runtime lock.")
    parser.add_argument("command", choices=["write", "check"])
    parser.add_argument("--ui-repository", type=Path, default=Path(os.environ["SIMAI_UI_REPOSITORY"]) if os.environ.get("SIMAI_UI_REPOSITORY") else None)
    parser.add_argument("--ui-ref", default="origin/main")
    parser.add_argument("--release")
    parser.add_argument("--registry")
    parser.add_argument("--kit", action="append", type=Path, default=[])
    parser.add_argument("--range", action="append", metavar="NAME=FILE")
    parser.add_argument("--licence", action="append", metavar="NAME=REF")
    parser.add_argument("--drop", action="append", metavar="TAG")
    parser.add_argument("--page-sets", metavar="NAMES", help="the sets admin pages name in data-sf-sets, e.g. 'admin view'")
    parser.add_argument("--ui-builder", type=Path, default=Path(os.environ["SIMAI_UI_BUILDER_ROOT"]) if os.environ.get("SIMAI_UI_BUILDER_ROOT") else None)
    parser.add_argument("--lock", type=Path, default=DEFAULT_LOCK)
    parser.add_argument("--admin", type=Path)
    parser.add_argument("--write-admin", action="store_true")
    arguments = parser.parse_args(argv)
    try:
        if arguments.ui_repository is None or not arguments.kit:
            raise Refused("give --ui-repository (or SIMAI_UI_REPOSITORY) and at least one --kit")
        if arguments.write_admin and (arguments.command != "write" or arguments.admin is None):
            raise Refused("--write-admin goes with write and --admin")
        if arguments.command == "check" and (arguments.release or arguments.registry or arguments.licence or arguments.drop
                                             or arguments.page_sets is not None):
            raise Refused("check reads the release, the registry, the licences and the components from the lock")
        arguments.licence_options = pairs(arguments.licence, "--licence")
        kits = read_kits(arguments.kit, {name: Path(path) for name, path in pairs(arguments.range, "--range").items()})
        if arguments.command == "check":
            return command_check(arguments, arguments.lock, kits)
        return command_write(arguments, arguments.lock, kits)
    except Refused as error:
        print(f"refused: {error}", file=sys.stderr)
        return 1
    except (OSError, ValueError, KeyError) as error:
        print(f"refused: unreadable input: {error!r}"[:500], file=sys.stderr)
        return 64


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
