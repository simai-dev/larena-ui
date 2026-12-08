<?php

declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';

use Larena\Ui\Frontend\ComponentPackageRequirements;
use Larena\Ui\Frontend\FrontendRuntimeLock;

$lockFile = dirname(__DIR__, 2) . '/resources/sf/runtime-lock.json';
$lock = json_decode((string) file_get_contents($lockFile), true, 512, JSON_THROW_ON_ERROR);
assert(is_array($lock));
// The pinned pair moves with every repin; the test reads it from the lock instead of naming it.
$pinnedRelease = $lock['packages']['view']['release'];
// The pinned free pair; a set may be built over an earlier one and accepted over this one through its pair range.
$pinnedFramework = $lock['ui']['release'];

/** @param array<string, mixed> $sets */
function componentConsumer(string $name, array $sets): array
{
    return ['name' => $name, 'extra' => ['larena' => ['component_packages' => $sets]]];
}

$admin = componentConsumer('larena/admin', ['view' => [
    'releases' => '*',
    'release_repository' => 'simai/ui-view',
    'source_repositories' => ['simai/ui-admin', 'simai/ui-view'],
]]);

// ok: the bundled lock pins the set admin declares, built over the pinned Framework release, with every hash.
$ok = ComponentPackageRequirements::fromComposerManifests([$admin, ['name' => 'larena/core', 'extra' => []]])->check($lock);
assert($ok['schema'] === 'larena.ui.component_package_check' && $ok['status'] === 'passed' && $ok['errors'] === []);
assert($ok['framework_release'] === $pinnedFramework);
// Chart, the Admin set and the Editor set are pinned next to the View set; a set no package here declares is reported, not refused.
assert($ok['pinned'] === ['chart' => $lock['packages']['chart']['release'], 'admin' => $lock['packages']['admin']['release'], 'editor' => $lock['packages']['editor']['release'], 'view' => $pinnedRelease]);
assert($ok['declared'] === ['view' => ['larena/admin']] && $ok['unrequested'] === ['chart', 'admin', 'editor']);

// An exact release list accepts the pinned release.
$exact = componentConsumer('larena/admin', ['view' => ['releases' => ['view-000000000000', $pinnedRelease]]]);
assert(ComponentPackageRequirements::fromComposerManifests([$exact])->check($lock)['errors'] === []);

// missing: a package needs a set the lock does not pin.
$chat = componentConsumer('larena/chat', ['chat' => ['releases' => '*']]);
$missing = ComponentPackageRequirements::fromComposerManifests([$admin, $chat])->check($lock);
assert($missing['status'] === 'failed' && $missing['errors'] === ['component_package_missing:chat:larena/chat']);

// not accepted: the pinned release is outside the declared list.
$older = componentConsumer('larena/admin', ['view' => ['releases' => ['view-000000000000']]]);
$notAccepted = ComponentPackageRequirements::fromComposerManifests([$older])->check($lock);
assert($notAccepted['errors'] === ['component_package_release_not_accepted:view:larena/admin']);

// The declaration is read as release repository and accepted sources.
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->declarations() === ['larena/admin' => ['view' => [
    'releases' => '*',
    'release_repository' => 'simai/ui-view',
    'source_repositories' => ['simai/ui-admin', 'simai/ui-view'],
]]]);

// release repository: the pinned set is released from another repository than the declaration names.
$elsewhere = componentConsumer('larena/admin', ['view' => ['releases' => '*', 'release_repository' => 'simai/elsewhere']]);
assert(ComponentPackageRequirements::fromComposerManifests([$elsewhere])->check($lock)['errors']
    === ['component_package_release_repository_mismatch:view:larena/admin']);
// `repository`, the key used before sources and releases were split, is the release repository.
$aliased = componentConsumer('larena/admin', ['view' => ['releases' => '*', 'repository' => 'simai/ui-view']]);
assert(ComponentPackageRequirements::fromComposerManifests([$aliased])->declarations()['larena/admin']['view']
    === ['releases' => '*', 'release_repository' => 'simai/ui-view', 'source_repositories' => null]);
assert(ComponentPackageRequirements::fromComposerManifests([$aliased])->check($lock)['errors'] === []);
$aliasedElsewhere = componentConsumer('larena/admin', ['view' => ['releases' => '*', 'repository' => 'simai/elsewhere']]);
assert(ComponentPackageRequirements::fromComposerManifests([$aliasedElsewhere])->check($lock)['errors']
    === ['component_package_release_repository_mismatch:view:larena/admin']);

