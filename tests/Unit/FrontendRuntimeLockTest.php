<?php

declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';

use Larena\Core\Assets\VerifiedAssetBundlePublisher;
use Larena\Ui\Frontend\FrontendRuntimeLock;

$lock = FrontendRuntimeLock::bundled();
// The free Framework release and the sets built over it, pinned together: the View set (sf-view, sf-view-table,
// sf-view-properties ...) replaced Pro on 2026-12-07 (owner decision: the view and admin sets as they ship).
assert($lock->pairId() === 'ui-788a14cf6965-chart-105ea59b8819-admin-5e9efe2d552a-editor-c22195d890fb-view-24e6695ce876');
assert($lock->frameworkId() === 'ui-788a14cf6965');
assert($lock->packageIds() === ['chart' => 'chart-105ea59b8819', 'admin' => 'admin-5e9efe2d552a', 'editor' => 'editor-c22195d890fb', 'view' => 'view-24e6695ce876']);
// Chart is built over ui-078a4b4c6f6e; it carries a pair range checked over the pinned pair (SIMAI Framework decision 2026-11-09).
assert($lock->package('chart')['requires_framework'] === 'ui-078a4b4c6f6e');
assert($lock->package('chart')['pair_range']['checked_over'] === $lock->frameworkId() && $lock->package('chart')['pair_range']['asset'] === 'pair-range.json');
// The View set is built from package/ of simai/ui-view over the pinned pair itself and released there.
assert($lock->package('view')['requires_framework'] === 'ui-1528362d8563');
assert($lock->package('view')['repository'] === 'simai/ui-view' && $lock->package('view')['package_path'] === 'package');
assert($lock->packageReleaseRepository('view') === 'simai/ui-view');
foreach (['sf-view', 'sf-view-table', 'sf-view-properties'] as $viewTag) {
    assert($lock->component($viewTag)['package'] === 'view' && str_starts_with($lock->component($viewTag)['source'], 'view/smart/'));
}
// sf-view uses sf-view-table of its own set: the lock names it as the set ships it.
assert(in_array('sf-view-table', $lock->component('sf-view')['requires'], true));
// The Admin set (sf-admin-menu left Pro with pro-53cd26ab57cd) is built from package/ of simai/ui-admin and released
// there; admin 1.3.0 is built over ui-23a7f858ed53 and carries a pair range checked over the pinned pair.
assert($lock->package('admin')['requires_framework'] === 'ui-23a7f858ed53');
assert($lock->package('admin')['pair_range']['checked_over'] === $lock->frameworkId() && $lock->package('admin')['pair_range']['asset'] === 'pair-range.json');
assert($lock->package('admin')['repository'] === 'simai/ui-admin' && $lock->package('admin')['package_path'] === 'package');
assert($lock->packageReleaseRepository('admin') === 'simai/ui-admin');
assert($lock->component('sf-admin-menu')['package'] === 'admin' && $lock->component('sf-admin-menu')['source'] === 'admin/smart/admin-menu');
// The Editor set (sf-editor left Pro with pro-cfaab360bb39) is built from package/ of simai/ui-editor and released
// there; the Editor set 1.17.1 is built over ui-ed1ebcc48f9f (GB35) and carries its pair range checked over the pinned pair
// (ui-788a14cf6965). The storage page editor hosts sf-editor from it.
assert($lock->package('editor')['requires_framework'] === 'ui-ed1ebcc48f9f');
assert($lock->package('editor')['pair_range']['checked_over'] === $lock->frameworkId() && $lock->package('editor')['pair_range']['asset'] === 'pair-range.json');
assert($lock->package('editor')['repository'] === 'simai/ui-editor' && $lock->package('editor')['package_path'] === 'package');
assert($lock->packageReleaseRepository('editor') === 'simai/ui-editor');
assert($lock->component('sf-editor')['package'] === 'editor' && $lock->component('sf-editor')['source'] === 'editor/smart/editor'
    && $lock->component('sf-editor')['javascript'] === 'editor/smart/editor/js/editor.min.js'
    && $lock->component('sf-editor')['css'] === 'editor/smart/editor/css/editor.min.css');
assert($lock->packageLicence('editor') === ['ref' => 'PolyForm-Small-Business-1.0.0 OR PolyForm-Noncommercial-1.0.0 OR LicenseRef-SIMAI-Commercial', 'tier' => 'bundled-larena']);
assert($lock->packageLicence('view') === ['ref' => 'PolyForm-Small-Business-1.0.0 OR PolyForm-Noncommercial-1.0.0 OR LicenseRef-SIMAI-Commercial', 'tier' => 'bundled-larena']);
assert($lock->bundleId() === 'ui-788a14cf6965-chart-105ea59b8819-admin-5e9efe2d552a-editor-c22195d890fb-view-24e6695ce876-registry-dec9805b-exact-git-tree-v2');
assert($lock->uiBase() === 'ui/distr/' && $lock->smartBase() === 'ui/distr/smart/');
assert($lock->packageBases() === ['chart' => 'chart/smart/', 'admin' => 'admin/smart/', 'editor' => 'editor/smart/', 'view' => 'view/smart/']);
assert($lock->bootPackagesScript('/b/') === '{chart:{base:"\/b\/chart\/smart\/"},admin:{base:"\/b\/admin\/smart\/"},editor:{base:"\/b\/editor\/smart\/"},view:{base:"\/b\/view\/smart\/"}}');
// An admin page names the Admin and View sets on the core script (data-sf-sets); the loader takes smart-base.min.js.
assert($lock->pageSets() === 'admin view');
assert($lock->toArray()['boot']['smart_base'] === 'ui/distr/core/js/smart-base.min.js');
assert($lock->publicationProfile() === 'exact-git-tree-v2');
$registry = $lock->frameworkRegistry();
assert(($registry['schema_id'] ?? null) === 'simai.framework.contract-registry');
assert(($registry['compatibility_id'] ?? null) === $lock->frameworkId());
assert(($registry['file_sha256'] ?? null) === 'dec9805ba0ec883f850728b837ee9de95bcb7a7512c98e1360a4a81d845fd885');

// The lock file is written in the current shape: packages, no top-level larena slot, no boot.larena_base.
$file = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/resources/sf/runtime-lock.json'), true, 512, JSON_THROW_ON_ERROR);
assert($file['schema'] === 'larena.ui.frontend_runtime_lock' && $file['schema_version'] === FrontendRuntimeLock::SCHEMA_VERSION);
assert(array_keys($file['packages']) === ['chart', 'admin', 'editor', 'view'] && !array_key_exists('larena', $file) && !array_key_exists('larena_base', $file['boot']));
assert($file === $lock->toArray());

// The single-package bundle id is byte-identical to the one every bundle had before packages were a list.
assert(FrontendRuntimeLock::composeBundleId(
    FrontendRuntimeLock::composePairId('23a7f858ed53bfdbf42a7a187dc97ccd15d61de0', ['pro' => 'cfaab360bb397013e3eadec139b60b9d9b9f14e4']),
    '389757e7732d3aa1f13b3552489172080f6021642ab075dff34daa925bbec14a',
    'exact-git-tree-v2',
) === 'ui-23a7f858ed53-pro-cfaab360bb39-registry-389757e7-exact-git-tree-v2');

$expectation = $lock->publicationExpectation();
assert($expectation['schema'] === 'larena.ui.frontend_runtime_artifact');
assert($expectation['runtime'] === 'simai-framework');
assert($expectation['bundle_id'] === $lock->bundleId());
assert($expectation['publication_profile'] === $lock->publicationProfile());
assert($expectation['sources'] === [
    [
        'commit' => '788a14cf6965010225696c1672be695d0e3db13f',
        'tree' => 'distr',
        'mount' => 'ui',
        'archive_sha256' => 'c73071f093f87f14c621ed99a187569367954150b5bfd594134ee3b9d7f0fe0e',
        'files' => 19695,
    ],
    [
        'commit' => '105ea59b88198faef2054c3f6e0a07b71458877a',
        'tree' => 'smart',
        'mount' => 'chart',
        'archive_sha256' => '1b9f1c00c4546b116ebc83f9a3536f24c1db92cb37129f70325d592a62033df9',
        'files' => 1087,
    ],
    [
        'commit' => '5e9efe2d552a3e0ffd692814881143fc8066a95b',
        'tree' => 'smart',
        'mount' => 'admin',
        'archive_sha256' => 'd760ca87447cbf76e4ca509dada456dad54029ea3477bdb5fb72c4415f4bd05b',
        'files' => 161,
    ],
    [
        'commit' => 'c22195d890fb55b0f615f7a5688051ae7d26d514',
        'tree' => 'smart',
        'mount' => 'editor',
        'archive_sha256' => 'f9c0bd98285265328f07a4d82264582b684305812bbe4ee88692d3663598cfea',
        'files' => 37,
    ],
    [
        'commit' => '24e6695ce876ef0688becccfdc7ab126db7e9a13',
        'tree' => 'smart',
        'mount' => 'view',
        'archive_sha256' => '13dbf75c1505f40d5baa4be817f9c6a7a8e42b82634ce043912c2e0a019d00a3',
        'files' => 262,
    ],
    [
        'commit' => '89ec75cd8cf801d38d6ad6deccb4990eab332a22',
        'tree' => 'contracts/generated',
        'mount' => 'contract',
        'archive_sha256' => '76726dd1562e77d318d9fcfd5af394763fa04228b505e36239bfbf60d2ed104a',
        'files' => 2,
    ],
]);
assert(count(array_unique(array_column($expectation['sources'], 'mount'))) === 6);

