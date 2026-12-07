<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Larena\Ui\Developer\InstalledSmartAdapterCatalog;
use Larena\Ui\Registry\SmartRegistry;

$catalog = new InstalledSmartAdapterCatalog(SmartRegistry::withDefaults());
$components = $catalog->components();
$menu = array_values(array_filter($components, static fn (array $item): bool => $item['id'] === 'ui.admin_menu'))[0];
assert($menu['frontend']['tag'] === 'sf-admin-menu');
assert($menu['adapter_available'] === true);
assert($menu['source_contract']['id'] === 'smart.admin-menu');
assert($menu['source_contract']['version'] === '1.0.0');
$dataview = array_values(array_filter($components, static fn (array $item): bool => $item['id'] === 'ui.dataview'))[0];
assert($dataview['frontend']['tag'] === 'sf-view-table');
// No host adapter for the table: its old sf-table contract is gone (2026-12-07); the pro kit's table is used as it ships.
assert($dataview['adapter_available'] === false && $dataview['source_contract'] === null);

$packet = $catalog->describe('ui.admin_menu', true);
assert($packet['schema'] === 'larena.ui.smart_adapter_technology_packet');
assert($packet['decision']['reuse_mode'] === 'whole');
assert($packet['identity']['source_contract']['id'] === 'smart.admin-menu');
assert($packet['public_abi']['compatibility']['contract_schema']['version'] === 1);
assert(isset($packet['public_abi']['events']['sf-admin-menu-settings-save']));
assert($packet['host_adapter']['transport']['component_http_allowed'] === false);
assert(str_contains($packet['host_adapter']['examples']['php'], "Smart::render('ui.admin_menu'"));
assert(!str_contains(json_encode($packet, JSON_THROW_ON_ERROR), '/Users/'));

$described = null;
try {
    $catalog->describe('ui.dataview', true);
} catch (\InvalidArgumentException $exception) {
    $described = $exception->getMessage();
}
assert($described === 'ui_smart_adapter_descriptor_missing:ui.dataview');

echo "InstalledSmartAdapterCatalogTest passed.\n";