// source repositories: a set built from simai/ui-admin and released from simai/ui-view passes; a declaration that
// accepts only simai/ui-view refuses it; a lock that names an unknown source or release repository fails for everyone.
$adminSourced = $lock;
$adminSourced['packages']['view']['repository'] = 'simai/ui-admin';
$adminSourced['packages']['view']['release_repository'] = 'simai/ui-view';
$onUiPro = componentConsumer('larena/admin', ['view' => ['releases' => '*', 'release_repository' => 'simai/ui-view',
    'source_repositories' => ['simai/ui-admin', 'simai/ui-view']]]);
$adminSourcedCheck = ComponentPackageRequirements::fromComposerManifests([$onUiPro])->check($adminSourced);
assert($adminSourcedCheck['status'] === 'passed' && $adminSourcedCheck['errors'] === []);
assert(ComponentPackageRequirements::releaseRepository($adminSourced['packages']['view']) === 'simai/ui-view');
// simai/larena-ui, where the set was built and released under the former name larena, is neither a source nor a
// release repository any more: a lock that names it fails for everyone.
$formerSource = $lock;
$formerSource['packages']['view']['repository'] = 'simai/larena-ui';
$formerSource['packages']['view']['release_repository'] = 'simai/ui-view';
assert(ComponentPackageRequirements::fromComposerManifests([])->check($formerSource)['errors']
    === ['component_package_source_repository_invalid:view']);
$formerRelease = $lock;
$formerRelease['packages']['view']['release_repository'] = 'simai/larena-ui';
assert(ComponentPackageRequirements::fromComposerManifests([])->check($formerRelease)['errors']
    === ['component_package_release_repository_invalid:view']);
$formerUnsplit = $lock;
$formerUnsplit['packages']['view']['repository'] = 'simai/larena-ui';
unset($formerUnsplit['packages']['view']['release_repository']);
assert(ComponentPackageRequirements::fromComposerManifests([])->check($formerUnsplit)['errors']
    === ['component_package_source_repository_invalid:view', 'component_package_release_repository_invalid:view']);
// The SIMAI Chart set, built from and released on simai/ui-chart next to the View set, passes for a package that declares it;
// pinned from any other repository it fails.
$withChart = $lock;
$withChart['packages']['chart'] = [...$lock['packages']['view'], 'release' => 'chart-b9d62c6d81a0',
    'commit' => 'b9d62c6d81a0028ae16487583f2732cb38ff0852', 'repository' => 'simai/ui-chart', 'package_path' => 'package'];
unset($withChart['packages']['chart']['release_repository']);
$charts = componentConsumer('larena/dashboard', ['chart' => ['releases' => '*', 'release_repository' => 'simai/ui-chart',
    'source_repositories' => ['simai/ui-chart']]]);
$chartCheck = ComponentPackageRequirements::fromComposerManifests([$admin, $charts])->check($withChart);
assert($chartCheck['errors'] === [] && $chartCheck['pinned'] === ['chart' => 'chart-b9d62c6d81a0', 'admin' => $lock['packages']['admin']['release'], 'editor' => $lock['packages']['editor']['release'], 'view' => $pinnedRelease]);
$chartElsewhere = $withChart;
$chartElsewhere['packages']['chart']['repository'] = 'simai/ui-chat';
assert(ComponentPackageRequirements::fromComposerManifests([])->check($chartElsewhere)['errors']
    === ['component_package_source_repository_invalid:chart', 'component_package_release_repository_invalid:chart']);

// Without release_repository a set is released from its own repository (locks written before the split).
$unsplit = $lock['packages']['view'];
unset($unsplit['release_repository']);
assert(ComponentPackageRequirements::releaseRepository($unsplit) === $unsplit['repository']);
$uiProOnly = componentConsumer('larena/admin', ['view' => ['releases' => '*', 'source_repositories' => ['simai/ui-view']]]);
assert(ComponentPackageRequirements::fromComposerManifests([$uiProOnly])->check($adminSourced)['errors']
    === ['component_package_source_repository_not_accepted:view:larena/admin']);
