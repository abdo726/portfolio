<?php
declare(strict_types=1);

/**
 * Router for PHP's built-in server:
 *   php -S localhost:8080 router.php
 * On Apache the .htaccess file handles the same routes.
 */

$root = __DIR__;
$path = urldecode((string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/'));
$path = '/' . ltrim($path, '/');

$blocked = ['/data', '/inc', '/tools', '/templates'];
foreach ($blocked as $dir) {
    if ($path === $dir || str_starts_with($path, $dir . '/')) {
        http_response_code(404);
        echo 'Not found';
        return true;
    }
}

$file = realpath($root . $path);
if ($path !== '/' && $file && is_file($file) && str_starts_with(str_replace('\\', '/', $file), str_replace('\\', '/', $root))) {
    if (preg_match('~\.(php|phtml|phar)$~i', $path)) {
        require $file;
        return true;
    }
    return false;
}

$route = trim($path, '/');

if ($route === '') {
    require $root . '/index.php';
    return true;
}
if ($route === 'work') {
    require $root . '/work.php';
    return true;
}
if (preg_match('~^work/([a-z0-9-]+)$~', $route, $m)) {
    $_GET['c'] = $m[1];
    require $root . '/category.php';
    return true;
}
if (preg_match('~^project/([a-z0-9-]+)$~', $route, $m)) {
    $_GET['p'] = $m[1];
    require $root . '/project.php';
    return true;
}
if ($route === 'admin') {
    require $root . '/admin.php';
    return true;
}
if ($route === 'sitemap.xml') {
    require $root . '/sitemap.php';
    return true;
}
if ($route === 'robots.txt') {
    require $root . '/robots.php';
    return true;
}

http_response_code(404);
require $root . '/404.php';
return true;
