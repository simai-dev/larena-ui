<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Larena\Ui\Developer\SourceSmartContractCatalog;
use Larena\Ui\Registry\SmartRegistry;

$catalog = new SourceSmartContractCatalog();
$menu = $catalog->contract('smart.admin-menu');
assert($menu['version'] === '1.0.0');
assert($menu['reuse_mode'] === 'whole');
assert($menu['custom_element'] === 'sf-admin-menu');
assert($menu['compatibility']['contract_schema']['version'] === 1);
assert(preg_match('/^[a-f0-9]{64}$/', $menu['manifest_sha256']) === 1);

// The old sf-table contract (smart.data-view 1.0.0) is gone: the table is the pro kit's, taken as the kit ships it.
assert(!is_file(dirname(__DIR__, 2) . '/resources/contracts/smart.data-view.json'));
$gone = null;
try {
    $catalog->contract('smart.data-view');
} catch (\InvalidArgumentException $exception) {
    $gone = $exception->getMessage();
}
assert($gone === 'ui_source_contract_record_invalid:smart.data-view', (string) $gone);

$registry = SmartRegistry::withDefaults();
$adapter = json_decode(
    (string) file_get_contents(dirname(__DIR__, 2) . '/resources/adapters/ui.admin_menu.json'),
    true,
    512,
    JSON_THROW_ON_ERROR,
);
$validated = $catalog->validateAdapter('ui.admin_menu', $adapter, $registry->manifest('ui.admin_menu'));
assert($validated['id'] === 'smart.admin-menu');

$adapter['allowed_events']['sf-invented-browser-event'] = 'must fail closed';
$failedClosed = false;
try {
    $catalog->validateAdapter('ui.admin_menu', $adapter, $registry->manifest('ui.admin_menu'));
} catch (\InvalidArgumentException $exception) {
    $failedClosed = str_contains($exception->getMessage(), 'ui_source_contract_event_mismatch');
}
assert($failedClosed === true);

echo "SourceSmartContractCatalogTest passed.\n";