$requiredRuntimeFiles = $lock->requiredRuntimeFiles();
assert(count($requiredRuntimeFiles) === count(array_unique($requiredRuntimeFiles)));
foreach ([
    'ui/distr/core/css/core.min.css',
    'ui/distr/core/js/core.min.js',
    'ui/distr/core/js/smart-base.min.js',
    'ui/distr/utility/table-layout/default/css/default.min.css',
    'contract/contracts/generated/framework-contract-registry.json',
    'ui/distr/smart/button/js/button.min.js',
    'ui/distr/smart/input/js/input.min.js',
    'ui/distr/smart/input/css/input.min.css',
    'view/smart/view-table/js/view-table.min.js',
    'view/smart/view-table/css/view-table.min.css',
    'view/smart/view/js/view.min.js',
    'admin/smart/admin-menu/js/admin-menu.min.js',
    'admin/smart/admin-menu/css/admin-menu.min.css',
    'editor/smart/editor/js/editor.min.js',
    'editor/smart/editor/css/editor.min.css',
] as $requiredRuntimeFile) {
    assert(in_array($requiredRuntimeFile, $requiredRuntimeFiles, true));
}
foreach ($lock->toArray()['components'] as $component) {
    assert(in_array($component['javascript'], $requiredRuntimeFiles, true));
    if ($component['css'] !== null) {
        assert(in_array($component['css'], $requiredRuntimeFiles, true));
    }
}
assert(!in_array('ui/distr/', $requiredRuntimeFiles, true));
assert(!in_array('view/smart/', $requiredRuntimeFiles, true));
// The View set's tags (sf-view*) resolve inside view's tree, the SIMAI Chart tags (sf-chart-*) inside chart's, the Admin set's
// (sf-admin-*) inside admin's, the Editor set's sf-editor inside editor's, every other one inside the free Smart tree.
foreach ($lock->toArray()['components'] as $tag => $component) {
    $package = str_starts_with($tag, 'sf-view') ? 'view'
        : (str_starts_with($tag, 'sf-chart-') ? 'chart' : (str_starts_with($tag, 'sf-admin-') ? 'admin' : ($tag === 'sf-editor' ? 'editor' : 'framework')));
    assert($component['package'] === $package, $tag);
    assert(str_starts_with($component['javascript'], $package === 'framework' ? 'ui/distr/smart/' : $package . '/smart/'), $tag);
}

$sources = $lock->publicationSources('/tmp/ui', ['view' => '/tmp/package-view.tar', 'chart' => '/tmp/package-chart.tar', 'admin' => '/tmp/package-admin.tar', 'editor' => '/tmp/package-editor.tar']);
assert(count($sources) === 6);
assert($sources[0]['repository'] === '/tmp/ui');
assert($sources[1]['repository'] === '/tmp/package-chart.tar' && $sources[1]['mount'] === 'chart');
assert($sources[2]['repository'] === '/tmp/package-admin.tar' && $sources[2]['mount'] === 'admin');
assert($sources[3]['repository'] === '/tmp/package-editor.tar' && $sources[3]['mount'] === 'editor');
assert($sources[4]['repository'] === '/tmp/package-view.tar' && $sources[4]['mount'] === 'view');
assert($sources[5] === [
    'repository' => '/tmp/ui',
    'commit' => '89ec75cd8cf801d38d6ad6deccb4990eab332a22',
    'tree' => 'contracts/generated',
    'mount' => 'contract',
    'sha256' => '76726dd1562e77d318d9fcfd5af394763fa04228b505e36239bfbf60d2ed104a',
]);

$rejected = static function (array $data): bool {
    try {
        FrontendRuntimeLock::fromArray($data);
    } catch (RuntimeException) {
        return true;
    }

    return false;
};

foreach ([
    static function (array &$data): void { $data['runtime'] = 'other-framework'; },
    static function (array &$data): void { $data['bundle_id'] = $data['pair_id']; },
    static function (array &$data): void { $data['publication_profile'] = 'unverified-copy'; },
    static function (array &$data): void { $data['schema'] = 'larena.ui.frontend_runtime_lock.v4'; unset($data['schema_version']); },
    static function (array &$data): void { $data['schema_version'] = 4; },
    // A lock in the current shape that declares the legacy version is refused (it is no legacy lock).
    static function (array &$data): void { $data['schema_version'] = 5; },
    static function (array &$data): void { unset($data['schema_version']); },
    static function (array &$data): void { $data['framework_registry']['compatibility_id'] = 'sf-v5.4.0-local.2-wrong-wrong'; },
    static function (array &$data): void { $data['framework_registry']['relative_path'] = '../registry.json'; },
    static function (array &$data): void { $data['framework_registry']['source']['commit'] = str_repeat('0', 39); },
    static function (array &$data): void { $data['ui']['tree'] = 'smart'; },
    static function (array &$data): void { $data['ui']['tree'] = '../distr'; },
    static function (array &$data): void { $data['ui']['mount'] = 'runtime'; },
    static function (array &$data): void { $data['ui']['mount'] = '../ui'; },
    static function (array &$data): void { $data['ui']['files'] = 0; },
    static function (array &$data): void { $data['ui']['files'] = '2671'; },
    static function (array &$data): void { $data['packages']['view']['tree'] = 'distr'; },
    static function (array &$data): void { $data['packages']['view']['mount'] = 'ui'; },
    static function (array &$data): void { $data['packages']['view']['mount'] = 'admin'; },
    static function (array &$data): void { unset($data['packages']['view']); },
    static function (array &$data): void { unset($data['packages']); },
    static function (array &$data): void { $data['packages'] = [$data['packages']['view']]; },
    // The former top-level larena slot next to packages is refused: a lock names its packages once.
    static function (array &$data): void { $data['larena'] = $data['packages']['view']; },
    static function (array &$data): void { $data['boot']['larena_base'] = 'larena/smart/'; },
    // The page sets are pinned packages, each named once.
    static function (array &$data): void { $data['boot']['sets'] = ['admin', 'pro']; },
    static function (array &$data): void { $data['boot']['sets'] = ['view', 'view']; },
    static function (array &$data): void { $data['boot']['sets'] = []; },
    static function (array &$data): void { $data['boot']['sets'] = 'admin view'; },
    // A package built over another free release is refused: the two are always pinned together.
    // Built over another pair with neither a pair receipt nor a pair range.
    static function (array &$data): void { $data['packages']['view']['requires_framework'] = 'ui-000000000000'; unset($data['packages']['view']['pair_range']); },
    static function (array &$data): void { $data['packages']['view']['release'] = 'larena-000000000000'; },
    static function (array &$data): void { $data['packages']['view']['repository'] = 'simai/ui-chat'; },
    static function (array &$data): void { $data['packages']['view']['package_path'] = 'src'; },
    static function (array &$data): void { $data['packages']['view']['builder']['revision'] = 'main'; },
    static function (array &$data): void { $data['packages']['view']['framework_source']['repository'] = 'simai/ui'; },
    static function (array &$data): void { unset($data['packages']['view']['receipt_sha256']); },
    static function (array &$data): void { unset($data['packages']['view']['manifest_sha256']); },
    static function (array &$data): void { unset($data['packages']['view']['licence']); },
    static function (array &$data): void { $data['packages']['view']['licence'] = ['ref' => 'Apache-2.0']; },
    static function (array &$data): void { $data['packages']['view']['licence']['tier'] = 'Bundled Larena'; },
    static function (array &$data): void { $data['packages']['view']['licence']['ref'] = ''; },
    static function (array &$data): void { $data['components']['sf-view-table']['package'] = 'framework'; },
    static function (array &$data): void { $data['components']['sf-button']['package'] = 'larena'; },
    static function (array &$data): void { $data['components']['sf-button']['package'] = 'view'; },
    static function (array &$data): void { $data['framework_registry']['source']['files'] = 0; },
    static function (array &$data): void { $data['framework_registry']['source']['mount'] = 'smart'; },
    static function (array &$data): void { unset($data['framework_registry']['source']); },
    static function (array &$data): void { $data['framework_registry']['relative_path'] = '/contract/registry.json'; },
    static function (array &$data): void { $data['framework_registry']['relative_path'] = 'ui/registry.json'; },
    static function (array &$data): void { unset($data['boot']['css']); },
    static function (array &$data): void { $data['boot']['css'] = 'ui/../core.css'; },
    static function (array &$data): void { $data['boot']['javascript'] = 'smart/core.js'; },
    static function (array &$data): void { $data['boot']['ui_base'] = 'outside/'; },
    static function (array &$data): void { $data['boot']['smart_base_path'] = '../smart/'; },
    static function (array &$data): void { $data['boot']['smart_base_path'] = 'larena/smart/'; },
    static function (array &$data): void { $data['components'] = []; },
    static function (array &$data): void { unset($data['components']['sf-button']['javascript']); },
    static function (array &$data): void { $data['components']['sf-button']['javascript'] = 'smart/../button.js'; },
    static function (array &$data): void { $data['components']['sf-button']['javascript'] = 'ui/distr/button.js'; },
    static function (array &$data): void { unset($data['components']['sf-button']['css']); },
    static function (array &$data): void { $data['components']['sf-button']['css'] = ''; },
    static function (array &$data): void { $data['components']['sf-button']['css'] = 'contract/button.css'; },
] as $mutate) {
    $data = $lock->toArray();
    $mutate($data);
    assert($rejected($data));
}

