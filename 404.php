<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';
send_security_headers();

http_response_code(404);
$profile = site()['profile'];
$page = [
    'title' => 'Page not found — ' . $profile['name'],
    'description' => 'That page could not be found. Browse the portfolio or get in touch.',
    'header_dark' => false,
    'nav' => '',
    'body_class' => 'page-404',
    'robots' => 'noindex, follow',
];
require __DIR__ . '/templates/head.php';
?>
<section class="section" style="padding-top: calc(var(--header-h) + 6vh)">
  <div class="wrap">
    <p class="eyebrow"><span class="eyebrow__dot"></span>Error 404</p>
    <h1 class="display display--xl" style="margin: 1rem 0 1.4rem">This page has <em>moved on.</em></h1>
    <p class="lead" style="margin-bottom: 2.2rem">The link may be old, or the project may have been unpublished. The work below is still here.</p>
    <div style="display:flex;flex-wrap:wrap;gap:1rem">
      <a class="btn btn--ink" href="<?= h(url('work')) ?>">Browse all work <span class="btn__icon"><?= icon('arrow-right') ?></span></a>
      <a class="btn btn--line" href="<?= h(url('')) ?>">Back to home <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
    </div>
  </div>
</section>
<?php require __DIR__ . '/templates/footer.php'; ?>
