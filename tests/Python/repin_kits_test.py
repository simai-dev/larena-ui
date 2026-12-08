"""scripts/repin-kits.py over a small made-up release and two kits.

The release is a Git repository with a distr tree, its release lock and a bound contract registry; the kits are tiny
archives with the receipts a builder would write: `admin`, a set built over the release (set.json, one element), and
`pro`, a package with no passport built over another release and accepted by its pair range. The pair range over the
release is checked by a stand-in for simai/ui-builder scripts/set-pair-range.py whose verdict the test sets.

Run: python3 -I tests/Python/repin_kits_test.py
"""

import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "repin-kits.py"
LOCK_SCHEMA = "larena.ui.frontend_runtime_lock"


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def write_json(path: Path, value) -> bytes:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (json.dumps(value, indent=2) + "\n").encode()
    path.write_bytes(data)
    return data


def git(repository: Path, *arguments: str) -> str:
    return subprocess.check_output(["git", "-C", str(repository), "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                                    "-c", "commit.gpgsign=false", *arguments]).decode()


class Fixture:
    def __init__(self, root: Path):
        self.root = root
        self.ui = root / "ui"
        files = {
            "distr/core/css/core.min.css": "body{}\n",
            "distr/core/js/core.min.js": "window.sf=1;\n",
            "distr/smart/button/js/button.js": "window.sfButton=1;\n",
            "distr/smart/button/js/button.min.js": "window.sfButton=1;\n",
            "distr/smart/button/component.json": json.dumps({"settings": {"text": {}, "appearance": {}},
                                                             "aliases": {"rows": [{"kind": "setting", "from": "variant", "to": "appearance"}]}}),
            "distr/smart/button/smart.manifest.json": json.dumps({"custom_element": "sf-button", "inputs": {"properties": {"text": {}}}}),
            "distr/smart/old/js/old.js": "window.sfOld=1;\n",
            "distr/smart/old/component.json": json.dumps({"settings": {}}),
        }
        for path, text in files.items():
            (self.ui / path).parent.mkdir(parents=True, exist_ok=True)
            (self.ui / path).write_text(text)
        git(self.ui, "init", "-q")
        git(self.ui, "add", ".")
        git(self.ui, "commit", "-q", "-m", "release")
        self.commit = git(self.ui, "rev-parse", "HEAD").strip()
        self.release = "ui-" + self.commit[:12]
        write_json(self.ui / f"contracts/releases/{self.release}.lock.json", {
            "schema_id": "simai.framework.release-lock", "schema_version": 2, "compatibility_id": self.release,
            "runtime_sources": {"core": {"commit": self.commit, "revision": self.commit, "runtime_path": "distr",
                                         "runtime_tree": git(self.ui, "rev-parse", f"{self.commit}:distr").strip(),
                                         "archive_sha256": sha(subprocess.check_output(["git", "-C", str(self.ui), "archive", "--format=tar", self.commit, "distr"]))}},
            "build_inputs": {"source": {"owner": "simai/ui-source", "commit": "2" * 40}},
        })
        write_json(self.ui / "contracts/generated/framework-contract-registry.json", {"compatibility": {"id": self.release}})
        write_json(self.ui / "contracts/generated/documentation-source.json", {})
        git(self.ui, "add", ".")
        git(self.ui, "commit", "-q", "-m", "bind")
        self.registry = git(self.ui, "rev-parse", "HEAD").strip()

        self.admin = self.kit("admin", "a" * 40, self.release, {
            "set.json": json.dumps({"id": "admin", "components": [{"element": "sf-admin-menu", "folder": "admin-menu"}]}),
            "smart/admin-menu/js/admin-menu.js": "window.sfAdminMenu=1;\n",
            "smart/admin-menu/js/admin-menu.min.js": "window.sfAdminMenu=1;\n",
            "smart/admin-menu/smart.manifest.json": json.dumps({"custom_element": "sf-admin-menu", "composition": {"uses": ["smart.button"]},
                                                               "inputs": {"properties": {"open": {"type": "boolean"}, "items": {"type": "array"}}}}),
        })
        self.pro = self.kit("pro", "b" * 40, "ui-000000000000", {
            "smart/view/js/view.js": "window.sfView=1;\n",
            "smart/view/css/view.css": ".v{}\n",
            "smart/view/smart.manifest.json": json.dumps({"custom_element": "sf-view", "inputs": {"properties": {"layout": {}}}}),
        })
        self.write_range(self.pro, {"core_runtime": ">=1.0.0"})
        self.builder = root / "ui-builder"
        (self.builder / "scripts").mkdir(parents=True)
        (self.builder / "scripts" / "set-pair-range.py").write_text(
            "import json, sys\nfrom pathlib import Path\n"
            "verdict = Path(__file__).with_name('verdict.json')\n"
            "if verdict.is_file():\n"
            "    print(json.dumps({'pairs': [{'problems': json.loads(verdict.read_text())}]}))\n"
            "    sys.exit(1)\n"
            "print(json.dumps({'pairs': [{'status': 'within'}]}))\n")
        self.lock = root / "runtime-lock.json"
        write_json(self.lock, self.old_lock())

    def kit(self, name: str, commit: str, built_over: str, members: dict) -> Path:
        directory = self.root / f"kit-{name}"
        directory.mkdir()
        buffer = io.BytesIO()
        with tarfile.open(fileobj=buffer, mode="w", format=tarfile.USTAR_FORMAT) as archive:
            for path, text in members.items():
                data = text.encode()
                info = tarfile.TarInfo(path)
                info.size, info.mode, info.mtime = len(data), 0o644, 0
                archive.addfile(info, io.BytesIO(data))
        tar = buffer.getvalue()
        (directory / f"package-{name}.tar").write_bytes(tar)
        receipt = {
            "schema_id": "simai.framework.product-package-receipt", "schema_version": 1, "package": name,
            "package_source": {"repository": f"simai/ui-{name}", "revision": commit, "path": "package", "tree": "1" * 40},
            "licence": {"ref": "LicenseRef-Fixture"},
            "framework": {"release": built_over, "source": {"repository": "simai/ui-source", "revision": "2" * 40}},
            "builder": {"repository": "simai/ui-builder", "revision": "3" * 40, "clean": True},
            "output": {"runtime_path": "smart", "archive_sha256": sha(tar), "files_count": len(members), "manifest_sha256": "4" * 64},
            "required_files": [],
        }
        if "set.json" in members:
            receipt["set"] = {"passport": "set.json", "sha256": sha(members["set.json"].encode())}
        write_json(directory / "package-receipt.json", receipt)
        return directory

    def write_range(self, directory: Path, requires: dict) -> None:
        receipt_bytes = (directory / "package-receipt.json").read_bytes()
        receipt = json.loads(receipt_bytes)
        requires = {"core_runtime": ">=1.0.0", "runtime": None, "relations": [], "elements": [], "free_elements": [],
                    "core_folder": None, "variables": [], "js_api": [], **requires}
        write_json(directory / "pair-range.json", {
            "schema": "simai.framework.set-pair-range", "schema_version": 1, "set": receipt["package"],
            "release": f"{receipt['package']}-{receipt['package_source']['revision'][:12]}", "version": None,
            "repository": receipt["package_source"]["repository"],
            "package": {"source_revision": receipt["package_source"]["revision"], "build_revision": "5" * 40,
                        "receipt_sha256": sha(receipt_bytes), "manifest_sha256": receipt["output"]["manifest_sha256"],
                        "archive_sha256": receipt["output"]["archive_sha256"], "files_count": receipt["output"]["files_count"]},
            "built_over": {"pair": receipt["framework"]["release"], "commit": "6" * 40, "source_revision": "2" * 40},
            "requires": requires,
            "interface_sha256": sha(json.dumps(requires, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()),
            "expires": None, "not_covered": [], "tooling": {}, "created_on": "2026-12-07", "claims": {"production_ready": False},
        })

    def old_lock(self) -> dict:
        """The lock before the repin: the same kits' names, the components Larena loads, nothing else trusted."""
        package = {"release": "pro-000000000000", "commit": "0" * 40, "licence": {"ref": "Old", "tier": "bundled-larena"}}
        return {
            "schema": LOCK_SCHEMA, "schema_version": 6, "pair_id": "old", "bundle_id": "old",
            "ui": {"release": "ui-000000000000", "commit": "0" * 40, "sha256": "0" * 64},
            "packages": {"pro": package, "admin": {**package, "release": "admin-000000000000"}},
            "framework_registry": {"file_sha256": "0" * 64, "source": {"commit": "0" * 40, "sha256": "0" * 64}},
            "components": {
                "sf-button": {"source": "ui/distr/smart/buttons", "javascript": "ui/distr/smart/buttons/js/buttons.js", "css": None,
                              "attributes": ["variant", "aria-label", "id", "class"], "package": "framework"},
                "sf-view": {"source": "pro/smart/view", "javascript": "pro/smart/view/js/view.js", "css": None,
                            "requires": [], "attributes": ["id", "class"], "package": "pro"},
            },
        }

    def run(self, *arguments: str, kits=None) -> subprocess.CompletedProcess:
        kits = kits if kits is not None else ["--kit", str(self.pro), "--kit", str(self.admin)]
        return subprocess.run([sys.executable, "-I", str(SCRIPT), *arguments, "--ui-repository", str(self.ui), "--ui-ref", "HEAD",
                               "--ui-builder", str(self.builder), "--lock", str(self.lock), *kits],
                              capture_output=True, text=True, env={**os.environ, "SIMAI_UI_BUILDER_ROOT": ""})

    def write(self, *arguments: str, kits=None) -> subprocess.CompletedProcess:
        return self.run("write", "--release", self.release, "--registry", self.registry, *arguments, kits=kits)


class RepinKitsTest(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory(prefix="repin-kits-test-")
        self.fixture = Fixture(Path(self.scratch.name))

    def tearDown(self):
        self.scratch.cleanup()

    def test_write_composes_the_lock_from_the_release_and_the_kits(self):
        f = self.fixture
        result = f.write()
        self.assertEqual(result.returncode, 0, result.stderr)
        lock = json.loads(f.lock.read_text())
        pair = f"{f.release}-pro-bbbbbbbbbbbb-admin-aaaaaaaaaaaa"
        self.assertEqual(lock["pair_id"], pair)
        registry = sha((f.ui / "contracts/generated/framework-contract-registry.json").read_bytes())
        self.assertEqual(lock["bundle_id"], f"{pair}-registry-{registry[:8]}-exact-git-tree-v2")
        self.assertEqual(lock["ui"]["commit"], f.commit)
        self.assertEqual(lock["framework_registry"]["source"]["commit"], f.registry)
        self.assertEqual(lock["packages"]["admin"]["requires_framework"], f.release)
        self.assertNotIn("pair_range", lock["packages"]["admin"])
        self.assertEqual(lock["packages"]["pro"]["pair_range"]["checked_over"], f.release)
        self.assertEqual(lock["packages"]["pro"]["pair_range"]["sha256"], sha((f.pro / "pair-range.json").read_bytes()))
        self.assertEqual(lock["packages"]["pro"]["licence"], {"ref": "LicenseRef-Fixture", "tier": "bundled-larena"})
        button = lock["components"]["sf-button"]
        # The free component moves to its current folder and built file; a former setting name leaves.
        self.assertEqual(button["source"], "ui/distr/smart/button")
        self.assertEqual(button["javascript"], "ui/distr/smart/button/js/button.min.js")
        self.assertEqual(button["attributes"], ["text", "appearance", "aria-label", "id", "class"])
        menu = lock["components"]["sf-admin-menu"]
        self.assertEqual(menu["package"], "admin")
        self.assertEqual(menu["javascript"], "admin/smart/admin-menu/js/admin-menu.min.js")
        self.assertEqual(menu["requires"], ["sf-button"])
        self.assertEqual(menu["island"], {"items": "list"})
        view = lock["components"]["sf-view"]
        self.assertEqual((view["javascript"], view["css"]), ("pro/smart/view/js/view.js", "pro/smart/view/css/view.css"))
        self.assertIn("layout", view["attributes"])
        self.assertIn("identities that moved", result.stdout)

    def test_check_passes_on_the_written_lock_and_names_a_difference(self):
        f = self.fixture
        self.assertEqual(f.write().returncode, 0)
        written = f.lock.read_bytes()
        result = f.run("check")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("lock ok", result.stdout)
        self.assertEqual(f.lock.read_bytes(), written, "check writes nothing")
        again = f.write()
        self.assertIn("lock unchanged", again.stdout)
        lock = json.loads(written)
        lock["components"]["sf-button"]["css"] = "ui/distr/smart/button/css/button.css"
        lock["packages"]["admin"]["files"] = 99
        write_json(f.lock, lock)
        result = f.run("check")
        self.assertEqual(result.returncode, 1)
        self.assertIn("kit admin: runtime_file_count_mismatch:admin", result.stderr)
        lock["packages"]["admin"]["files"] = 4
        write_json(f.lock, lock)
        result = f.run("check")
        self.assertEqual(result.returncode, 1)
        self.assertIn("differs: components.sf-button.css", result.stderr)

    def test_a_kit_over_another_release_needs_its_pair_range(self):
        f = self.fixture
        (f.pro / "pair-range.json").unlink()
        result = f.write()
        self.assertEqual(result.returncode, 1)
        self.assertIn("kit pro (pro-bbbbbbbbbbbb) is built over ui-000000000000", result.stderr)
        self.assertIn("bring its pair range", result.stderr)
        self.assertEqual(json.loads(f.lock.read_text())["pair_id"], "old", "a refused run writes nothing")

    def test_a_pair_range_the_release_does_not_keep_stops_the_run(self):
        f = self.fixture
        write_json(f.builder / "scripts" / "verdict.json", [f"core_runtime: {f.release} runs 0.9.0, the set needs >=1.0.0"])
        result = f.write()
        self.assertEqual(result.returncode, 1)
        self.assertIn(f"kit pro (pro-bbbbbbbbbbbb) does not fit {f.release}: core_runtime", result.stderr)
        self.assertEqual(json.loads(f.lock.read_text())["pair_id"], "old")

    def test_a_range_of_other_bytes_and_an_archive_of_other_bytes_are_refused(self):
        f = self.fixture
        moved = f.root / "elsewhere.json"
        write_json(moved, {**json.loads((f.pro / "pair-range.json").read_text()), "release": "pro-000000000000"})
        result = f.write("--range", f"pro={moved}")
        self.assertEqual(result.returncode, 1)
        self.assertIn("component_package_pair_range_mismatch:pro:release", result.stderr)
        (f.admin / "package-admin.tar").write_bytes(b"other bytes")
        result = f.write()
        self.assertEqual(result.returncode, 1)
        self.assertIn("kit admin: no archive", result.stderr)

    def test_a_component_gone_from_the_release_stops_until_dropped(self):
        f = self.fixture
        lock = f.old_lock()
        lock["components"]["sf-gone"] = {"source": "ui/distr/smart/gone", "javascript": "x", "css": None, "attributes": [], "package": "framework"}
        write_json(f.lock, lock)
        result = f.write()
        self.assertEqual(result.returncode, 1)
        self.assertIn("sf-gone (no distr/smart/gone", result.stderr)
        self.assertIn("--drop TAG", result.stderr)
        result = f.write("--drop", "sf-gone")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn("sf-gone", json.loads(f.lock.read_text())["components"])

    def test_admin_digests_are_listed_and_written_only_on_request(self):
        f = self.fixture
        admin = f.root / "admin"
        (admin / "src" / "Assets").mkdir(parents=True)
        (admin / "resources").mkdir()
        (admin / "resources" / "admin.css").write_text(".a{}\n")
        manifest = admin / "src" / "Assets" / "AdminProductAssetManifest.php"
        manifest.write_text("<?php\n"
                            f"['resource_owner' => 'larena/ui', 'resource_path' => 'resources/sf/runtime-lock.json', 'resource_sha256' => '{'0' * 64}'],\n"
                            f"['resource_owner' => 'larena/admin', 'resource_path' => 'resources/admin.css', 'resource_sha256' => '{sha(b'.a{}' + bytes([10]))}'],\n")
        before = manifest.read_text()
        result = f.write("--admin", str(admin))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("admin pin larena/ui resources/sf/runtime-lock.json: 000000000000 -> ", result.stdout)
        self.assertNotIn("resources/admin.css", result.stdout)
        self.assertEqual(manifest.read_text(), before, "without --write-admin the admin checkout is not touched")
        self.assertEqual(f.run("check", "--admin", str(admin)).returncode, 1)
        result = f.write("--admin", str(admin), "--write-admin")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(sha(f.lock.read_bytes()), manifest.read_text())
        self.assertEqual(f.run("check", "--admin", str(admin)).returncode, 0)

    def test_a_set_element_using_its_own_set_requires_it_and_page_sets_reach_boot(self):
        f = self.fixture
        view = f.kit("view", "c" * 40, f.release, {
            "set.json": json.dumps({"id": "view", "components": [{"element": "sf-view-table", "folder": "view-table"},
                                                                 {"element": "sf-view-card", "folder": "view-card"}]}),
            "smart/view-table/js/view-table.js": "window.sfViewTable=1;\n",
            "smart/view-table/smart.manifest.json": json.dumps({"custom_element": "sf-view-table",
                                                               "composition": {"uses": ["smart.view-card", "smart.button"]}}),
            "smart/view-card/js/view-card.js": "window.sfViewCard=1;\n",
            "smart/view-card/smart.manifest.json": json.dumps({"custom_element": "sf-view-card"}),
        })
        kits = ["--kit", str(f.pro), "--kit", str(f.admin), "--kit", str(view)]
        result = f.write("--page-sets", "admin view", kits=kits)
        self.assertEqual(result.returncode, 0, result.stderr)
        lock = json.loads(f.lock.read_text())
        self.assertEqual(lock["components"]["sf-view-table"]["requires"], ["sf-view-card", "sf-button"])
        self.assertEqual(lock["boot"]["sets"], ["admin", "view"])
        self.assertNotIn("size", lock["components"]["sf-view-table"]["attributes"])
        # The next write keeps the page sets from the lock; check refuses to be told them.
        self.assertEqual(f.write(kits=kits).returncode, 0)
        self.assertEqual(json.loads(f.lock.read_text())["boot"]["sets"], ["admin", "view"])
        told = f.run("check", "--page-sets", "view", kits=kits)
        self.assertEqual(told.returncode, 1)
        self.assertIn("check reads the release", told.stderr)
        refused = f.write("--page-sets", "pro", kits=kits)
        self.assertEqual(refused.returncode, 1)
        self.assertIn("page set 'pro' is not a given kit with a set passport", refused.stderr)

    def test_bad_input_is_refused_with_a_reason(self):
        f = self.fixture
        self.assertIn("at least one --kit", f.run("check", kits=[]).stderr)
        self.assertIn("check reads the release", f.run("check", "--release", f.release).stderr)
        result = f.run("check", kits=["--kit", str(f.admin)])
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing pro", result.stderr)
        self.assertIn("a free release is ui-<12 hex>", f.run("write", "--release", "ui-x").stderr)


if __name__ == "__main__":
    unittest.main(verbosity=1)