// A set built over another pair is pinned with a pair receipt of the same release for the pinned one (Framework
// decision 2026-11-07); a receipt for a third pair, or for the pair it was built over, is refused.
$receipted = $lock->toArray();
unset($receipted['packages']['view']['pair_range']);
$receipted['packages']['view']['requires_framework'] = 'ui-000000000000';
$receipted['packages']['view']['pair_receipt'] = ['pair' => $lock->frameworkId(), 'sha256' => str_repeat('b', 64), 'asset' => 'pair-receipt-' . $lock->frameworkId() . '.json'];
assert(!$rejected($receipted));
$third = $receipted;
$third['packages']['view']['pair_receipt'] = ['pair' => 'ui-111111111111', 'sha256' => str_repeat('b', 64), 'asset' => 'pair-receipt-ui-111111111111.json'];
assert($rejected($third));
$own = $receipted;
$own['packages']['view']['pair_receipt'] = ['pair' => 'ui-000000000000', 'sha256' => str_repeat('b', 64), 'asset' => 'pair-receipt-ui-000000000000.json'];
assert($rejected($own));
// The free pair may pin its own ui-source, which a pair receipt over it must name; it is a full revision.
$withSource = $receipted;
$withSource['ui']['source_revision'] = str_repeat('e', 40);
assert(!$rejected($withSource));
$withSource['ui']['source_revision'] = 'e1';
assert($rejected($withSource));

// Sources and releases are separate. A package is built from an allowed source (ComponentPackageRequirements::
// SOURCE_REPOSITORIES: simai/ui-admin, simai/ui-pro from components/, simai/ui-chart, simai/ui-editor and
// simai/ui-view from package/) and released from an allowed release repository (simai/ui-pro). A lock without release_repository is
// released from its repository, as before the split. simai/larena-ui, the home of the former name larena, is neither.
$pinned = $lock->toArray();
$pinnedName = array_key_first($pinned['packages']);
assert(is_string($pinnedName));
$legacy = $pinned;
unset($legacy['packages'][$pinnedName]['release_repository']);
$legacy['packages'][$pinnedName]['repository'] = 'simai/ui-editor';
assert(FrontendRuntimeLock::fromArray($legacy)->packageReleaseRepository($pinnedName) === 'simai/ui-editor');
$formerSource = $legacy;
$formerSource['packages'][$pinnedName]['repository'] = 'simai/larena-ui';
assert($rejected($formerSource));
$formerRelease = $pinned;
$formerRelease['packages'][$pinnedName]['release_repository'] = 'simai/larena-ui';
assert($rejected($formerRelease));
foreach (\Larena\Ui\Frontend\ComponentPackageRequirements::SOURCE_REPOSITORIES as $sourceRepository) {
    $sourced = $pinned;
    $sourced['packages'][$pinnedName]['repository'] = $sourceRepository;
    $sourced['packages'][$pinnedName]['release_repository'] = 'simai/ui-pro';
    $sourced['packages'][$pinnedName]['package_path'] = in_array($sourceRepository, ['simai/ui-chart', 'simai/ui-editor', 'simai/ui-view'], true) ? 'package' : 'components';
    $sourcedLock = FrontendRuntimeLock::fromArray($sourced);
    assert($sourcedLock->package($pinnedName)['repository'] === $sourceRepository);
    assert($sourcedLock->packageReleaseRepository($pinnedName) === 'simai/ui-pro');
}
$refusal = static function (array $data): ?string {
    try {
        FrontendRuntimeLock::fromArray($data);
    } catch (RuntimeException $exception) {
        return $exception->getMessage();
    }

    return null;
};
$adminSourced = $pinned;
$adminSourced['packages'][$pinnedName]['repository'] = 'simai/ui-admin';
foreach ([
    // An unknown source is refused.
    ['repository', 'simai/elsewhere', 'ui_frontend_runtime_source_invalid:' . $pinnedName],
    ['repository', 'simai/ui-chat', 'ui_frontend_runtime_source_invalid:' . $pinnedName],
    // A release repository outside RELEASE_REPOSITORIES is refused.
    ['release_repository', 'simai/ui-chat', 'ui_frontend_runtime_package_release_repository_invalid:' . $pinnedName],
    ['release_repository', '', 'ui_frontend_runtime_package_release_repository_invalid:' . $pinnedName],
] as [$field, $value, $error]) {
    $data = $adminSourced;
    $data['packages'][$pinnedName][$field] = $value;
    assert($refusal($data) === $error, $field . '=' . var_export($value, true));
}
// simai/ui-admin releases the Admin set (admin-<12>, since admin 1.0.0 on 2026-11-22): a ui-admin source with no
// release repository is released there, as one that names it.
foreach ([null, 'simai/ui-admin'] as $value) {
    $data = $adminSourced;
    if ($value === null) {
        unset($data['packages'][$pinnedName]['release_repository']);
    } else {
        $data['packages'][$pinnedName]['release_repository'] = $value;
    }
    assert($refusal($data) === null && FrontendRuntimeLock::fromArray($data)->packageReleaseRepository($pinnedName) === 'simai/ui-admin');
}

// licence.ref is an SPDX licence expression: ids, LicenseRef-…, AND/OR/WITH and parentheses; nothing else.
foreach ([
    'Apache-2.0',
    'LicenseRef-SIMAI-Commercial',
    'PolyForm-Small-Business-1.0.0 OR PolyForm-Noncommercial-1.0.0 OR LicenseRef-SIMAI-Commercial',
    'MIT AND (Apache-2.0 OR LicenseRef-SIMAI-Commercial)',
    '(MIT OR Apache-2.0) AND BSD-3-Clause',
    'GPL-2.0-or-later WITH Classpath-exception-2.0',
    'GPL-2.0+ WITH AdditionRef-SIMAI-exception',
    '( MIT OR Apache-2.0 )',
] as $expression) {
    $licensed = $pinned;
    $licensed['packages'][$pinnedName]['licence']['ref'] = $expression;
    assert(FrontendRuntimeLock::fromArray($licensed)->packageLicence($pinnedName)['ref'] === $expression, $expression);
}
foreach ([
    '',
    ' MIT',
    'MIT ',
    'MIT  OR Apache-2.0',
    'MIT or Apache-2.0',
    'MIT OR',
    'OR MIT',
    'MIT Apache-2.0',
    'MIT AND AND Apache-2.0',
    '(MIT OR Apache-2.0',
    'MIT OR Apache-2.0)',
    '()',
    '(MIT) WITH Classpath-exception-2.0',
    'MIT WITH',
    'MIT WITH OR',
    'Licensed to SIMAI customers only',
    'Proprietary; see LICENSE.md',
    "MIT\nOR Apache-2.0",
    'MIT/Apache-2.0',
    '-MIT',
    'LicenseRef-',
    str_repeat('(', 9) . 'MIT' . str_repeat(')', 9),
    implode(' OR ', array_fill(0, 40, 'Apache-2.0')),
] as $expression) {
    $licensed = $pinned;
    $licensed['packages'][$pinnedName]['licence']['ref'] = $expression;
    assert($refusal($licensed) === 'ui_frontend_runtime_package_licence_invalid:' . $pinnedName, $expression);
}
$licensed = $pinned;
$licensed['packages'][$pinnedName]['licence']['ref'] = ['MIT'];
assert($rejected($licensed));

// The lock is named without a version; a lock written before the move (`….v6`, no schema_version) is still read.
$labelled = $lock->toArray();
$labelled['schema'] = 'larena.ui.frontend_runtime_lock.v6';
unset($labelled['schema_version']);
assert(FrontendRuntimeLock::fromArray($labelled)->pairId() === $lock->pairId());

// A lock in the former shape (schema_version 5: one package in a top-level larena slot, its base in
// boot.larena_base) is no longer read: the package is pinned as pro, and such a lock is refused.
$legacyFrom = static function (array $current): array {
    $legacy = [];
    foreach ($current as $key => $value) {
        if ($key === 'schema_version') {
            $legacy[$key] = 5;
        } elseif ($key === 'packages') {
            $package = $value['larena'];
            unset($package['licence']);
            $legacy['larena'] = $package;
        } elseif ($key === 'boot') {
            $legacy['boot'] = [...$value, 'larena_base' => 'larena/smart/'];
        } else {
            $legacy[$key] = $value;
        }
    }

    return $legacy;
};
// A legacy lock had one package and it was named larena: the pinned package under that name (the pro package was
// larena until Framework renamed it, owner decision q-4ac7d07595; today the View set stands in for it).
$asLarena = static function (array $current): array {
    $package = [...$current['packages']['view'], 'release' => 'larena-' . substr($current['packages']['view']['commit'], 0, 12), 'mount' => 'larena'];
    // A legacy lock knew no pair range: its one package was built over the pinned pair.
    unset($package['pair_range']);
    $package['requires_framework'] = $current['ui']['release'];
    $current['packages'] = ['larena' => $package];
    foreach ($current['components'] as $tag => $component) {
        // Only the one package: another set's tags (SIMAI Chart) have no package to sit in.
        if (!in_array($component['package'], ['view', 'framework'], true)) {
            unset($current['components'][$tag]);
        }
        if ($component['package'] === 'view') {
            $current['components'][$tag] = [...$component, 'package' => 'larena',
                'source' => 'larena/' . substr($component['source'], 5), 'javascript' => 'larena/' . substr($component['javascript'], 5),
                'css' => $component['css'] === null ? null : 'larena/' . substr($component['css'], 5)];
        }
    }
    unset($current['boot']['sets']);
    $current['pair_id'] = FrontendRuntimeLock::composePairId($current['ui']['commit'], ['larena' => $package['commit']]);
    $current['bundle_id'] = FrontendRuntimeLock::composeBundleId($current['pair_id'], $current['framework_registry']['file_sha256'], $current['publication_profile']);

    return $current;
};
$larenaLock = FrontendRuntimeLock::fromArray($asLarena($lock->toArray()));
$legacy = $legacyFrom($larenaLock->toArray());
assert($rejected($legacy));
$legacyLabelled = $legacy;
$legacyLabelled['schema'] = 'larena.ui.frontend_runtime_lock.v5';
unset($legacyLabelled['schema_version']);
assert($rejected($legacyLabelled));
// Under the current version the former slot is refused too, alone or beside packages.
$legacyCurrent = $legacy;
$legacyCurrent['schema_version'] = FrontendRuntimeLock::SCHEMA_VERSION;
assert($rejected($legacyCurrent));
$legacyCurrent['packages'] = ['larena' => $legacyCurrent['larena']];
assert($rejected($legacyCurrent));