$uiProSourced = $lock;
$uiProSourced['packages']['view']['repository'] = 'simai/ui-view';
unset($uiProSourced['packages']['view']['release_repository']);
assert(ComponentPackageRequirements::fromComposerManifests([$uiProOnly])->check($uiProSourced)['errors'] === []);
$unknownSource = $lock;
$unknownSource['packages']['view']['repository'] = 'simai/elsewhere';
$unknownSource['packages']['view']['release_repository'] = 'simai/ui-view';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($unknownSource)['errors'] === [
    'component_package_source_repository_invalid:view',
    'component_package_source_repository_not_accepted:view:larena/admin',
]);
// Released from where it is built (no release_repository) works only for a release repository: simai/ui-admin is
// one since it releases the Admin set (admin-<12>, 2026-11-22).
$unreleased = $adminSourced;
unset($unreleased['packages']['view']['release_repository']);
assert(ComponentPackageRequirements::fromComposerManifests([])->check($unreleased)['errors'] === []);
assert(ComponentPackageRequirements::releaseRepository($unreleased['packages']['view']) === 'simai/ui-admin');

// framework mismatch: a pinned set built over another Framework release.
$drifted = $lock;
unset($drifted['packages']['view']['pair_range']);
$drifted['packages']['view']['requires_framework'] = 'ui-000000000000';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($drifted)['errors']
    === ['component_package_framework_mismatch:view']);

// pair receipt (Framework decision 2026-11-07): a set built over another pair passes with a pair receipt of the
// same release for the pinned pair, and only so.
$receipted = $drifted;
$receipted['packages']['view']['pair_receipt'] = ['pair' => $lock['ui']['release'], 'sha256' => str_repeat('a', 64), 'asset' => 'pair-receipt-' . $lock['ui']['release'] . '.json'];
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($receipted)['errors'] === []);
assert(ComponentPackageRequirements::pairError($receipted['packages']['view'], $lock['ui']['release']) === null);
$thirdPair = $receipted;
$thirdPair['packages']['view']['pair_receipt'] = ['pair' => 'ui-111111111111', 'sha256' => str_repeat('a', 64), 'asset' => 'pair-receipt-ui-111111111111.json'];
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($thirdPair)['errors'] === ['component_package_framework_mismatch:view']);
$ownPair = $receipted;
$ownPair['packages']['view']['pair_receipt'] = ['pair' => 'ui-000000000000', 'sha256' => str_repeat('a', 64), 'asset' => 'pair-receipt-ui-000000000000.json'];
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($ownPair)['errors'] === ['component_package_pair_receipt_invalid:view']);
foreach ([['sha256' => 'abc'], ['asset' => 'receipt.json'], ['extra' => 1]] as $broken) {
    $bad = $receipted;
    $bad['packages']['view']['pair_receipt'] = $broken + $receipted['packages']['view']['pair_receipt'];
    assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($bad)['errors'] === ['component_package_pair_receipt_invalid:view']);
}
$bad = $receipted;
$bad['packages']['view']['pair_receipt']['extra'] = 1;
assert(ComponentPackageRequirements::pairError($bad['packages']['view'], $lock['ui']['release']) === 'pair_receipt_invalid');

// pair range (SIMAI Framework decision 2026-11-09): a set built over another pair passes with a pair range of the same
// release checked over the pinned pair, and only so; an entry carries a pair receipt or a pair range, not both.
$ranged = $drifted;
$ranged['packages']['view']['pair_range'] = ['sha256' => str_repeat('a', 64), 'asset' => 'pair-range.json', 'interface_sha256' => str_repeat('c', 64), 'checked_over' => $lock['ui']['release']];
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($ranged)['errors'] === []);
assert(ComponentPackageRequirements::pairError($ranged['packages']['view'], $lock['ui']['release']) === null);
$otherPair = $ranged;
$otherPair['packages']['view']['pair_range']['checked_over'] = 'ui-111111111111';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($otherPair)['errors'] === ['component_package_framework_mismatch:view']);
$both = $ranged;
$both['packages']['view']['pair_receipt'] = $receipted['packages']['view']['pair_receipt'];
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($both)['errors'] === ['component_package_pair_range_invalid:view']);
foreach ([['sha256' => 'abc'], ['interface_sha256' => null], ['asset' => 'pair-range-ui-111111111111.json'], ['checked_over' => 'ui-1'], ['extra' => 1]] as $broken) {
    $bad = $ranged;
    $bad['packages']['view']['pair_range'] = $broken + $ranged['packages']['view']['pair_range'];
    assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($bad)['errors'] === ['component_package_pair_range_invalid:view']);
}
$bad = $ranged;
unset($bad['packages']['view']['pair_range']['checked_over']);
assert(ComponentPackageRequirements::pairError($bad['packages']['view'], $lock['ui']['release']) === 'pair_range_invalid');
$bad['packages']['view']['pair_range'] = 'pair-range.json';
assert(ComponentPackageRequirements::pairError($bad['packages']['view'], $lock['ui']['release']) === 'pair_range_invalid');

