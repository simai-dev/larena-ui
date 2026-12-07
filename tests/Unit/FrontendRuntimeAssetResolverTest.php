<?php

declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';

use Larena\Ui\Frontend\FrontendRuntimeAssetResolver;
use Larena\Ui\Frontend\FrontendRuntimeLock;
use Larena\Ui\Smart;

$resolver = FrontendRuntimeAssetResolver::bundled();
$core = $resolver->resolve(FrontendRuntimeAssetResolver::coreGraph());
$assets = $resolver->resolve(Smart::assetGraph('sf-view-table'));
$keys = array_column($assets, 'asset_key');

// The table brings what the View set says it uses (smart.manifest.json composition.uses), after the core.
assert(array_slice($keys, 0, 4) === ['simai.framework.core.css', 'simai.framework.core.js', 'simai.framework.smart_base.js', 'simai.framework.bridge.js']);
assert(array_slice($keys, -2) === ['simai.framework.sf_view_table.css', 'simai.framework.sf_view_table.js']);
assert(count($keys) === 67 && count($keys) === count(array_unique($keys)));
foreach (['simai.framework.sf_view_common.js', 'simai.framework.sf_button_icon.js', 'simai.framework.sf_pagination.js', 'simai.framework.sf_settings.js'] as $used) {
    assert(in_array($used, $keys, true), $used);
}
assert(array_column($core, 'relative_path') === [
    'ui/distr/core/css/core.min.css',
    'ui/distr/core/js/core.min.js',
]);
$preloaded = $resolver->preloadedCssPaths(Smart::assetGraph('sf-view-table'));
assert($preloaded[0] === 'ui/distr/core/css/core.min.css' && end($preloaded) === 'view/smart/view-table/css/view-table.min.css');
assert(in_array('ui/distr/smart/button-icon/css/button-icon.min.css', $preloaded, true));
// sf-editor comes from the Editor set's own tree (editor/smart/editor), after the free components it uses.
$editorAssets = $resolver->resolve(Smart::assetGraph('sf-editor'));
assert(array_slice($editorAssets, -2) === [
    ['asset_key' => 'simai.framework.sf_editor.css', 'kind' => 'css', 'relative_path' => 'editor/smart/editor/css/editor.min.css', 'critical' => true],
    ['asset_key' => 'simai.framework.sf_editor.js', 'kind' => 'javascript', 'relative_path' => 'editor/smart/editor/js/editor.min.js', 'critical' => true],
]);
foreach (array_slice($editorAssets, 4) as $asset) {
    assert(str_starts_with($asset['relative_path'], 'ui/distr/') || str_starts_with($asset['relative_path'], 'editor/smart/'), $asset['asset_key']);
}
assert(in_array('ui/distr/smart/editor-inline/js/editor-inline.min.js', array_column($editorAssets, 'relative_path'), true));
$dataViewAssets = $resolver->resolve(Smart::assetGraph('sf-view'));
$dataViewKeys = array_column($dataViewAssets, 'asset_key');
assert(array_slice($dataViewKeys, -4) === ['simai.framework.sf_view_table.css', 'simai.framework.sf_view_table.js', 'simai.framework.sf_view.css', 'simai.framework.sf_view.js']);
assert(count($dataViewKeys) === 72 && array_diff($keys, $dataViewKeys) === []);
foreach (array_slice($dataViewAssets, 4) as $asset) {
    assert(str_starts_with($asset['relative_path'], 'ui/distr/') || str_starts_with($asset['relative_path'], 'view/smart/'), $asset['asset_key']);
}

$baseline = FrontendRuntimeLock::bundled()->toArray();
$switched = $baseline;
$switched['ui']['commit'] = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
$switched['ui']['release'] = 'ui-aaaaaaaaaaaa';
$switched['packages']['view']['requires_framework'] = 'ui-aaaaaaaaaaaa';
$switched['packages']['chart']['requires_framework'] = 'ui-aaaaaaaaaaaa';
$switched['packages']['admin']['requires_framework'] = 'ui-aaaaaaaaaaaa';
$switched['packages']['editor']['requires_framework'] = 'ui-aaaaaaaaaaaa';
$switched['pair_id'] = 'ui-aaaaaaaaaaaa-chart-105ea59b8819-admin-5e9efe2d552a-editor-bf638d73f3ea-view-ace1f218e26f';
$switched['bundle_id'] = $switched['pair_id'] . '-registry-398cdd47-exact-git-tree-v2';
$switched['framework_registry']['compatibility_id'] = 'ui-aaaaaaaaaaaa';
$switchedLock = FrontendRuntimeLock::fromArray($switched);
assert($switchedLock->pairId() !== FrontendRuntimeLock::fromArray($baseline)->pairId());
assert(FrontendRuntimeLock::fromArray($baseline)->pairId() === 'ui-1528362d8563-chart-105ea59b8819-admin-5e9efe2d552a-editor-bf638d73f3ea-view-ace1f218e26f');

$mismatched = $switched;
$mismatched['pair_id'] = (string) $baseline['pair_id'];
try {
    FrontendRuntimeLock::fromArray($mismatched);
    throw new RuntimeException('Expected mismatched revision identity to fail closed.');
} catch (RuntimeException $exception) {
    assert($exception->getMessage() === 'ui_frontend_runtime_pair_identity_mismatch');
}

echo "FrontendRuntimeAssetResolverTest passed.\n";
