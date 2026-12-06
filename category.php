<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';
send_security_headers();

$slug = (string) ($_GET['c'] ?? '');
$category = category_by_id($slug);
if (!$category) {
    require __DIR__ . '/404.php';
    exit;
}

$projects = array_values(array_filter(projects_public(), fn ($p) => ($p['category'] ?? '') === $category['id']));
$counts = category_counts();
$others = array_values(array_filter(categories(), fn ($c) => $c['id'] !== $category['id'] && !empty($counts[$c['id']])));
$profile = site()['profile'];

$page = [
    'title' => $category['name'] . ' Projects — WordPress Builds | ' . $profile['name'],
    'description' => excerpt($category['blurb'] . ' WordPress projects by Abdelrahman Mohamed.', 158),
    'header_dark' => false,
    'nav' => 'work',
    'body_class' => 'page-category',
];
require __DIR__ . '/templates/head.php';
?>

<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb" data-reveal>
      <a href="<?= h(url('')) ?>">Home</a> <?= icon('chevron-right') ?>
      <a href="<?= h(url('work')) ?>">Work</a> <?= icon('chevron-right') ?>
      <span><?= h($category['name']) ?></span>
    </nav>
    <div class="page-hero__head">
      <div>
        <p class="eyebrow" data-reveal><span class="eyebrow__dot"></span>Discipline · <?= h((string) count($projects)) ?> projects</p>
        <h1 class="display page-hero__title" data-reveal><?= h($category['name']) ?></h1>
      </div>
      <div class="page-hero__aside">
        <p class="lead" data-reveal><?= h($category['blurb']) ?></p>
        <a class="link" href="<?= h(url('work')) ?>" data-reveal>All projects <?= icon('arrow-right') ?></a>
      </div>
    </div>
  </div>
</section>

<div class="wrap" style="padding-bottom: clamp(3rem, 6vw, 5rem)">
  <?php if ($projects): ?>
    <div class="projects-grid projects-grid--three">
      <?php foreach ($projects as $project): ?>
        <?php $p = $project; $eager = false; $showTags = true; require __DIR__ . '/templates/project-card.php'; ?>
      <?php endforeach; ?>
    </div>
  <?php else: ?>
    <div class="empty">
      <span class="eyebrow"><span class="eyebrow__dot"></span>Nothing published yet</span>
      <h2 class="empty__title">No <?= h(mb_strtolower($category['name'])) ?> projects are live.</h2>
      <p>This discipline is open for new work. <a href="<?= h(url('') . '#contact') ?>">Tell me what you are planning.</a></p>
    </div>
  <?php endif; ?>

  <?php if ($others): ?>
    <div style="margin-top: clamp(3rem, 6vw, 5rem); padding-top: 1.5rem; border-top: 1px solid var(--line)">
      <p class="meta-label">Other disciplines</p>
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
        <?php foreach ($others as $other): ?>
          <a class="chip" href="<?= h(url('work/' . $other['id'])) ?>"><?= h($other['name']) ?> <span style="opacity:.55"><?= h((string) $counts[$other['id']]) ?></span></a>
        <?php endforeach; ?>
      </div>
    </div>
  <?php endif; ?>
</div>

<?php require __DIR__ . '/templates/footer.php'; ?>