// receipt: every pinned set carries its archive, manifest and receipt hashes.
$unreceipted = $lock;
unset($unreceipted['packages']['view']['receipt_sha256']);
$unreceipted['packages']['view']['sha256'] = 'not-a-hash';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($unreceipted)['errors'] === [
    'component_package_receipt_missing:view:sha256',
    'component_package_receipt_missing:view:receipt_sha256',
]);

// extra set: a second pinned set nobody declares is allowed and reported; it is still checked.
$commit = str_repeat('c', 40);
$twoSets = $lock;
$twoSets['packages']['chat'] = [
    ...$lock['packages']['view'],
    'release' => 'chat-' . substr($commit, 0, 12),
    'commit' => $commit,
    'mount' => 'chat',
];
unset($twoSets['packages']['chat']['pair_range']);
$twoSets['packages']['chat']['requires_framework'] = $lock['ui']['release'];
$extra = ComponentPackageRequirements::fromComposerManifests([$admin])->check($twoSets);
assert($extra['status'] === 'passed' && $extra['unrequested'] === ['chart', 'admin', 'editor', 'chat']);
assert($extra['pinned'] === ['chart' => $lock['packages']['chart']['release'], 'admin' => $lock['packages']['admin']['release'], 'editor' => $lock['packages']['editor']['release'], 'view' => $pinnedRelease, 'chat' => 'chat-cccccccccccc']);
$twoSets['packages']['chat']['requires_framework'] = 'ui-000000000000';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($twoSets)['errors'] === ['component_package_framework_mismatch:chat']);
$twoSets['packages']['chat']['requires_framework'] = $lock['ui']['release'];
$twoSets['packages']['chat']['release'] = 'chat-000000000000';
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check($twoSets)['errors'] === ['component_package_release_invalid:chat']);

// Declarations are data only: unknown keys, bad names, empty lists and foreign release names are rejected.
foreach ([
    ['view' => ['releases' => '*', 'minimum' => 'larena-3f6c86da4dd6']],
    ['view' => ['releases' => []]],
    ['view' => ['releases' => ['chat-3f6c86da4dd6']]],
    ['view' => ['releases' => 'latest']],
    ['Larena' => ['releases' => '*']],
    ['ui' => ['releases' => '*']],
    ['view' => ['releases' => '*', 'repository' => 'not a repository']],
    ['view' => ['releases' => '*', 'release_repository' => 'not a repository']],
    // The alias and its new name together are ambiguous.
    ['view' => ['releases' => '*', 'repository' => 'simai/ui-view', 'release_repository' => 'simai/ui-view']],
    ['view' => ['releases' => '*', 'source_repositories' => 'simai/ui-admin']],
    ['view' => ['releases' => '*', 'source_repositories' => []]],
    ['view' => ['releases' => '*', 'source_repositories' => ['simai/ui-admin', 'not a repository']]],
    ['view' => ['releases' => '*', 'source_repositories' => ['admin' => 'simai/ui-admin']]],
    ['view' => ['releases' => '*', 'source_repository' => 'simai/ui-admin']],
    [['releases' => '*']],
] as $index => $sets) {
    $invalid = ComponentPackageRequirements::fromComposerManifests([componentConsumer('larena/admin', $sets)])->check($lock);
    assert($invalid['errors'] === ['component_package_declaration_invalid:larena/admin'], (string) $index);
}
// Packages outside larena/* and packages that declare nothing are not consumers.
assert(ComponentPackageRequirements::fromComposerManifests([componentConsumer('acme/admin', ['chat' => ['releases' => '*']])])->declarations() === []);

// A broken lock fails closed.
assert(ComponentPackageRequirements::fromComposerManifests([$admin])->check(['packages' => []])['errors'] === [
    'component_package_lock_invalid',
    'component_package_missing:view:larena/admin',
]);
// The former top-level larena slot (the set before Framework renamed it pro) is not read: the lock is invalid,
// alone or beside packages.
$legacy = $lock;
$legacy['larena'] = [...$legacy['packages']['view'], 'release' => 'larena-' . substr($legacy['packages']['view']['commit'], 0, 12)];
$legacyConsumer = componentConsumer('larena/admin', ['larena' => ['releases' => '*']]);
assert(in_array('component_package_lock_invalid', ComponentPackageRequirements::fromComposerManifests([$legacyConsumer])->check($legacy)['errors'], true));
unset($legacy['packages']);
$legacyResult = ComponentPackageRequirements::fromComposerManifests([$legacyConsumer])->check($legacy);
assert($legacyResult['status'] !== 'passed' && in_array('component_package_lock_invalid', $legacyResult['errors'], true));

