<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Larena\Ui\Frontend\FrontendRuntimeLock;
use Larena\Ui\Runtime\SmartManager;

$activation = [
    'schema' => 'larena.core_assets.activation_contract',
    'status' => 'ready',
    'activation_owner' => 'larena/core:core.assets',
    'activation_mode' => 'verified_immutable_bundle',
    'physical_publication_ready' => true,
    'writes_database' => false,
    'copies_to_root' => false,
    'uses_hardcoded_cdn' => false,
    'runtime_pair' => FrontendRuntimeLock::bundled()->pairId(),
    'renderable_tags' => ['<script src="/larena/assets/sf/core.js"></script>'],
];

$manager = SmartManager::withDefaults();
$render = static function (array $labels) use ($manager, $activation): string {
    $artifact = $manager->renderView('ui.pagination', 'default', $labels, $activation);
    assert($artifact->isRenderable());

    return $artifact->html();
};

$en = $render([
    'selected-label' => 'Selected:',
    'previous-label' => 'Previous page',
    'page-label' => 'Page',
    'next-label' => 'Next page',
    'last-label' => 'Last',
]);
foreach (['selected-label="Selected:"', 'last-label="Last"'] as $attribute) {
    assert(str_contains($en, $attribute));
}
// Decision C97 (journal attribute-pagination-footer-labels, value-pagination-show-more-to-more): the footer says no
// «Total:» and no «Pages:», and a paged list writes no top; the manifest refuses them.
foreach (['total-label=', 'pages-label=', ' top'] as $retired) {
    assert(!str_contains($en, $retired));
}
foreach (['top' => true, 'total-label' => 'Total:', 'pages-label' => 'Pages:'] as $retired => $value) {
    $refused = false;
    try {
        $render([$retired => $value]);
    } catch (InvalidArgumentException) {
        $refused = true;
    }
    assert($refused);
}
foreach (['Отмечено', 'Страницы', 'Последняя'] as $russianLabel) {
    assert(!str_contains($en, $russianLabel));
}

$ru = $render([
    'show-more-text' => 'Показать ещё',
    'selected-label' => 'Отмечено:',
    'previous-label' => 'Предыдущая страница',
    'page-label' => 'Страница',
    'next-label' => 'Следующая страница',
    'last-label' => 'Последняя',
    'page-size-label' => 'Элементов на странице',
    'aria-label' => 'Навигация по страницам',
]);
foreach (['selected-label="Отмечено:"', 'last-label="Последняя"'] as $attribute) {
    assert(str_contains($ru, $attribute));
}

echo "PaginationLocalizationContractTest passed.\n";