// Two packages: each pinned over the same free release, mounted under its own name, composed in lock order.
$second = '0123456789abcdef0123456789abcdef01234567';
$twoPackages = static function (array $current, string $commit): array {
    $data = $current;
    $data['packages']['admin'] = [
        ...$data['packages']['view'],
        'release' => 'admin-' . substr($commit, 0, 12),
        'commit' => $commit,
        'mount' => 'admin',
        'sha256' => str_repeat('a', 64),
        'files' => 3,
        'licence' => ['ref' => 'LicenseRef-SIMAI-Pro', 'tier' => 'bundled-larena'],
    ];
    // The second package is built over the pinned pair: no pair range of its own.
    unset($data['packages']['admin']['pair_range']);
    $data['packages']['admin']['requires_framework'] = $data['ui']['release'];
    $data['components']['sf-admin-menu'] = [
        ...$data['components']['sf-admin-menu'],
        'source' => 'admin/smart/admin-menu',
        'javascript' => 'admin/smart/admin-menu/js/admin-menu.js',
        'css' => 'admin/smart/admin-menu/css/admin-menu.css',
        'package' => 'admin',
    ];
    $data['pair_id'] = FrontendRuntimeLock::composePairId($data['ui']['commit'], array_map(
        static fn (array $package): string => $package['commit'],
        $data['packages'],
    ));
    $data['bundle_id'] = FrontendRuntimeLock::composeBundleId($data['pair_id'], $data['framework_registry']['file_sha256'], $data['publication_profile']);

    return $data;
};
// Built on the lock's view and admin (chart and the Editor set left out), so the case keeps naming exactly two packages;
// the fixture's admin takes the place of the pinned Admin set.
$proOnly = $lock->toArray();
unset($proOnly['packages']['chart'], $proOnly['packages']['editor']);
$proOnly['components'] = array_filter($proOnly['components'], static fn (array $component): bool => !in_array($component['package'], ['chart', 'editor'], true));
$two = FrontendRuntimeLock::fromArray($twoPackages($proOnly, $second));
// The lock's view alone: neither chart nor the Admin set, nor their tags.
$proAlone = $proOnly;
unset($proAlone['packages']['admin']);
$proAlone['boot']['sets'] = ['view'];
$proAlone['components'] = array_filter($proAlone['components'], static fn (array $component): bool => $component['package'] !== 'admin');
assert($two->pairId() === 'ui-788a14cf6965-admin-0123456789ab-view-24e6695ce876');
assert($two->bundleId() === 'ui-788a14cf6965-admin-0123456789ab-view-24e6695ce876-registry-dec9805b-exact-git-tree-v2');
assert($two->packageIds() === ['admin' => 'admin-0123456789ab', 'view' => 'view-24e6695ce876']);
assert($two->packageBases() === ['admin' => 'admin/smart/', 'view' => 'view/smart/']);
assert($two->packageLicence('admin') === ['ref' => 'LicenseRef-SIMAI-Pro', 'tier' => 'bundled-larena']);
// The boot config declares every pinned package, in lock order.
assert($two->bootPackagesScript('/b/') === '{admin:{base:"\/b\/admin\/smart\/"},view:{base:"\/b\/view\/smart\/"}}');
assert(array_column($two->publicationExpectation()['sources'], 'mount') === ['ui', 'admin', 'view', 'contract']);
assert(in_array('admin/smart/admin-menu/js/admin-menu.js', $two->requiredRuntimeFiles(), true));
$twoSources = $two->publicationSources('/tmp/ui', ['admin' => '/tmp/package-admin.tar', 'view' => '/tmp/package-view.tar']);
assert(array_column($twoSources, 'repository') === ['/tmp/ui', '/tmp/package-admin.tar', '/tmp/package-view.tar', '/tmp/ui']);
foreach ([
    static fn () => $two->publicationSources('/tmp/ui', '/tmp/package-larena.tar'),
    static fn () => $two->publicationSources('/tmp/ui', ['chat' => '/tmp/package-larena.tar']),
] as $call) {
    $failed = false;
    try {
        $call();
    } catch (RuntimeException) {
        $failed = true;
    }
    assert($failed);
}
foreach ([
    // The order is part of the identity: the packages listed the other way round give another pair id.
    static function (array &$data): void { $data['packages'] = array_reverse($data['packages'], true); },
    static function (array &$data): void { $data['packages']['admin']['requires_framework'] = 'ui-000000000000'; },
    static function (array &$data): void { $data['packages']['admin']['release'] = 'larena-0123456789ab'; },
    static function (array &$data): void { $data['packages']['admin']['mount'] = 'pro'; },
    static function (array &$data): void { $data['components']['sf-admin-menu']['javascript'] = 'larena/smart/admin-menu/js/admin-menu.js'; },
    static function (array &$data): void { $data['packages']['contract'] = $data['packages']['admin']; },
] as $mutate) {
    $data = $two->toArray();
    $mutate($data);
    assert($rejected($data));
}

// A component set next to view: SIMAI Chart, built from package/ of simai/ui-chart and released there (no
// release_repository), mounted under chart.
$withChart = static function (array $current): array {
    $current['packages']['chart'] = [
        ...$current['packages']['view'],
        'release' => 'chart-105ea59b8819',
        'repository' => 'simai/ui-chart',
        'commit' => '105ea59b88198faef2054c3f6e0a07b71458877a',
        'mount' => 'chart',
        'sha256' => '1b9f1c00c4546b116ebc83f9a3536f24c1db92cb37129f70325d592a62033df9',
        'files' => 1087,
        'package_path' => 'package',
        'package_tree' => 'b1dff31dcb58d3799f2e30cb394a71de6d89a031',
    ];
    unset($current['packages']['chart']['release_repository']);
    $current['pair_id'] = FrontendRuntimeLock::composePairId($current['ui']['commit'], array_map(
        static fn (array $package): string => $package['commit'],
        $current['packages'],
    ));
    $current['bundle_id'] = FrontendRuntimeLock::composeBundleId($current['pair_id'], $current['framework_registry']['file_sha256'], $current['publication_profile']);

    return $current;
};
// Adding the set to the lock's view alone gives view and chart; in the pinned order (Chart, the Admin set, the
// Editor set, then the View set) with the pinned Admin and Editor sets they give the pinned pair.
$chartLock = FrontendRuntimeLock::fromArray($withChart($proAlone));
assert($chartLock->pairId() === 'ui-788a14cf6965-view-24e6695ce876-chart-105ea59b8819');
assert($chartLock->packageIds() === ['view' => 'view-24e6695ce876', 'chart' => 'chart-105ea59b8819']);
assert($chartLock->packageReleaseRepository('chart') === 'simai/ui-chart');
assert($chartLock->packageBases() === ['view' => 'view/smart/', 'chart' => 'chart/smart/']);
assert(array_column($chartLock->publicationExpectation()['sources'], 'mount') === ['ui', 'view', 'chart', 'contract']);
$withLockAdmin = $chartLock->toArray();
$withLockAdmin['packages'] = ['chart' => $lock->package('chart'), 'admin' => $lock->package('admin'),
    'editor' => $lock->package('editor'), 'view' => $withLockAdmin['packages']['view']];
$withLockAdmin['boot'] = $lock->toArray()['boot'];
$withLockAdmin['components'] = $lock->toArray()['components'];
$withLockAdmin['pair_id'] = FrontendRuntimeLock::composePairId($withLockAdmin['ui']['commit'], array_map(
    static fn (array $package): string => $package['commit'],
    $withLockAdmin['packages'],
));
$withLockAdmin['bundle_id'] = FrontendRuntimeLock::composeBundleId($withLockAdmin['pair_id'], $withLockAdmin['framework_registry']['file_sha256'], $withLockAdmin['publication_profile']);
assert(FrontendRuntimeLock::fromArray($withLockAdmin)->bundleId() === $lock->bundleId());
foreach ([
    // Another source or release repository than the set's own is refused; so is a source path of neither kind.
    ['repository', 'simai/ui-chat', 'ui_frontend_runtime_source_invalid:chart'],
    ['repository', 'simai/ui-charts', 'ui_frontend_runtime_source_invalid:chart'],
    ['release_repository', 'simai/ui-charts', 'ui_frontend_runtime_package_release_repository_invalid:chart'],
    ['release_repository', 'simai/ui-chat', 'ui_frontend_runtime_package_release_repository_invalid:chart'],
    ['package_path', 'src', 'ui_frontend_runtime_source_layout_invalid'],
    ['package_path', 'package/', 'ui_frontend_runtime_source_layout_invalid'],
    ['tree', 'package', 'ui_frontend_runtime_source_layout_invalid'],
] as [$field, $value, $error]) {
    $data = $chartLock->toArray();
    $data['packages']['chart'][$field] = $value;
    assert($refusal($data) === $error, $field . '=' . $value);
}
// Each set keeps its rules: simai/ui-view gives no components/ path, and simai/ui-chart gives none either.
$proAsSet = $chartLock->toArray();
$proAsSet['packages']['view']['package_path'] = 'components';
assert($refusal($proAsSet) === 'ui_frontend_runtime_source_layout_invalid');
$chartAsPro = $chartLock->toArray();
$chartAsPro['packages']['chart']['package_path'] = 'components';
assert($refusal($chartAsPro) === 'ui_frontend_runtime_source_layout_invalid');

