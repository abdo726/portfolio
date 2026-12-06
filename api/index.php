<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/inc/bootstrap.php';

header('X-Content-Type-Options: nosniff');
$route = (string) ($_GET['r'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body = $method === 'POST' ? json_body() : [];

try {
    switch ($route) {
        case '':
            json_out(['ok' => true, 'service' => 'portfolio-api', 'version' => APP_VERSION]);

        case 'session':
            json_out([
                'ok' => true,
                'authenticated' => is_admin(),
                'configured' => admin_configured(),
                'csrf' => csrf_token(),
                'username' => admin_username(),
            ]);

        case 'setup':
            handle_setup($body);
            break;

        case 'login':
            handle_login($body);
            break;

        case 'logout':
            admin_logout();
            json_out(['ok' => true]);
            break;

        case 'contact':
            handle_contact($body);
            break;

        case 'admin/bootstrap':
            require_admin_api();
            json_out(['ok' => true] + admin_payload());

        case 'admin/project':
            require_admin_api();
            handle_project_save($body);
            break;

        case 'admin/delete':
            require_admin_api();
            handle_project_delete($body);
            break;

        case 'admin/reorder':
            require_admin_api();
            handle_reorder($body);
            break;

        case 'admin/toggle':
            require_admin_api();
            handle_toggle($body);
            break;

        case 'admin/analyze':
            require_admin_api();
            handle_analyze($body);
            break;

        case 'admin/capture':
            require_admin_api();
            handle_capture($body);
            break;

        case 'admin/upload':
            require_admin_api();
            handle_upload();
            break;

        case 'admin/save':
            require_admin_api();
            handle_site_save($body);
            break;

        case 'admin/cv':
            require_admin_api();
            handle_cv_upload();
            break;

        case 'admin/password':
            require_admin_api();
            handle_password($body);
            break;

        case 'admin/messages':
            require_admin_api();
            json_out(['ok' => true, 'messages' => store_read('messages', [])]);

        case 'admin/export':
            require_admin_api();
            handle_export();
            break;

        case 'admin/message':
            require_admin_api();
            handle_message($body);
            break;

        default:
            json_out(['ok' => false, 'error' => 'Unknown endpoint.'], 404);
    }
} catch (Throwable $e) {
    log_line('API error [' . $route . ']: ' . $e->getMessage());
    json_out(['ok' => false, 'error' => APP_ENV === 'production' ? 'Something went wrong. Please try again.' : $e->getMessage()], 500);
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

function handle_setup(array $body): never
{
    if (admin_configured()) {
        json_out(['ok' => false, 'error' => 'This portfolio is already set up.'], 409);
    }
    $password = (string) ($body['password'] ?? '');
    $username = trim((string) ($body['username'] ?? ''));
    if (mb_strlen($password) < 10) {
        json_out(['ok' => false, 'error' => 'Choose a password of at least 10 characters.']);
    }
    if (!preg_match('/^[a-z0-9._\-]{3,40}$/i', $username)) {
        json_out(['ok' => false, 'error' => 'Use 3–40 letters, numbers, dots, dashes or underscores for the username.']);
    }
    $site = site();
    $site['admin']['username'] = $username;
    $site['admin']['password_hash'] = password_hash($password, PASSWORD_DEFAULT);
    site_save($site);
    admin_login($username, $password);
    json_out(['ok' => true, 'csrf' => csrf_token()]);
}

function handle_login(array $body): never
{
    if (!rate_limit('login:' . client_ip(), 6, 900)) {
        json_out(['ok' => false, 'error' => 'Too many attempts. Please wait 15 minutes and try again.'], 429);
    }
    if (!admin_configured()) {
        json_out(['ok' => false, 'error' => 'No password has been set yet.', 'needs_setup' => true], 409);
    }
    $username = trim((string) ($body['username'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    if (!admin_login($username, $password)) {
        json_out(['ok' => false, 'error' => 'Those details do not match.'], 401);
    }
    json_out(['ok' => true, 'csrf' => csrf_token()]);
}

/* ------------------------------------------------------------------ */
/* Public contact                                                      */
/* ------------------------------------------------------------------ */

function handle_contact(array $body): never
{
    $errors = [];
    $name = trim(strip_tags((string) ($body['name'] ?? '')));
    $email = trim((string) ($body['email'] ?? ''));
    $company = trim(strip_tags((string) ($body['company'] ?? '')));
    $type = trim(strip_tags((string) ($body['project_type'] ?? '')));
    $budget = trim(strip_tags((string) ($body['budget'] ?? '')));
    $message = trim(strip_tags((string) ($body['message'] ?? '')));
    $honeypot = trim((string) ($body['website'] ?? ''));
    $elapsed = (int) ($body['elapsed'] ?? 0);

    if ($honeypot !== '') {
        json_out(['ok' => true, 'message' => 'Thank you — your message has been received.']);
    }
    if (!rate_limit('contact:' . client_ip(), 4, 3600)) {
        json_out(['ok' => false, 'error' => 'You have sent several messages already. Please use WhatsApp or email for now.'], 429);
    }
    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) {
        $errors['name'] = 'Please enter your full name.';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 160) {
        $errors['email'] = 'Please enter a valid email address.';
    }
    if (mb_strlen($message) < 15) {
        $errors['message'] = 'Tell me a little more about the project (at least 15 characters).';
    }
    if (mb_strlen($message) > 5000) {
        $errors['message'] = 'Please keep the message under 5,000 characters.';
    }
    if ($type !== '' && !in_array($type, contact_types(), true)) {
        $type = 'Something else';
    }
    if ($budget !== '' && !in_array($budget, contact_budgets(), true)) {
        $budget = 'Prefer to discuss';
    }
    if ($elapsed > 0 && $elapsed < 2200) {
        $errors['message'] = 'That was a little too quick — please try sending again.';
    }
    if ($errors) {
        json_out(['ok' => false, 'errors' => $errors]);
    }

    $entry = [
        'id' => 'm_' . bin2hex(random_bytes(6)),
        'created_at' => date('c'),
        'name' => mb_substr($name, 0, 80),
        'email' => mb_substr($email, 0, 160),
        'company' => mb_substr($company, 0, 120),
        'project_type' => $type,
        'budget' => $budget,
        'message' => mb_substr($message, 0, 5000),
        'ip' => client_ip(),
        'read' => false,
        'delivery' => 'pending',
        'delivery_error' => '',
    ];

    $result = mail_send_contact($entry);
    $entry['delivery'] = $result['ok'] ? $result['transport'] : 'failed';
    $entry['delivery_error'] = $result['ok'] ? '' : mb_substr($result['error'], 0, 300);

    store_update('messages', function (array $rows) use ($entry) {
        array_unshift($rows, $entry);
        return array_slice($rows, 0, 500);
    }, []);

    if (!$result['ok']) {
        log_line('Contact delivery failed: ' . $result['error']);
    }

    json_out([
        'ok' => true,
        'message' => 'Thank you — your message has been received. I will reply within one business day.',
        'delivered' => $result['ok'],
    ]);
}

/* ------------------------------------------------------------------ */
/* Admin data                                                          */
/* ------------------------------------------------------------------ */

function admin_payload(): array
{
    $site = site();
    $site['smtp']['password'] = '';
    $projects = projects_all();
    $messages = store_read('messages', []);
    return [
        'site' => $site,
        'projects' => $projects,
        'messages' => $messages,
        'stats' => [
            'projects' => count($projects),
            'published' => count(array_filter($projects, fn ($p) => !empty($p['published']))),
            'featured' => count(array_filter($projects, fn ($p) => !empty($p['featured']) && !empty($p['published']))),
            'unread' => count(array_filter($messages, fn ($m) => empty($m['read']))),
        ],
        'integrations' => [
            'gd' => function_exists('imagecreatefromstring'),
            'webp' => gd_has_webp(),
            'curl' => function_exists('curl_init'),
        ],
        'checks' => admin_checks($site),
        'max_upload' => ini_get('upload_max_filesize'),
    ];
}

function admin_checks(array $site): array
{
    $file = static fn (string $path): bool => $path !== '' && !preg_match('~^https?://~i', $path) && is_file(ROOT . '/' . ltrim($path, '/'));
    $uploadsOk = is_dir(UPLOAD_DIR) ? is_writable(UPLOAD_DIR) : is_writable(ROOT);
    return [
        'portrait' => $file((string) ($site['profile']['portrait'] ?? '')),
        'cv' => $file((string) ($site['profile']['cv'] ?? '')),
        'og_image' => $file((string) ($site['seo']['og_image'] ?? '')),
        'favicon' => is_file(ROOT . '/assets/img/favicon.svg'),
        'manifest' => is_file(ROOT . '/site.webmanifest'),
        'smtp' => !empty($site['smtp']['enabled']) && ($site['smtp']['host'] ?? '') !== '',
        'uploads_writable' => $uploadsOk,
        'data_writable' => is_writable(DATA_DIR),
        'featured_count' => count(array_filter(projects_public(), fn ($p) => !empty($p['featured']))),
    ];
}

function handle_export(): never
{
    $site = site();
    unset($site['admin']['password_hash'], $site['smtp']['password']);
    $payload = [
        'exported_at' => date('c'),
        'site' => $site,
        'projects' => projects_all(),
    ];
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="portfolio-backup-' . date('Y-m-d') . '.json"');
    echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

function clean_lines($value): array
{
    if (is_string($value)) {
        $value = preg_split('/\r\n|\r|\n/', $value) ?: [];
    }
    if (!is_array($value)) {
        return [];
    }
    $out = [];
    foreach ($value as $line) {
        $line = trim(strip_tags((string) $line));
        if ($line !== '') {
            $out[] = mb_substr($line, 0, 400);
        }
    }
    return array_slice($out, 0, 20);
}

function clean_tags($value): array
{
    if (is_string($value)) {
        $value = explode(',', $value);
    }
    if (!is_array($value)) {
        return [];
    }
    $out = [];
    foreach ($value as $tag) {
        $tag = trim(strip_tags((string) $tag));
        if ($tag !== '' && mb_strlen($tag) <= 40) {
            $out[] = $tag;
        }
    }
    return array_slice(array_values(array_unique($out)), 0, 24);
}

function handle_project_save(array $body): never
{
    $site = site();
    $categoryIds = array_column($site['categories'], 'id');
    $platformIds = array_column($site['platforms'], 'id');
    $validStatus = ['live', 'preview', 'private', 'development', 'unavailable'];

    $title = trim(strip_tags((string) ($body['title'] ?? '')));
    if ($title === '') {
        json_out(['ok' => false, 'error' => 'Give the project a title.']);
    }
    $url = safe_url((string) ($body['url'] ?? ''));
    $slug = slugify((string) ($body['slug'] ?? $title));
    $category = in_array($body['category'] ?? '', $categoryIds, true) ? $body['category'] : 'informational';
    $platform = in_array($body['platform'] ?? '', $platformIds, true) ? $body['platform'] : 'wordpress';
    $status = in_array($body['status'] ?? '', $validStatus, true) ? $body['status'] : 'live';

    $saved = null;
    $rows = store_update('projects', function (array $rows) use ($body, $title, $url, $slug, $category, $platform, $status, &$saved) {
        $id = (string) ($body['id'] ?? '');
        $existing = null;
        $existingIndex = null;
        foreach ($rows as $i => $row) {
            if ($id !== '' && ($row['id'] ?? '') === $id) {
                $existing = $row;
                $existingIndex = $i;
                break;
            }
        }

        // keep slugs unique
        $base = $slug;
        $suffix = 2;
        while (true) {
            $clash = false;
            foreach ($rows as $row) {
                if (($row['slug'] ?? '') === $slug && ($row['id'] ?? '') !== $id) {
                    $clash = true;
                    break;
                }
            }
            if (!$clash) {
                break;
            }
            $slug = $base . '-' . $suffix++;
        }

        $project = array_replace($existing ?? [
            'id' => 'p_' . bin2hex(random_bytes(5)),
            'order' => count($rows) + 1,
            'published' => true,
            'featured' => false,
            'gallery' => [],
            'created_at' => date('c'),
        ], [
            'title' => mb_substr($title, 0, 120),
            'slug' => $slug,
            'url' => $url,
            'category' => $category,
            'platform' => $platform,
            'status' => $status,
            'year' => mb_substr(trim(strip_tags((string) ($body['year'] ?? ''))), 0, 12),
            'client' => mb_substr(trim(strip_tags((string) ($body['client'] ?? ''))), 0, 120),
            'summary' => mb_substr(trim(strip_tags((string) ($body['summary'] ?? ''))), 0, 600),
            'overview' => mb_substr(trim((string) ($body['overview'] ?? '')), 0, 4000),
            'objectives' => clean_lines($body['objectives'] ?? []),
            'responsibilities' => clean_lines($body['responsibilities'] ?? []),
            'features' => clean_lines($body['features'] ?? []),
            'challenges' => clean_lines($body['challenges'] ?? []),
            'solutions' => clean_lines($body['solutions'] ?? []),
            'tags' => clean_tags($body['tags'] ?? []),
            'tags_verified' => !empty($body['tags_verified']),
            'featured' => !empty($body['featured']),
            'published' => !empty($body['published']),
            'cover' => clean_media_path($body['cover'] ?? ''),
            'scroll_image' => clean_media_path($body['scroll_image'] ?? ''),
            'gallery' => array_values(array_filter(array_map('clean_media_path', is_array($body['gallery'] ?? null) ? $body['gallery'] : []))),
            'before' => clean_media_path($body['before'] ?? ''),
            'after' => clean_media_path($body['after'] ?? ''),
            'before_notes' => clean_lines($body['before_notes'] ?? []),
            'updated_at' => date('c'),
        ]);

        // before/after pair is only meaningful with both sides
        if (($project['before'] === '') !== ($project['after'] === '')) {
            $project['before'] = $project['after'] = '';
        }

        if ($existingIndex !== null) {
            $rows[$existingIndex] = $project;
        } else {
            $rows[] = $project;
        }
        $saved = $project;
        return $rows;
    }, []);

    json_out(['ok' => true, 'project' => $saved, 'projects' => $rows]);
}

function clean_media_path($value): string
{
    $value = trim((string) $value);
    if ($value === '') {
        return '';
    }
    if (preg_match('~^https?://~i', $value)) {
        return safe_url($value);
    }
    $value = ltrim($value, '/');
    if (!preg_match('~^(uploads|assets)/[A-Za-z0-9_\-./]+\.(webp|jpe?g|png|gif|pdf)$~i', $value)) {
        return '';
    }
    return str_contains($value, '..') ? '' : $value;
}

function handle_project_delete(array $body): never
{
    $id = (string) ($body['id'] ?? '');
    if ($id === '') {
        json_out(['ok' => false, 'error' => 'Missing project id.']);
    }
    $removed = null;
    $rows = store_update('projects', function (array $rows) use ($id, &$removed) {
        $out = [];
        foreach ($rows as $row) {
            if (($row['id'] ?? '') === $id) {
                $removed = $row;
                continue;
            }
            $out[] = $row;
        }
        return array_values($out);
    }, []);

    if ($removed) {
        foreach (array_merge([$removed['cover'] ?? '', $removed['scroll_image'] ?? '', $removed['before'] ?? '', $removed['after'] ?? ''], $removed['gallery'] ?? []) as $path) {
            if (str_starts_with((string) $path, 'uploads/')) {
                media_delete((string) $path);
            }
        }
    }
    json_out(['ok' => true, 'projects' => $rows]);
}

function handle_reorder(array $body): never
{
    $ids = is_array($body['ids'] ?? null) ? $body['ids'] : [];
    $rows = store_update('projects', function (array $rows) use ($ids) {
        $index = array_flip($ids);
        usort($rows, function ($a, $b) use ($index) {
            $ai = $index[$a['id']] ?? 999;
            $bi = $index[$b['id']] ?? 999;
            return $ai <=> $bi;
        });
        foreach ($rows as $i => &$row) {
            $row['order'] = $i + 1;
        }
        return $rows;
    }, []);
    json_out(['ok' => true, 'projects' => $rows]);
}

function handle_toggle(array $body): never
{
    $id = (string) ($body['id'] ?? '');
    $field = (string) ($body['field'] ?? '');
    if (!in_array($field, ['published', 'featured'], true)) {
        json_out(['ok' => false, 'error' => 'Unknown field.']);
    }
    $updated = null;
    $rows = store_update('projects', function (array $rows) use ($id, $field, &$updated) {
        foreach ($rows as &$row) {
            if (($row['id'] ?? '') === $id) {
                $row[$field] = empty($row[$field]);
                $row['updated_at'] = date('c');
                $updated = $row;
            }
        }
        return $rows;
    }, []);
    if (!$updated) {
        json_out(['ok' => false, 'error' => 'Project not found.'], 404);
    }
    json_out(['ok' => true, 'project' => $updated, 'projects' => $rows]);
}

function handle_analyze(array $body): never
{
    if (!rate_limit('analyze:' . client_ip(), 30, 3600)) {
        json_out(['ok' => false, 'error' => 'Analysis limit reached for this hour. Try again later.'], 429);
    }
    $result = analyzer_run((string) ($body['url'] ?? ''));
    json_out($result, ($result['ok'] ?? false) ? 200 : 422);
}

function handle_capture(array $body): never
{
    $url = (string) ($body['url'] ?? '');
    $id = (string) ($body['id'] ?? '');
    $variant = ($body['variant'] ?? 'cover') === 'scroll' ? 'scroll' : 'cover';
    $project = $id !== '' ? project_find($id) : null;
    if ($project) {
        $url = $project['url'] ?: $url;
    }
    $slug = $project['slug'] ?? slugify((string) (parse_url($url, PHP_URL_HOST) ?: 'project'));
    $shot = capture_screenshot($url, $slug, $variant);
    if (empty($shot['ok'])) {
        json_out(['ok' => false, 'error' => $shot['error'] ?? 'Capture failed.'], 422);
    }
    $updated = null;
    if ($project) {
        $field = $variant === 'scroll' ? 'scroll_image' : 'cover';
        $rows = store_update('projects', function (array $rows) use ($project, $field, $shot, &$updated) {
            foreach ($rows as &$row) {
                if (($row['id'] ?? '') === $project['id']) {
                    $row[$field] = $shot['path'];
                    $row['updated_at'] = date('c');
                    $updated = $row;
                }
            }
            return $rows;
        }, []);
    }
    json_out(['ok' => true, 'image' => $shot, 'project' => $updated]);
}

function handle_upload(): never
{
    $projectId = (string) ($_POST['project_id'] ?? '');
    $variant = (string) ($_POST['variant'] ?? 'cover');
    $project = $projectId !== '' ? project_find($projectId) : null;
    $slug = $project['slug'] ?? 'upload';
    $field = (string) ($_POST['field'] ?? 'cover');
    $file = $_FILES['file'] ?? null;

    if ($variant === 'cv') {
        $path = media_store_pdf($file ?? [], 'abdelrahman-mohamed-cv');
        if (!$path) {
            json_out(['ok' => false, 'error' => 'Upload a PDF smaller than 12 MB.'], 422);
        }
        $site = site();
        $site['profile']['cv'] = $path;
        site_save($site);
        json_out(['ok' => true, 'path' => $path]);
    }

    $shot = media_store_upload($file ?? [], $slug, $variant);
    if (!$shot) {
        json_out(['ok' => false, 'error' => 'Upload a JPG, PNG or WebP image under 12 MB.'], 422);
    }

    $updated = null;
    if ($project && in_array($field, ['cover', 'scroll_image', 'before', 'after'], true)) {
        $rows = store_update('projects', function (array $rows) use ($project, $field, $shot, &$updated) {
            foreach ($rows as &$row) {
                if (($row['id'] ?? '') === $project['id']) {
                    $row[$field] = $shot['path'];
                    if ($field === 'before' || $field === 'after') {
                        $other = $field === 'before' ? 'after' : 'before';
                        if (empty($row[$other])) {
                            $row[$other] = '';
                        }
                    }
                    $row['updated_at'] = date('c');
                    $updated = $row;
                }
            }
            return $rows;
        }, []);
    }
    if ($project && $field === 'gallery') {
        $rows = store_update('projects', function (array $rows) use ($project, $shot, &$updated) {
            foreach ($rows as &$row) {
                if (($row['id'] ?? '') === $project['id']) {
                    $row['gallery'] = array_slice(array_merge($row['gallery'] ?? [], [$shot['path']]), 0, 12);
                    $row['updated_at'] = date('c');
                    $updated = $row;
                }
            }
            return $rows;
        }, []);
    }
    json_out(['ok' => true, 'image' => $shot, 'project' => $updated]);
}

/* ------------------------------------------------------------------ */
/* Site settings                                                       */
/* ------------------------------------------------------------------ */

function handle_site_save(array $body): never
{
    $section = (string) ($body['section'] ?? '');
    $value = $body['value'] ?? null;
    $allowed = ['profile', 'seo', 'hero', 'about', 'cta', 'contact', 'settings', 'smtp', 'categories', 'platforms', 'workflow', 'skill_groups', 'services'];
    if (!in_array($section, $allowed, true)) {
        json_out(['ok' => false, 'error' => 'Unknown settings section.']);
    }
    if (!is_array($value)) {
        json_out(['ok' => false, 'error' => 'Invalid payload.']);
    }

    $clean = validate_section($section, $value);

    $site = store_update('site', function (array $site) use ($section, $clean) {
        if ($section === 'smtp') {
            if (($clean['password'] ?? '') === '') {
                $clean['password'] = $site['smtp']['password'] ?? '';
            }
        }
        $site[$section] = $clean;
        return $site;
    }, site_defaults());

    $site['smtp']['password'] = '';
    json_out(['ok' => true, 'site' => $site]);
}

function str_field(array $v, string $key, int $max = 300): string
{
    return mb_substr(trim(strip_tags((string) ($v[$key] ?? ''))), 0, $max);
}

function validate_section(string $section, array $v): array
{
    switch ($section) {
        case 'profile':
            $email = str_field($v, 'email', 160);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                json_out(['ok' => false, 'error' => 'Enter a valid contact email address.']);
            }
            $socials = [];
            foreach ((array) ($v['socials'] ?? []) as $s) {
                $label = str_field((array) $s, 'label', 40);
                $link = safe_url((string) ($s['url'] ?? ''));
                if ($label !== '' && $link !== '') {
                    $socials[] = ['label' => $label, 'url' => $link];
                }
            }
            return [
                'name' => str_field($v, 'name', 80) ?: 'Abdelrahman Mohamed',
                'short_name' => str_field($v, 'short_name', 40),
                'role' => str_field($v, 'role', 80) ?: 'WordPress Developer',
                'tagline' => str_field($v, 'tagline', 160),
                'intro' => str_field($v, 'intro', 600),
                'about_headline' => str_field($v, 'about_headline', 160),
                'about_body' => mb_substr(trim((string) ($v['about_body'] ?? '')), 0, 2000),
                'experience_years' => max(0, min(60, (int) ($v['experience_years'] ?? 2))),
                'location' => str_field($v, 'location', 120),
                'email' => $email,
                'whatsapp' => str_field($v, 'whatsapp', 40),
                'whatsapp_url' => safe_url((string) ($v['whatsapp_url'] ?? '')),
                'portrait' => clean_media_path($v['portrait'] ?? ''),
                'cv' => clean_media_path($v['cv'] ?? ''),
                'available' => !empty($v['available']),
                'availability_text' => str_field($v, 'availability_text', 80),
                'socials' => $socials,
            ];

        case 'seo':
            return [
                'title' => str_field($v, 'title', 90),
                'description' => str_field($v, 'description', 200),
                'og_image' => clean_media_path($v['og_image'] ?? ''),
                'site_url' => safe_url((string) ($v['site_url'] ?? '')),
            ];

        case 'hero':
            $meta = [];
            foreach (array_slice((array) ($v['meta'] ?? []), 0, 4) as $m) {
                $meta[] = ['label' => str_field((array) $m, 'label', 40), 'sub' => str_field((array) $m, 'sub', 40)];
            }
            return [
                'eyebrow' => str_field($v, 'eyebrow', 60),
                'headline' => str_field($v, 'headline', 200),
                'meta' => $meta,
            ];

        case 'about':
            $highlights = [];
            foreach (array_slice((array) ($v['highlights'] ?? []), 0, 6) as $m) {
                $highlights[] = ['label' => str_field((array) $m, 'label', 30), 'value' => str_field((array) $m, 'value', 40)];
            }
            $facts = [];
            foreach (array_slice((array) ($v['facts'] ?? []), 0, 6) as $m) {
                $facts[] = ['label' => str_field((array) $m, 'label', 60), 'detail' => str_field((array) $m, 'detail', 200)];
            }
            return ['highlights' => $highlights, 'quote' => str_field($v, 'quote', 300), 'facts' => $facts];

        case 'cta':
            $out = [];
            foreach (['business', 'recruiter'] as $key) {
                $card = (array) ($v[$key] ?? []);
                $out[$key] = [
                    'eyebrow' => str_field($card, 'eyebrow', 40),
                    'title' => str_field($card, 'title', 200),
                    'text' => str_field($card, 'text', 300),
                    'button' => str_field($card, 'button', 40),
                ];
            }
            return $out;

        case 'contact':
            $list = function ($items): array {
                $out = [];
                foreach (array_slice((array) $items, 0, 15) as $item) {
                    $item = trim(strip_tags((string) $item));
                    if ($item !== '') {
                        $out[] = mb_substr($item, 0, 60);
                    }
                }
                return $out;
            };
            return [
                'headline' => str_field($v, 'headline', 120),
                'intro' => str_field($v, 'intro', 300),
                'types' => $list($v['types'] ?? []),
                'budgets' => $list($v['budgets'] ?? []),
            ];

        case 'settings':
            return [
                'per_category_home' => max(1, min(6, (int) ($v['per_category_home'] ?? 3))),
                'before_after_enabled' => !empty($v['before_after_enabled']),
                'show_inbox_email' => !empty($v['show_inbox_email']),
                'analytics_id' => preg_replace('/[^A-Za-z0-9\-]/', '', (string) ($v['analytics_id'] ?? '')) ?? '',
            ];

        case 'smtp':
            $pass = (string) ($v['password'] ?? '');
            return [
                'enabled' => !empty($v['enabled']),
                'host' => str_field($v, 'host', 120),
                'port' => max(1, min(65535, (int) ($v['port'] ?? 587))),
                'secure' => in_array($v['secure'] ?? 'tls', ['tls', 'ssl', 'none'], true) ? $v['secure'] : 'tls',
                'username' => str_field($v, 'username', 160),
                'password' => mb_substr($pass, 0, 200),
                'from_email' => str_field($v, 'from_email', 160),
                'from_name' => str_field($v, 'from_name', 120),
                'to_email' => str_field($v, 'to_email', 160),
            ];

        case 'categories':
            $out = [];
            $seen = [];
            foreach ((array) $v as $cat) {
                $name = str_field((array) $cat, 'name', 60);
                $id = slugify((string) ($cat['id'] ?? $name));
                if ($name === '' || isset($seen[$id])) {
                    continue;
                }
                $seen[$id] = true;
                $out[] = ['id' => $id, 'name' => $name, 'blurb' => str_field((array) $cat, 'blurb', 220)];
            }
            if (!$out) {
                json_out(['ok' => false, 'error' => 'Keep at least one project category.']);
            }
            return $out;

        case 'platforms':
            $out = [];
            $seen = [];
            foreach ((array) $v as $p) {
                $name = str_field((array) $p, 'name', 40);
                $id = slugify((string) ($p['id'] ?? $name));
                if ($name === '' || isset($seen[$id])) {
                    continue;
                }
                $seen[$id] = true;
                $out[] = ['id' => $id, 'name' => $name, 'enabled' => !empty($p['enabled'])];
            }
            return $out ?: site_defaults()['platforms'];

        case 'workflow':
            $out = [];
            foreach (array_slice((array) $v, 0, 8) as $step) {
                $out[] = [
                    'no' => str_field((array) $step, 'no', 4),
                    'title' => str_field((array) $step, 'title', 60),
                    'text' => str_field((array) $step, 'text', 300),
                ];
            }
            return $out;

        case 'skill_groups':
            $out = [];
            foreach (array_slice((array) $v, 0, 12) as $group) {
                $items = [];
                foreach (array_slice((array) ($group['items'] ?? []), 0, 40) as $item) {
                    $name = str_field((array) $item, 'name', 50);
                    $level = (string) ($item['level'] ?? 'working');
                    if ($name !== '') {
                        $items[] = ['name' => $name, 'level' => in_array($level, ['core', 'working', 'familiar'], true) ? $level : 'working'];
                    }
                }
                $title = str_field((array) $group, 'title', 60);
                if ($title !== '') {
                    $out[] = [
                        'id' => slugify((string) ($group['id'] ?? $title)),
                        'title' => $title,
                        'note' => str_field((array) $group, 'note', 160),
                        'items' => $items,
                    ];
                }
            }
            return $out;

        case 'services':
            $out = [];
            foreach (array_slice((array) $v, 0, 24) as $service) {
                $title = str_field((array) $service, 'title', 80);
                if ($title !== '') {
                    $out[] = ['title' => $title, 'text' => str_field((array) $service, 'text', 240)];
                }
            }
            return $out;
    }
    return $v;
}

function handle_cv_upload(): never
{
    if (!csrf_ok($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf'] ?? ''))) {
        json_out(['ok' => false, 'error' => 'Security token mismatch.'], 419);
    }
    $path = media_store_pdf($_FILES['file'] ?? [], 'abdelrahman-mohamed-cv');
    if (!$path) {
        json_out(['ok' => false, 'error' => 'Upload a PDF smaller than 12 MB.'], 422);
    }
    $site = site();
    $site['profile']['cv'] = $path;
    site_save($site);
    json_out(['ok' => true, 'path' => $path]);
}

function handle_password(array $body): never
{
    $current = (string) ($body['current'] ?? '');
    $next = (string) ($body['password'] ?? '');
    $confirm = (string) ($body['confirm'] ?? '');
    $site = site();
    if (!password_verify($current, $site['admin']['password_hash'])) {
        json_out(['ok' => false, 'error' => 'Your current password is not correct.'], 403);
    }
    if (mb_strlen($next) < 10) {
        json_out(['ok' => false, 'error' => 'Use at least 10 characters for the new password.']);
    }
    if ($next !== $confirm) {
        json_out(['ok' => false, 'error' => 'The new passwords do not match.']);
    }
    $site['admin']['password_hash'] = password_hash($next, PASSWORD_DEFAULT);
    site_save($site);
    admin_logout();
    json_out(['ok' => true, 'message' => 'Password updated. Please sign in again.']);
}

function handle_message(array $body): never
{
    $id = (string) ($body['id'] ?? '');
    $action = (string) ($body['action'] ?? 'read');
    $messages = store_update('messages', function (array $rows) use ($id, $action) {
        if ($action === 'delete') {
            return array_values(array_filter($rows, fn ($m) => ($m['id'] ?? '') !== $id));
        }
        foreach ($rows as &$row) {
            if (($row['id'] ?? '') === $id) {
                $row['read'] = true;
            }
        }
        return $rows;
    }, []);
    json_out(['ok' => true, 'messages' => $messages]);
}
