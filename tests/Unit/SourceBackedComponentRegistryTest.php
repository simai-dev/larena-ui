<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Larena\Ui\Frontend\FrontendRuntimeLock;
use Larena\Ui\Frontend\SourceBackedComponentRegistry;

$lock = FrontendRuntimeLock::bundled();
assert($lock->tag() === null);
assert($lock->pairId() === 'ui-9a0a28ddd5c5-chart-105ea59b8819-admin-5e9efe2d552a-editor-a339b751a27f-view-6bbc07a96dd2');
assert(str_starts_with($lock->pairId(), 'ui-'));
assert($lock->toArray()['ui']['commit'] === '9a0a28ddd5c5aa67036f9163c217807adf1a8074');
assert($lock->package('view')['commit'] === '6bbc07a96dd2d499847459791ce6c7c11e3c0495');

$registry = SourceBackedComponentRegistry::bundled();
assert($registry->get('sf-button')['source'] === 'ui/distr/smart/button');
assert($registry->get('sf-view-table')['source'] === 'view/smart/view-table');
assert($registry->get('sf-view')['source'] === 'view/smart/view');
assert($registry->get('sf-badge')['source'] === 'ui/distr/smart/badge');
assert($registry->get('sf-alert')['source'] === 'ui/distr/smart/alert');
assert($registry->get('sf-pagination')['source'] === 'ui/distr/smart/pagination');
assert($registry->get('sf-input')['source'] === 'ui/distr/smart/input');
assert($registry->get('sf-modal')['source'] === 'ui/distr/smart/modal');
assert($registry->get('sf-input-textarea')['source'] === 'ui/distr/smart/input-textarea');
assert($registry->get('sf-dropdown')['source'] === 'ui/distr/smart/dropdown');
assert($registry->get('sf-checkbox')['source'] === 'ui/distr/smart/checkbox');
// The storage page editor hosts sf-editor only when the lock lists it: the Editor set (editor-a339b751a27f, sf-editor 1.12.0) carries it.
assert($registry->get('sf-editor')['source'] === 'editor/smart/editor' && $registry->get('sf-editor')['package'] === 'editor');
$registry->assertPropsAllowed('sf-editor', ['heading' => 'Page', 'caption' => 'Body', 'label' => 'Editor', 'preferences-key' => 'storage-document']);
$registry->assertPropsAllowed('sf-button', ['text' => 'Create', 'disabled' => false]);
$registry->assertPropsAllowed('sf-view-table', ['aria-label' => 'Pages', 'data' => ['columns' => [], 'rows' => []]]);
$registry->assertPropsAllowed('sf-view', ['id' => 'cms-records', 'aria-label' => 'Records']);
$registry->assertPropsAllowed('sf-input', ['label' => 'Title', 'required' => true, 'invalid' => false, 'autocomplete' => 'new-password']);
$registry->assertPropsAllowed('sf-view-table', ['selectable' => false, 'settings' => false, 'actions' => false]);
// A kit's element takes the attributes the kit ships, listed in the lock or not (owner decision 2026-12-07): a new
// attribute of the next kit version needs no Larena edit. Only names that cannot be a plain attribute are refused.
assert($registry->get('sf-view-table')['package'] === 'view' && $registry->get('sf-admin-menu')['package'] === 'admin');
assert(!in_array('read-only', $registry->get('sf-view-table')['attributes'], true));
$registry->assertPropsAllowed('sf-view-table', ['read-only' => 'true', 'row-density' => '2', 'sticky' => true, 'cap' => 10]);
$registry->assertPropsAllowed('sf-admin-menu', ['collapsed' => true]);
foreach ([
    ['sf-view-table', 'onclick', 'unsafe'], ['sf-admin-menu', 'onload', 'unsafe'], ['sf-view', 'data-larena-smart-runtime', 'x'],
    ['sf-view', 'style', 'color:red'], ['sf-view', 'slot', 'toolbar'], ['sf-view', 'Read-Only', 'x'], ['sf-view', 'read_only', 'x'],
    ['sf-view', 'columns', ['a']], ['sf-view-table', 'next-thing', ['k' => 'v']],
] as [$tag, $name, $value]) {
    $refused = null;
    try {
        $registry->assertPropsAllowed($tag, [$name => $value]);
    } catch (InvalidArgumentException $exception) {
        $refused = $exception->getMessage();
    }
    assert($refused === 'ui_smart_prop_unknown:' . $tag . ':' . $name, $tag . ' ' . $name);
}
// A free Framework component keeps its settings list from the pinned release.
$refused = null;
try {
    $registry->assertPropsAllowed('sf-button', ['read-only' => 'true']);
} catch (InvalidArgumentException $exception) {
    $refused = $exception->getMessage();
}
assert($refused === 'ui_smart_prop_unknown:sf-button:read-only');
assert(str_contains(\Larena\Ui\Smart::render('sf-view-table', ['aria-label' => 'Pages', 'row-density' => '2'], $registry)->html, ' row-density="2"'));
$registry->assertPropsAllowed('sf-modal', ['id' => 'dialog', 'heading' => 'Dialog', 'overlay' => true]);
$registry->assertPropsAllowed('sf-dropdown', ['name' => 'locale', 'options' => [['text' => 'English', 'value' => 'en']]]);
$registry->assertPropsAllowed('sf-checkbox', ['name' => 'is_active', 'label' => 'Active', 'checked' => true]);

$failed = false;
try { $registry->assertPropsAllowed('sf-button', ['onclick' => 'unsafe']); } catch (InvalidArgumentException) { $failed = true; }
assert($failed);

// An old tag (the Framework's rename R3) is read as its new one, and drawn as the new one.
assert(SourceBackedComponentRegistry::currentTag('sf-table') === 'sf-view-table' && SourceBackedComponentRegistry::currentTag('sf-button') === 'sf-button');
assert($registry->get('sf-icon-button')['source'] === 'ui/distr/smart/button-icon');
assert(str_starts_with(\Larena\Ui\Smart::render('sf-icon-button', ['aria-label' => 'Open'], $registry)->html, '<sf-button-icon '));

echo "SourceBackedComponentRegistryTest passed\n";
