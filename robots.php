<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';

$site = site();
$base = rtrim((string) ($site['seo']['site_url'] ?? ''), '/');
if ($base === '') {
    $scheme = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $base = $scheme . '://' . (string) ($_SERVER['HTTP_HOST'] ?? 'localhost') . app_base();
}

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: public, max-age=86400');
echo "User-agent: *\n";
echo "Allow: /\n";
echo "Disallow: /admin\n";
echo "Disallow: /api/\n";
echo "Disallow: /data/\n";
echo "Disallow: /inc/\n";
echo "Disallow: /tools/\n";
echo "Disallow: /templates/\n";
echo "\n";
echo 'Sitemap: ' . $base . url('sitemap.xml') . "\n";
