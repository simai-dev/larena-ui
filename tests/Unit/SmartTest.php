<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Larena\Ui\Smart;

$button = Smart::render('sf-button', ['text' => 'Create', 'scheme' => 'primary', 'disabled' => false]);
assert(str_contains($button->html, '<sf-button'));
assert(str_contains($button->html, 'text="Create"'));
assert(!str_contains($button->html, '<button'));
assert($button->isSafe());

$table = Smart::render('sf-view-table', ['aria-label' => 'Pages', 'selectable' => false, 'settings' => false, 'actions' => false, 'data' => ['columns' => [['key' => 'title', 'label' => 'Title']], 'rows' => [['title' => 'Test']]]]);
assert(str_contains($table->html, '<sf-view-table'));
assert(!str_contains($table->html, 'read-only='));
assert(str_contains($table->html, 'selectable="false"'));
// row-actions defaults to true in the Framework table, so false has to be written out.
$menuOnly = Smart::render('sf-view-table', ['aria-label' => 'Pages', 'actions' => true, 'row-actions' => false, 'data' => ['columns' => [['key' => 'title', 'label' => 'Title']], 'rows' => []]]);
assert(str_contains($menuOnly->html, 'row-actions="false"') && str_contains($menuOnly->html, ' actions'));
assert(str_contains($table->html, 'settings="false"'));
assert(str_contains($table->html, 'actions="false"'));
assert(str_contains($table->html, 'type="application/json"'));
assert(str_contains($table->html, 'larena-smart-hydration'));
// The table brings what the View set says it uses (set.json, smart.manifest.json composition.uses).
assert(count($table->assetRequirements) === 67);
assert(in_array('simai.framework.sf_button_icon.js', array_map(
    static fn ($requirement): string => $requirement->assetKey, $table->assetRequirements,
), true));
assert($table->isSafe());

foreach ([
    'sf-badge' => ['text' => 'Published', 'scheme' => 'success'],
    'sf-alert' => ['status' => 'error', 'icon' => 'error', 'heading' => 'Error'],
    'sf-pagination' => ['current' => 2, 'total' => 4],
    'sf-input' => ['name' => 'title', 'label' => 'Title', 'required' => true],
    'sf-checkbox' => ['name' => 'is_active', 'label' => 'Active', 'checked' => true, 'value' => '1'],
    'sf-modal' => ['id' => 'dialog', 'heading' => 'Dialog', 'overlay' => true],
    'sf-input-textarea' => ['name' => 'body', 'label' => 'Body', 'rows' => 8, 'required' => true],
] as $tag => $props) {
    $render = Smart::render($tag, $props);
    assert(str_contains($render->html, '<' . $tag));
    assert($render->isSafe());
}

$alertAssets = array_map(static fn ($asset): string => $asset->assetKey, Smart::assetGraph('sf-alert')->requirements);
assert($alertAssets === [
    'simai.framework.core.css',
    'simai.framework.core.js',
    'simai.framework.smart_base.js',
    'simai.framework.bridge.js',
    'simai.framework.sf_icon.js',
    'simai.framework.sf_alert.js',
]);

$dropdown = Smart::render('sf-dropdown', [
    'name' => 'locale',
    'label' => 'Language',
    'value' => 'en',
    'required' => true,
    'options' => [
        ['text' => 'English', 'value' => 'en', 'selected' => true],
        ['text' => 'Русский', 'value' => 'ru'],
    ],
]);
assert(str_contains($dropdown->html, '<sf-dropdown'));
assert(str_contains($dropdown->html, '<sf-list-item text="English" value="en" selected>'));
assert(!str_contains($dropdown->html, 'options='));
assert($dropdown->isSafe());

$dropdownWithoutSearch = Smart::render('sf-dropdown', ['name' => 'size', 'label' => 'Size', 'search' => false]);
assert(str_contains($dropdownWithoutSearch->html, 'search="false"'));

$pagination = Smart::render('sf-pagination', [
    'current' => 1,
    'total' => 2,
    'show-more-text' => 'Next page',
    'next-href' => '/admin/cms?continuation=opaque_token&per_page=20',
]);
assert(str_contains($pagination->html, 'data-larena-pagination-next'));
assert(str_contains($pagination->html, 'href="/admin/cms?continuation=opaque_token&amp;per_page=20"'));
assert(str_contains($pagination->html, '>Next page</a>'));
assert(!str_contains($pagination->html, 'next-href='));

// The file field is the Framework's own drop area (sf-file-upload), not a text box: the form gets its file under name.
$upload = Smart::render('sf-file-upload', ['name' => 'file', 'label' => 'File', 'help' => 'Up to 10 MB.', 'accept' => 'image/*,.pdf',
    'max-size' => 10485760, 'required' => true, 'invalid' => true, 'error-message' => 'Choose a file.']);
assert(str_starts_with($upload->html, '<sf-file-upload '));
foreach (['name="file"', 'label="File"', 'help="Up to 10 MB."', 'accept="image/*,.pdf"', 'max-size="10485760"', ' required', ' invalid',
    'error-message="Choose a file."'] as $attribute) {
    assert(str_contains($upload->html, $attribute));
}
assert(!str_contains($upload->html, 'input-type=') && !str_contains($upload->html, '<input'));
assert($upload->isSafe());
assert(array_map(static fn ($asset): string => $asset->assetKey, $upload->assetRequirements) === [
    'simai.framework.core.css', 'simai.framework.core.js', 'simai.framework.smart_base.js', 'simai.framework.bridge.js',
    'simai.framework.sf_icon.js', 'simai.framework.sf_button_icon.css', 'simai.framework.sf_button_icon.js',
    'simai.framework.sf_help_mark.css', 'simai.framework.sf_help_mark.js', 'simai.framework.sf_file_upload.js',
]);
// Its settings are the pinned component's: a prop it does not document, or a list for the property-only items, is refused.
foreach ([['name' => 'file', 'input-type' => 'file'], ['name' => 'file', 'items' => []]] as $refused) {
    $rendered = true;
    try {
        Smart::render('sf-file-upload', $refused);
    } catch (InvalidArgumentException) {
        $rendered = false;
    }
    assert(!$rendered);
}

echo "SmartTest passed\n";