// Asset sync over a two-package fixture: the packager copies every package into its own mount, the publisher
// installs both, and a hash mismatch of either package fails closed.
$fixture = sys_get_temp_dir() . '/larena-ui-two-package-lock-' . bin2hex(random_bytes(6));
// A child's output goes to files, not pipes: one that fills a pipe nobody reads yet would never finish.
$run = static function (array $command, ?string $cwd = null) use ($fixture): array {
    @mkdir($fixture, 0700, true);
    $capture = $fixture . '/.run-' . bin2hex(random_bytes(4));
    $process = proc_open(
        $command,
        [0 => ['file', '/dev/null', 'r'], 1 => ['file', $capture . '.out', 'w'], 2 => ['file', $capture . '.err', 'w']],
        $pipes,
        $cwd,
    );
    assert(is_resource($process));
    $result = [proc_close($process), (string) file_get_contents($capture . '.out'), (string) file_get_contents($capture . '.err')];
    unlink($capture . '.out');
    unlink($capture . '.err');

    return $result;
};
$removeTree = static function (string $path) use (&$removeTree): void {
    if (is_link($path) || is_file($path)) {
        unlink($path);
        return;
    }
    if (!is_dir($path)) {
        return;
    }
    foreach (scandir($path) ?: [] as $entry) {
        if ($entry !== '.' && $entry !== '..') {
            $removeTree($path . '/' . $entry);
        }
    }
    rmdir($path);
};
try {
    $repository = $fixture . '/ui';
    $files = [
        'distr/core/css/core.min.css' => "body{}\n",
        'distr/core/js/core.min.js' => "window.sf=1;\n",
        'distr/core/js/smart-base.js' => "window.sfBase=1;\n",
        'distr/utility/table-layout/default/css/default.min.css' => ".table-fixed{table-layout:fixed}\n",
        'distr/smart/button/js/button.js' => "window.sfButton=1;\n",
        'contracts/generated/framework-contract-registry.json' => "{\"compatibility\":{}}\n",
        'contracts/generated/documentation-source.json' => "{}\n",
    ];
    foreach ($files as $path => $contents) {
        @mkdir(dirname($repository . '/' . $path), 0700, true);
        file_put_contents($repository . '/' . $path, $contents);
    }
    $git = static function (string ...$arguments) use ($run, $repository): string {
        [$exit, $stdout] = $run(['git', '-C', $repository, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
            '-c', 'commit.gpgsign=false', ...$arguments]);
        assert($exit === 0);

        return $stdout;
    };
    $git('init', '-q');
    $git('add', '.');
    $git('commit', '-q', '-m', 'fixture');
    $uiCommit = trim($git('rev-parse', 'HEAD'));
    $archiveSha = static fn (string $tree): string => hash('sha256', $git('archive', '--format=tar', $uiCommit, $tree));
    $packageTar = static function (string $path, array $members) use ($run): string {
        $script = 'import io,sys,tarfile,json' . "\n"
            . 'members=json.loads(sys.argv[2])' . "\n"
            . 'with tarfile.open(sys.argv[1],"w",format=tarfile.USTAR_FORMAT) as t:' . "\n"
            . ' for n,c in members.items():' . "\n"
            . '  d=c.encode();i=tarfile.TarInfo(n);i.size=len(d);i.mode=0o644;i.mtime=0;t.addfile(i,io.BytesIO(d))' . "\n";
        [$exit] = $run(['python3', '-I', '-c', $script, $path, json_encode($members, JSON_THROW_ON_ERROR)]);
        assert($exit === 0);

        return (string) hash_file('sha256', $path);
    };
    $archives = [
        'larena' => $fixture . '/package-larena.tar',
        'admin' => $fixture . '/package-admin.tar',
    ];
    $packageFiles = [
        'larena' => ['smart/table/js/table.js' => "window.sfTable=1;\n"],
        'admin' => ['smart/admin-menu/js/admin-menu.js' => "window.sfAdminMenu=1;\n", 'smart/admin-menu/css/admin-menu.css' => ".m{}\n"],
    ];
    $packageEntry = static fn (string $name, string $commit, string $sha, int $count, string $licence): array => [
        'release' => FrontendRuntimeLock::packageRelease($name, $commit),
        'repository' => 'simai/ui-pro',
        'tag' => null,
        'commit' => $commit,
        'tree' => 'smart',
        'mount' => $name,
        'sha256' => $sha,
        'files' => $count,
        'requires_framework' => 'ui-' . substr($uiCommit, 0, 12),
        'package_path' => 'components',
        'package_tree' => str_repeat('1', 40),
        'framework_source' => ['repository' => 'simai/ui-source', 'revision' => str_repeat('2', 40)],
        'builder' => ['repository' => 'simai/ui-builder', 'revision' => str_repeat('3', 40)],
        'manifest_sha256' => str_repeat('4', 64),
        'receipt_sha256' => str_repeat('5', 64),
        'licence' => ['ref' => $licence, 'tier' => 'bundled-larena'],
    ];
    $registrySha = hash('sha256', $files['contracts/generated/framework-contract-registry.json']);
    $fixtureLock = [
        'schema' => FrontendRuntimeLock::SCHEMA,
        'schema_version' => FrontendRuntimeLock::SCHEMA_VERSION,
        'runtime' => 'simai-framework',
        'pair_id' => '',
        'bundle_id' => '',
        'publication_profile' => 'exact-git-tree-v2',
        'tag' => null,
        'ui' => ['release' => 'ui-' . substr($uiCommit, 0, 12), 'repository' => 'simai/ui', 'tag' => null, 'commit' => $uiCommit,
            'tree' => 'distr', 'mount' => 'ui', 'sha256' => $archiveSha('distr'), 'files' => 5],
        'packages' => [
            'larena' => $packageEntry('larena', str_repeat('6', 40), $packageTar($archives['larena'], $packageFiles['larena']), 1, 'Apache-2.0'),
            'admin' => $packageEntry('admin', str_repeat('7', 40), $packageTar($archives['admin'], $packageFiles['admin']), 2, 'LicenseRef-SIMAI-Pro'),
        ],
        'framework_registry' => [
            'schema_id' => 'simai.framework.contract-registry',
            'compatibility_id' => 'ui-' . substr($uiCommit, 0, 12),
            'profile' => 'plain-assets-v1',
            'relative_path' => 'contract/contracts/generated/framework-contract-registry.json',
            'file_sha256' => $registrySha,
            'source' => ['tag' => null, 'commit' => $uiCommit, 'tree' => 'contracts/generated', 'mount' => 'contract',
                'sha256' => $archiveSha('contracts/generated'), 'files' => 2, 'tree_oid' => trim($git('rev-parse', $uiCommit . ':contracts/generated'))],
            'documentation_source' => ['schema' => 'docara.documentation_source.v1',
                'relative_path' => 'contract/contracts/generated/documentation-source.json', 'file_sha256' => hash('sha256', "{}\n")],
        ],
        'boot' => ['css' => 'ui/distr/core/css/core.min.css', 'javascript' => 'ui/distr/core/js/core.min.js',
            'smart_base' => 'ui/distr/core/js/smart-base.js', 'ui_base' => 'ui/distr/', 'smart_base_path' => 'ui/distr/smart/'],
        'components' => [
            'sf-button' => ['source' => 'ui/distr/smart/button', 'javascript' => 'ui/distr/smart/button/js/button.js', 'css' => null, 'attributes' => [], 'package' => 'framework'],
            'sf-view-table' => ['source' => 'larena/smart/table', 'javascript' => 'larena/smart/table/js/table.js', 'css' => null, 'attributes' => [], 'package' => 'larena'],
            'sf-admin-menu' => ['source' => 'admin/smart/admin-menu', 'javascript' => 'admin/smart/admin-menu/js/admin-menu.js',
                'css' => 'admin/smart/admin-menu/css/admin-menu.css', 'attributes' => [], 'package' => 'admin'],
        ],
    ];
    $fixtureLock['pair_id'] = FrontendRuntimeLock::composePairId($uiCommit, ['larena' => str_repeat('6', 40), 'admin' => str_repeat('7', 40)]);
    $fixtureLock['bundle_id'] = FrontendRuntimeLock::composeBundleId($fixtureLock['pair_id'], $registrySha, 'exact-git-tree-v2');
    $fixtureRuntime = FrontendRuntimeLock::fromArray($fixtureLock);
    assert($fixtureRuntime->bundleId() === 'ui-' . substr($uiCommit, 0, 12) . '-larena-666666666666-admin-777777777777-registry-'
        . substr($registrySha, 0, 8) . '-exact-git-tree-v2');

    $packager = dirname(__DIR__, 2) . '/scripts/package-frontend-runtime-artifact.py';
    $package = static function (array $lockData, string $output, array $archiveArguments) use ($fixture, $packager, $repository, $run): array {
        $lockPath = $fixture . '/lock-' . bin2hex(random_bytes(4)) . '.json';
        file_put_contents($lockPath, json_encode($lockData, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n");

        return $run(['python3', $packager, '--lock', $lockPath, '--ui-repository', $repository, ...$archiveArguments, '--output-root', $output]);
    };
    $archiveArguments = ['--package-archive', 'larena=' . $archives['larena'], '--package-archive', 'admin=' . $archives['admin']];
    [$exit, $stdout, $stderr] = $package($fixtureLock, $fixture . '/out', $archiveArguments);
    assert($exit === 0, $stderr);
    $artifact = $fixture . '/out/' . $fixtureRuntime->bundleId();
    $manifest = json_decode((string) file_get_contents($artifact . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
    assert(array_column($manifest['sources'], 'mount') === ['ui', 'larena', 'admin', 'contract']);
    assert(array_column($manifest['sources'], 'archive') === ['sources/ui.tar.gz', 'sources/larena.tar.gz', 'sources/admin.tar.gz', 'sources/contract.tar.gz']);
    assert(is_file($artifact . '/sources/larena.tar.gz') && is_file($artifact . '/sources/admin.tar.gz'));

    // Every package's archive is required; a package left out is refused.
    [$exit] = $package($fixtureLock, $fixture . '/out-missing', ['--package-archive', 'larena=' . $archives['larena']]);
    assert($exit !== 0);
    // A hash mismatch of either package fails closed and names that package.
    foreach (['larena', 'admin'] as $name) {
        $drifted = $fixtureLock;
        $drifted['packages'][$name]['sha256'] = str_repeat('0', 64);
        [$exit, , $stderr] = $package($drifted, $fixture . '/out-drift-' . $name, $archiveArguments);
        assert($exit !== 0 && str_contains($stderr, 'runtime_archive_sha256_mismatch:' . $name), $stderr);
    }

    // A set built over another pair is packaged with its pair receipt (Framework decision 2026-11-07), checked byte
    // for byte against the lock and kept in the artifact; without it, or with one of another release or other bytes,
    // the packaging fails closed.
    $admin = $fixtureLock['packages']['admin'];
    $pairDocument = [
        'schema' => 'simai.framework.set-pair-receipt', 'schema_version' => 1, 'set' => 'admin', 'release' => $admin['release'],
        'package' => ['source_revision' => $admin['commit'], 'archive_sha256' => $admin['sha256'], 'manifest_sha256' => $admin['manifest_sha256'], 'receipt_sha256' => $admin['receipt_sha256']],
        'built_over' => ['pair' => 'ui-000000000000'],
        'pair' => ['id' => $fixtureLock['ui']['release'], 'commit' => $fixtureLock['ui']['commit'], 'source_revision' => $fixtureLock['packages']['larena']['framework_source']['revision']],
        'checks' => ['equivalence' => ['status' => 'same-bytes']], 'status' => 'passed',
    ];
    $pairLock = static function (array $document) use ($fixtureLock, $fixture): array {
        $bytes = json_encode($document, JSON_THROW_ON_ERROR);
        $path = $fixture . '/pair-receipt-' . bin2hex(random_bytes(4)) . '.json';
        file_put_contents($path, $bytes);
        $lockData = $fixtureLock;
        $lockData['packages']['admin']['requires_framework'] = 'ui-000000000000';
        $lockData['packages']['admin']['pair_receipt'] = ['pair' => $fixtureLock['ui']['release'], 'sha256' => hash('sha256', $bytes), 'asset' => 'pair-receipt-' . $fixtureLock['ui']['release'] . '.json'];

        return [$lockData, $path];
    };
    [$receiptedLock, $receiptPath] = $pairLock($pairDocument);
    [$exit, , $stderr] = $package($receiptedLock, $fixture . '/out-pair', [...$archiveArguments, '--pair-receipt', 'admin=' . $receiptPath]);
    assert($exit === 0, $stderr);
    $pairManifest = json_decode((string) file_get_contents($fixture . '/out-pair/' . $fixtureRuntime->bundleId() . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
    $kept = $pairManifest['sources'][2]['pair_receipt'] ?? null;
    assert(is_array($kept) && is_file($fixture . '/out-pair/' . $fixtureRuntime->bundleId() . '/' . $kept['path'])
        && $kept['sha256'] === $receiptedLock['packages']['admin']['pair_receipt']['sha256'] && !isset($pairManifest['sources'][1]['pair_receipt']));
    [$exit, , $stderr] = $package($receiptedLock, $fixture . '/out-pair-missing', $archiveArguments);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_receipt_missing:admin'), $stderr);
    foreach (['release' => ['release' => 'admin-000000000000'], 'archive_sha256' => ['package' => ['archive_sha256' => str_repeat('d', 64)] + $pairDocument['package']]] as $field => $change) {
        [$otherLock, $otherPath] = $pairLock($change + $pairDocument);
        [$exit, , $stderr] = $package($otherLock, $fixture . '/out-pair-' . $field, [...$archiveArguments, '--pair-receipt', 'admin=' . $otherPath]);
        assert($exit !== 0 && str_contains($stderr, 'component_package_pair_receipt_mismatch:admin:' . $field), $stderr);
    }
    // The pair's ui-source must be the one the set built over that pair names.
    [$otherLock, $otherPath] = $pairLock(['pair' => ['source_revision' => str_repeat('c', 40)] + $pairDocument['pair']] + $pairDocument);
    [$exit, , $stderr] = $package($otherLock, $fixture . '/out-pair-source', [...$archiveArguments, '--pair-receipt', 'admin=' . $otherPath]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_receipt_mismatch:admin:pair_source_revision'), $stderr);
    // The free pair's own ui-source in the lock decides (Framework, msg-d4dc9d67: never accept a receipt over another
    // revision of the new pair); without it, the set built over the pair names it, and with neither the receipt is refused.
    $pinned = $receiptedLock;
    $pinned['ui']['source_revision'] = str_repeat('e', 40);
    [$exit, , $stderr] = $package($pinned, $fixture . '/out-pair-pinned', [...$archiveArguments, '--pair-receipt', 'admin=' . $receiptPath]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_receipt_mismatch:admin:pair_source_revision'), $stderr);
    [$pinnedLock, $pinnedPath] = $pairLock(['pair' => ['source_revision' => str_repeat('e', 40)] + $pairDocument['pair']] + $pairDocument);
    $pinnedLock['ui']['source_revision'] = str_repeat('e', 40);
    [$exit, , $stderr] = $package($pinnedLock, $fixture . '/out-pair-pinned-ok', [...$archiveArguments, '--pair-receipt', 'admin=' . $pinnedPath]);
    assert($exit === 0, $stderr);
    [$exit, , $stderr] = $package($receiptedLock, $fixture . '/out-pair-sha', [...$archiveArguments, '--pair-receipt', 'admin=' . $pairLock($pairDocument + ['extra' => 1])[1]]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_receipt_mismatch:admin:sha256'), $stderr);

    // A set built over another pair is packaged with its pair range (SIMAI Framework decision 2026-11-09): the file is
    // checked byte for byte and field by field against the lock, then every requirement over the pinned pair by
    // simai/ui-builder scripts/set-pair-range.py (SIMAI_UI_BUILDER_ROOT), and kept in the artifact. The pairs are new
    // commits of the fixture ui whose distr carries what the checker reads; the fixtures follow ui-builder
    // tests/reproducibility/set-pair-range.test.js.
    $uiBuilder = trim((string) getenv('SIMAI_UI_BUILDER_ROOT'));
    $rangeRuntime = ['schema' => 'simai.framework.shared-runtime', 'version' => 1, 'abi' => 1,
        'modules' => ['lit' => ['exports' => ['html', 'nothing', 'css']], 'smart-base' => ['exports' => ['default']]]];
    $rangeJsApi = ['schema' => 'simai.framework.public-js-api', 'schema_version' => 1, 'globals' => [
        ['name' => 'SF.format', 'status' => 'public', 'members' => ['number', 'date']],
        ['name' => 'SF.runtimeModule', 'status' => 'public'],
        ['name' => 'SF.RuleLoader', 'status' => 'public'],
        ['name' => 'SF.runtimeLoading', 'status' => 'internal'],
    ]];
    $rangeRules = [['name' => 'cl-button', 'type' => 'smart', 'tags' => ['sf-button']], ['name' => 'cl-empty-state', 'type' => 'smart', 'tags' => ['sf-empty-state']]];
    $rangeForwards = ['cl-former-empty' => ['to' => 'cl-empty-state', 'since' => '2026-11-01', 'remove_after' => '2999-12-31', 'journal' => 'rename-empty-state']];
    $rangePair = static function (array $change = []) use ($git, $repository, $files, $rangeRuntime, $rangeJsApi, $rangeRules, $rangeForwards): array {
        $json = static fn (mixed $value): string => json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n";
        $state = [
            'distr/rule/rule.json' => $json($change['rules'] ?? $rangeRules),
            'distr/core/passports/core.runtime.json' => $json(['schema' => 'simai.framework.unit-passport', 'id' => 'core.runtime', 'version' => $change['version'] ?? '1.30.0']),
            'distr/core/css/core.css' => $change['css'] ?? ":root{--sf-space-1:4px;--sf-a2:#123}\n",
            'distr/core/contracts/shared-runtime.v1.json' => $json($change['runtime'] ?? $rangeRuntime),
            'distr/core/contracts/public-js-api.json' => $json($change['js_api'] ?? $rangeJsApi),
            'distr/core/contracts/smart-rule-forwards.v1.json' => $json(['version' => 1, 'forwards' => $change['forwards'] ?? $rangeForwards]),
        ] + ($change['smart'] ?? []);
        $git('rm', '-q', '-r', '--cached', '--ignore-unmatch', 'distr');
        $removeDistr = static function (string $path) use (&$removeDistr): void {
            foreach (is_dir($path) ? (scandir($path) ?: []) : [] as $entry) {
                if ($entry !== '.' && $entry !== '..') {
                    is_dir($path . '/' . $entry) ? $removeDistr($path . '/' . $entry) : unlink($path . '/' . $entry);
                }
            }
            is_dir($path) && rmdir($path);
        };
        $removeDistr($repository . '/distr');
        foreach (array_filter($files, static fn (string $path): bool => str_starts_with($path, 'distr/'), ARRAY_FILTER_USE_KEY) + $state as $path => $contents) {
            @mkdir(dirname($repository . '/' . $path), 0700, true);
            file_put_contents($repository . '/' . $path, $contents);
        }
        $git('add', '-A');
        $git('commit', '-q', '-m', 'pair');
        $commit = trim($git('rev-parse', 'HEAD'));

        return [
            'release' => 'ui-' . substr($commit, 0, 12), 'repository' => 'simai/ui', 'tag' => null, 'commit' => $commit, 'tree' => 'distr', 'mount' => 'ui',
            'sha256' => hash('sha256', $git('archive', '--format=tar', $commit, 'distr')),
            'files' => count(array_filter(explode("\n", trim($git('ls-tree', '-r', '--name-only', $commit, 'distr'))))),
        ];
    };
    $rangeRequires = [
        'core_runtime' => '>=1.25.0',
        'runtime' => ['abi' => 1, 'modules' => ['lit' => ['html'], 'smart-base' => ['default']]],
        'relations' => [['name' => 'cl-empty-state', 'resolves_to' => 'cl-empty-state'],
            ['name' => 'cl-former-empty', 'resolves_to' => 'cl-empty-state', 'remove_after' => '2999-12-31']],
        'elements' => ['sf-admin-menu'],
        'free_elements' => ['sf-button', 'sf-empty-state'],
        'core_folder' => 'admin-core',
        'variables' => ['--sf-a2', '--sf-space-1'],
        'js_api' => ['RuleLoader', 'format.number', 'runtimeModule'],
    ];
    $canonical = static function (mixed $value) use (&$canonical): mixed {
        if (!is_array($value) || array_is_list($value)) {
            return is_array($value) ? array_map($canonical, $value) : $value;
        }
        ksort($value);

        return array_map($canonical, $value);
    };
    $interfaceSha = static fn (array $requires): string => hash('sha256', json_encode($canonical($requires), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    $rangeDocument = [
        'schema' => 'simai.framework.set-pair-range', 'schema_version' => 1, 'set' => 'admin', 'release' => $admin['release'],
        'version' => '1.0.0', 'repository' => $admin['repository'],
        'package' => ['source_revision' => $admin['commit'], 'build_revision' => str_repeat('8', 40), 'receipt_sha256' => $admin['receipt_sha256'],
            'manifest_sha256' => $admin['manifest_sha256'], 'archive_sha256' => $admin['sha256'], 'files_count' => 2],
        'built_over' => ['pair' => 'ui-000000000000', 'commit' => str_repeat('9', 40), 'source_revision' => str_repeat('2', 40)],
        'requires' => $rangeRequires,
        'interface_sha256' => $interfaceSha($rangeRequires),
        'expires' => '2999-12-31',
        'not_covered' => ['behaviour behind an unchanged interface'],
        'tooling' => ['repository' => 'simai/ui-builder', 'revision' => str_repeat('a', 40), 'clean' => true, 'as_of' => '2026-11-09', 'notes' => []],
        'created_on' => '2026-11-09',
        'claims' => ['production_ready' => false],
    ];
    // The lock of a pair with the admin set pinned over it by its range; the range file written beside it.
    $rangeLock = static function (array $ui, array $document, array $entry = []) use ($fixtureLock, $fixture, $interfaceSha): array {
        $bytes = json_encode($document, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n";
        $path = $fixture . '/pair-range-' . bin2hex(random_bytes(4)) . '.json';
        file_put_contents($path, $bytes);
        $lockData = $fixtureLock;
        $lockData['ui'] = $ui;
        $lockData['packages']['larena']['requires_framework'] = $ui['release'];
        $lockData['framework_registry']['compatibility_id'] = $ui['release'];
        $lockData['packages']['admin']['requires_framework'] = 'ui-000000000000';
        $lockData['packages']['admin']['pair_range'] = $entry + ['sha256' => hash('sha256', $bytes), 'asset' => 'pair-range.json',
            'interface_sha256' => $interfaceSha($document['requires']), 'checked_over' => $ui['release']];
        $lockData['pair_id'] = FrontendRuntimeLock::composePairId($ui['commit'], ['larena' => str_repeat('6', 40), 'admin' => str_repeat('7', 40)]);
        $lockData['bundle_id'] = FrontendRuntimeLock::composeBundleId($lockData['pair_id'], $lockData['framework_registry']['file_sha256'], 'exact-git-tree-v2');

        return [$lockData, $path];
    };
    $withBuilder = $uiBuilder === '' ? [] : ['--ui-builder', $uiBuilder];
    $within = $rangePair();
    [$rangedLock, $rangePath] = $rangeLock($within, $rangeDocument);
    assert(!$rejected($rangedLock));
    // Without the range the pair is another one; with no file, or an unknown set's file, the packaging fails closed.
    $unranged = $rangedLock;
    unset($unranged['packages']['admin']['pair_range']);
    assert($rejected($unranged));
    [$exit, , $stderr] = $package($unranged, $fixture . '/out-range-none', $archiveArguments);
    assert($exit !== 0 && str_contains($stderr, 'runtime_package_framework_mismatch:admin'), $stderr);
    [$exit, , $stderr] = $package($rangedLock, $fixture . '/out-range-missing', [...$archiveArguments, ...$withBuilder]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_missing:admin'), $stderr);
    [$exit, , $stderr] = $package($rangedLock, $fixture . '/out-range-unexpected', [...$archiveArguments, '--pair-range', 'larena=' . $rangePath]);
    assert($exit !== 0 && str_contains($stderr, 'runtime_pair_range_unexpected:larena'), $stderr);
    // A range checked over another pair, an entry with a pair receipt too, or a malformed entry is refused.
    $elsewhere = $rangedLock;
    $elsewhere['packages']['admin']['pair_range']['checked_over'] = 'ui-111111111111';
    assert($rejected($elsewhere));
    [$exit, , $stderr] = $package($elsewhere, $fixture . '/out-range-elsewhere', [...$archiveArguments, '--pair-range', 'admin=' . $rangePath]);
    assert($exit !== 0 && str_contains($stderr, 'runtime_package_framework_mismatch:admin'), $stderr);
    $both = $rangedLock;
    $both['packages']['admin']['pair_receipt'] = ['pair' => $within['release'], 'sha256' => str_repeat('b', 64), 'asset' => 'pair-receipt-' . $within['release'] . '.json'];
    assert($rejected($both));
    [$exit, , $stderr] = $package($both, $fixture . '/out-range-both', [...$archiveArguments, '--pair-range', 'admin=' . $rangePath]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_invalid:admin'), $stderr);
    foreach ([['asset' => 'range.json'], ['sha256' => 'abc'], ['checked_over' => 'ui-1']] as $broken) {
        $malformed = $rangedLock;
        $malformed['packages']['admin']['pair_range'] = $broken + $malformed['packages']['admin']['pair_range'];
        assert($rejected($malformed));
        [$exit, , $stderr] = $package($malformed, $fixture . '/out-range-malformed-' . bin2hex(random_bytes(3)), $archiveArguments);
        assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_invalid:admin'), $stderr);
    }
    // A range of another release, of other bytes, with an edited `requires`, or not of the same set's package.
    foreach ([
        'release' => [['release' => 'admin-000000000000'] + $rangeDocument, []],
        'archive_sha256' => [['package' => ['archive_sha256' => str_repeat('d', 64)] + $rangeDocument['package']] + $rangeDocument, []],
        'built_over' => [['built_over' => ['pair' => 'ui-222222222222'] + $rangeDocument['built_over']] + $rangeDocument, []],
        'keys' => [$rangeDocument + ['pairs' => []], []],
        'schema' => [['schema' => 'simai.framework.set-pair-receipt'] + $rangeDocument, []],
        'interface_sha256' => [['requires' => ['variables' => []] + $rangeRequires] + $rangeDocument, ['interface_sha256' => $rangeDocument['interface_sha256']]],
    ] as $field => [$document, $entry]) {
        [$otherLock, $otherPath] = $rangeLock($within, $document, $entry);
        [$exit, , $stderr] = $package($otherLock, $fixture . '/out-range-' . $field, [...$archiveArguments, '--pair-range', 'admin=' . $otherPath, ...$withBuilder]);
        assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_mismatch:admin:' . $field), $field . ': ' . $stderr);
    }
    [$exit, , $stderr] = $package($rangedLock, $fixture . '/out-range-sha', [...$archiveArguments, '--pair-range', 'admin=' . $rangeLock($within, $rangeDocument + ['extra' => 1])[1]]);
    assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_mismatch:admin:sha256'), $stderr);
    // The pair itself is checked by ui-builder; without it the packaging refuses and says where to point.
    $noBuilderLock = $fixture . '/lock-range-nobuilder.json';
    file_put_contents($noBuilderLock, json_encode($rangedLock, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    [$exit, , $stderr] = $run(['env', '-u', 'SIMAI_UI_BUILDER_ROOT', 'python3', $packager, '--lock', $noBuilderLock, '--ui-repository', $repository,
        ...$archiveArguments, '--pair-range', 'admin=' . $rangePath, '--output-root', $fixture . '/out-range-nobuilder']);
    assert($exit !== 0 && str_contains($stderr, 'runtime_pair_range_checker_missing:admin'), $stderr);
    if ($uiBuilder === '') {
        fwrite(STDERR, "FrontendRuntimeLockTest: SIMAI_UI_BUILDER_ROOT is not set; the pair-range checks over a pair are skipped\n");
    } else {
        [$exit, , $stderr] = $package($rangedLock, $fixture . '/out-range', [...$archiveArguments, '--pair-range', 'admin=' . $rangePath, ...$withBuilder]);
        assert($exit === 0, $stderr);
        $rangeBundle = $fixture . '/out-range/' . $rangedLock['bundle_id'];
        $rangeManifest = json_decode((string) file_get_contents($rangeBundle . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
        $keptRange = $rangeManifest['sources'][2]['pair_range'] ?? null;
        assert(is_array($keptRange) && $keptRange['checked_over'] === $within['release'] && is_file($rangeBundle . '/' . $keptRange['path'])
            && hash_file('sha256', $rangeBundle . '/' . $keptRange['path']) === $rangedLock['packages']['admin']['pair_range']['sha256']
            && !isset($rangeManifest['sources'][1]['pair_range']));
        // Each break of the interface puts the pair outside the range, named by its requirement.
        $outside = [
            'core_runtime' => ['version' => '1.24.9'],
            'runtime' => ['runtime' => ['abi' => 2] + $rangeRuntime],
            'runtime ' => ['runtime' => ['modules' => ['lit' => ['exports' => ['nothing']], 'smart-base' => ['exports' => ['default']]]] + $rangeRuntime],
            'relations' => ['rules' => [$rangeRules[0]]],
            'relations ' => ['forwards' => ['cl-former-empty' => ['remove_after' => '2000-01-01'] + $rangeForwards['cl-former-empty']]],
            'elements' => ['rules' => [...$rangeRules, ['name' => 'cl-other', 'type' => 'smart', 'tags' => ['sf-admin-menu']]]],
            'free_elements' => ['rules' => [['tags' => []] + $rangeRules[0], $rangeRules[1]]],
            'core_folder' => ['smart' => ['distr/smart/admin-core/js/admin-core.js' => "core\n"]],
            'variables' => ['css' => ":root{--sf-space-1:4px}\n"],
            'js_api' => ['js_api' => ['globals' => array_map(static fn (array $item): array => $item['name'] === 'SF.RuleLoader' ? ['status' => 'internal'] + $item : $item, $rangeJsApi['globals'])] + $rangeJsApi],
        ];
        foreach ($outside as $requirement => $change) {
            [$brokenLock, $brokenPath] = $rangeLock($rangePair($change), $rangeDocument);
            [$exit, , $stderr] = $package($brokenLock, $fixture . '/out-range-outside-' . bin2hex(random_bytes(3)), [...$archiveArguments, '--pair-range', 'admin=' . $brokenPath, ...$withBuilder]);
            assert($exit !== 0 && str_contains($stderr, 'component_package_pair_range_outside:admin:' . trim($requirement) . ':'), $requirement . ': ' . $stderr);
        }
    }

    // A component set carries its passport set.json at the archive root beside its smart/ tree: it is counted and
    // fingerprinted with the tree and published at <mount>/set.json. Any other file outside the tree is refused.
    $setFiles = ['set.json' => "{\"schema\":\"simai.framework.component-set\",\"id\":\"chart\"}\n",
        'smart/rule.js' => "export default [];\n", 'smart/chart-line/js/chart-line.js' => "window.sfChartLine=1;\n"];
    $setArchive = $fixture . '/package-chart.tar';
    $setLock = $fixtureLock;
    $setLock['packages']['chart'] = [
        ...$packageEntry('chart', str_repeat('8', 40), $packageTar($setArchive, $setFiles), 3, 'PolyForm-Small-Business-1.0.0 OR PolyForm-Noncommercial-1.0.0 OR LicenseRef-SIMAI-Commercial'),
        'repository' => 'simai/ui-chart',
        'package_path' => 'package',
    ];
    $setLock['pair_id'] = FrontendRuntimeLock::composePairId($uiCommit, ['larena' => str_repeat('6', 40), 'admin' => str_repeat('7', 40), 'chart' => str_repeat('8', 40)]);
    $setLock['bundle_id'] = FrontendRuntimeLock::composeBundleId($setLock['pair_id'], $registrySha, 'exact-git-tree-v2');
    $setRuntime = FrontendRuntimeLock::fromArray($setLock);
    $setArguments = [...$archiveArguments, '--package-archive', 'chart=' . $setArchive];
    [$exit, , $stderr] = $package($setLock, $fixture . '/out-set', $setArguments);
    assert($exit === 0, $stderr);
    $setArtifact = $fixture . '/out-set/' . $setRuntime->bundleId();
    $setManifest = json_decode((string) file_get_contents($setArtifact . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
    assert(array_column($setManifest['sources'], 'mount') === ['ui', 'larena', 'admin', 'chart', 'contract']);
    assert($setManifest['sources'][3]['files'] === 3 && $setManifest['sources'][3]['file_count'] === 3);
    $setPublic = $fixture . '/public-set';
    mkdir($setPublic, 0700, true);
    (new VerifiedAssetBundlePublisher())->publishArtifactDirectory(
        $setRuntime->publicationExpectation(),
        $setArtifact,
        $setPublic,
        $fixture . '/state-set/sf-active.json',
    );
    assert(file_get_contents($setPublic . '/' . $setRuntime->bundleId() . '/chart/set.json') === $setFiles['set.json']);
    assert(file_get_contents($setPublic . '/' . $setRuntime->bundleId() . '/chart/smart/rule.js') === $setFiles['smart/rule.js']);
    foreach ([
        'README.md' => ['README.md' => "chart\n"],
        'nested-passport' => ['package/set.json' => "{}\n"],
        'passport-only' => ['set.json' => $setFiles['set.json']],
    ] as $case => $change) {
        $members = $case === 'passport-only' ? $change : [...$setFiles, ...$change];
        $strayArchive = $fixture . '/package-chart-' . $case . '.tar';
        $strayLock = $setLock;
        $strayLock['packages']['chart']['sha256'] = $packageTar($strayArchive, $members);
        $strayLock['packages']['chart']['files'] = count($members);
        [$exit, , $stderr] = $package($strayLock, $fixture . '/out-set-' . $case, [...$archiveArguments, '--package-archive', 'chart=' . $strayArchive]);
        assert($exit !== 0 && str_contains($stderr, 'runtime_package_tree_invalid:chart'), $case . ': ' . $stderr);
    }
    // set.json is counted: a lock that leaves it out of `files` is refused.
    $uncounted = $setLock;
    $uncounted['packages']['chart']['files'] = 2;
    [$exit, , $stderr] = $package($uncounted, $fixture . '/out-set-uncounted', $setArguments);
    assert($exit !== 0 && str_contains($stderr, 'runtime_file_count_mismatch:chart'), $stderr);

    // The publisher installs both packages into their mounts of the bundle.
    $public = $fixture . '/public';
    mkdir($public, 0700, true);
    (new VerifiedAssetBundlePublisher())->publishArtifactDirectory(
        $fixtureRuntime->publicationExpectation(),
        $artifact,
        $public,
        $fixture . '/state/sf-active.json',
    );
    $bundle = $public . '/' . $fixtureRuntime->bundleId();
    assert(file_get_contents($bundle . '/larena/smart/table/js/table.js') === "window.sfTable=1;\n");
    assert(file_get_contents($bundle . '/admin/smart/admin-menu/js/admin-menu.js') === "window.sfAdminMenu=1;\n");
    foreach ($fixtureRuntime->requiredRuntimeFiles() as $required) {
        assert(is_file($bundle . '/' . $required), $required);
    }

    // An artifact whose package archive was swapped fails integrity for that package, whichever it is.
    foreach (['larena', 'admin'] as $name) {
        $tampered = $fixture . '/tampered-' . $name;
        $run(['cp', '-R', $artifact, $tampered]);
        $other = $name === 'larena' ? 'admin' : 'larena';
        copy($artifact . '/sources/' . $other . '.tar.gz', $tampered . '/sources/' . $name . '.tar.gz');
        $failed = null;
        try {
            (new VerifiedAssetBundlePublisher())->publishArtifactDirectory(
                $fixtureRuntime->publicationExpectation(),
                $tampered,
                $fixture . '/public-' . $name,
                $fixture . '/state-' . $name . '/sf-active.json',
            );
        } catch (RuntimeException $exception) {
            $failed = $exception->getMessage();
        }
        assert(is_string($failed) && str_ends_with($failed, ':' . $name), (string) $failed);
    }

    // A one-package lock is packaged with --package-archive; the former --larena-package-archive option and a lock
    // in the former shape (top-level larena slot) are refused.
    $single = $fixtureLock;
    unset($single['packages']['admin'], $single['components']['sf-admin-menu']);
    $single['pair_id'] = FrontendRuntimeLock::composePairId($uiCommit, ['larena' => str_repeat('6', 40)]);
    $single['bundle_id'] = FrontendRuntimeLock::composeBundleId($single['pair_id'], $registrySha, 'exact-git-tree-v2');
    FrontendRuntimeLock::fromArray($single);
    [$exit, , $stderr] = $package($single, $fixture . '/out-single', ['--package-archive', 'larena=' . $archives['larena']]);
    assert($exit === 0, $stderr);
    [$exit] = $package($single, $fixture . '/out-single-former-option', ['--larena-package-archive', $archives['larena']]);
    assert($exit !== 0);
    $singleLegacy = $legacyFrom($single);
    [$exit, , $stderr] = $package($singleLegacy, $fixture . '/out-single-legacy', ['--package-archive', 'larena=' . $archives['larena']]);
    assert($exit !== 0 && str_contains($stderr, 'runtime_lock_schema_invalid'), $stderr);
} finally {
    $removeTree($fixture);
}

echo "FrontendRuntimeLockTest passed.\n";