// Package directories: every composer.json under the roots is read (the workspace this package sits in today).
$root = sys_get_temp_dir() . '/larena-ui-component-packages-' . bin2hex(random_bytes(4));
mkdir($root . '/admin', 0700, true);
mkdir($root . '/broken', 0700, true);
file_put_contents($root . '/admin/composer.json', json_encode($older, JSON_THROW_ON_ERROR));
file_put_contents($root . '/broken/composer.json', '{');
$fromDirectories = ComponentPackageRequirements::fromPackageDirectories([$root, $root . '/absent'])->check($lock);
assert($fromDirectories['errors'] === [
    'component_package_manifest_unreadable:broken',
    'component_package_release_not_accepted:view:larena/admin',
]);

// The CLI exits 1 with the codes on a mismatch and 0 on the bundled lock.
$cli = dirname(__DIR__, 2) . '/scripts/check-component-packages.php';
exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($cli) . ' --json --packages-dir=' . escapeshellarg($root) . ' 2>&1', $output, $exitCode);
$report = json_decode(implode("\n", $output), true, 512, JSON_THROW_ON_ERROR);
assert($exitCode === 1 && in_array('component_package_release_not_accepted:view:larena/admin', $report['errors'], true));
unlink($root . '/admin/composer.json');
unlink($root . '/broken/composer.json');
rmdir($root . '/admin');
rmdir($root . '/broken');
rmdir($root);
$output = [];
exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($cli) . ' --json --lock=' . escapeshellarg($lockFile) . ' --packages-dir=' . escapeshellarg(sys_get_temp_dir() . '/larena-ui-absent') . ' 2>&1', $output, $exitCode);
assert($exitCode === 0, implode("\n", $output));

// Pages declare every pinned set in SF_BOOT_CONFIG.packages: the boot script is generated from the lock, so a
// second set appears in it without a code change, in lock order.
$runtime = FrontendRuntimeLock::bundled();
assert(ComponentPackageRequirements::undeclaredBootPackages($lock, $runtime->bootPackagesScript('/b/')) === []);
// The cases below read the lock's View set alone (Chart, the Admin set and the Editor set are pinned next to it in the bundled lock).
$proLock = $lock;
unset($proLock['packages']['chart'], $proLock['packages']['admin'], $proLock['packages']['editor']);
$proLock['boot']['sets'] = ['view'];
$proLock['components'] = array_filter($proLock['components'], static fn (array $component): bool => !in_array($component['package'], ['chart', 'admin', 'editor'], true));
assert(ComponentPackageRequirements::undeclaredBootPackages($proLock, '{chat:{base:"/b/chat/smart/"}}') === ['view']);
assert(ComponentPackageRequirements::undeclaredBootPackages($proLock, 'packages: {view: {base: "/b/view/smart/"}}') === []);
assert(ComponentPackageRequirements::undeclaredBootPackages($proLock, '{xview:{base:"/b/"}}') === ['view']);
$twoSetLock = FrontendRuntimeLock::fromArray([
    ...$proLock,
    'packages' => [...$proLock['packages'], 'chat' => [...$twoSets['packages']['chat'], 'release' => 'chat-cccccccccccc', 'tree' => 'smart']],
    'pair_id' => FrontendRuntimeLock::composePairId($proLock['ui']['commit'], ['view' => $proLock['packages']['view']['commit'], 'chat' => $commit]),
    'bundle_id' => FrontendRuntimeLock::composeBundleId(
        FrontendRuntimeLock::composePairId($proLock['ui']['commit'], ['view' => $proLock['packages']['view']['commit'], 'chat' => $commit]),
        $proLock['framework_registry']['file_sha256'],
        $proLock['publication_profile'],
    ),
]);
$twoSetBoot = $twoSetLock->bootPackagesScript('/b/');
assert($twoSetBoot === '{view:{base:"\/b\/view\/smart\/"},chat:{base:"\/b\/chat\/smart\/"}}');
assert(ComponentPackageRequirements::undeclaredBootPackages($twoSetLock->toArray(), $twoSetBoot) === []);
assert(ComponentPackageRequirements::undeclaredBootPackages($twoSetLock->toArray(), $runtime->bootPackagesScript('/b/')) === ['chat']);

echo "ComponentPackageRequirementsTest passed.\n";
