<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';

$site = site();
$base = rtrim((string) ($site['seo']['site_url'] ?? ''), '/');
if ($base === '') {
    $scheme = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $base = $scheme . '://' . (string) ($_SERVER['HTTP_HOST'] ?? 'localhost') . app_base();
}
$abs = static fn (string $path): string => $base . url($path);
$xml = static fn (string $value): string => htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');

$urls = [
    ['loc' => $abs(''), 'priority' => '1.0', 'changefreq' => 'monthly'],
    ['loc' => $abs('work'), 'priority' => '0.9', 'changefreq' => 'weekly'],
];

$categoriesInUse = [];
foreach (projects_public() as $project) {
    $categoryId = (string) ($project['category'] ?? '');
    if ($categoryId !== '') {
        $categoriesInUse[$categoryId] = true;
    }
    $urls[] = [
        'loc' => $abs('project/' . $project['slug']),
        'lastmod' => substr((string) ($project['updated_at'] ?? $project['created_at'] ?? ''), 0, 10),
        'priority' => !empty($project['featured']) ? '0.8' : '0.6',
        'changefreq' => 'yearly',
    ];
}

foreach (site()['categories'] as $category) {
    if (!empty($categoriesInUse[$category['id']])) {
        $urls[] = ['loc' => $abs('work/' . $category['id']), 'priority' => '0.7', 'changefreq' => 'monthly'];
    }
}

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach ($urls as $entry) {
    echo "  <url>\n";
    echo '    <loc>' . $xml($entry['loc']) . "</loc>\n";
    if (!empty($entry['lastmod'])) {
        echo '    <lastmod>' . $xml($entry['lastmod']) . "</lastmod>\n";
    }
    if (!empty($entry['changefreq'])) {
        echo '    <changefreq>' . $entry['changefreq'] . "</changefreq>\n";
    }
    if (!empty($entry['priority'])) {
        echo '    <priority>' . $entry['priority'] . "</priority>\n";
    }
    echo "  </url>\n";
}
echo "</urlset>\n";
