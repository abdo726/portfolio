<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';
send_security_headers();

$all = projects_public();
$counts = category_counts();
$platforms = platforms_public();
$activeCategories = array_values(array_filter(categories(), fn ($c) => !empty($counts[$c['id']])));

$page = [
    'title' => 'Selected Work — Websites & Online Stores | ' . site()['profile']['name'],
    'description' => 'A catalogue of WordPress builds, WooCommerce stores and tailored front-ends by Abdelrahman Mohamed, filtered by industry and platform.',
    'header_dark' => false,
    'nav' => 'work',
    'body_class' => 'page-work',
];
require __DIR__ . '/templates/head.php';
?>

<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb" data-reveal>
      <a href="<?= h(url('')) ?>">Home</a> <?= icon('chevron-right') ?> <span>Work</span>
    </nav>
    <div class="page-hero__head">
      <div>
        <p class="eyebrow" data-reveal><span class="eyebrow__dot"></span>All projects</p>
        <h1 class="display page-hero__title" data-reveal>The work, <em>in full</em></h1>
      </div>
      <div class="page-hero__aside">
        <p class="lead" data-reveal>A catalogue of recent builds — WordPress sites, WooCommerce stores and tailored front-ends. Filter by discipline, platform, or search for a business type.</p>
        <span class="section-count" data-reveal><?= h((string) count($all)) ?> published projects</span>
      </div>
    </div>
  </div>
</section>

<div class="wrap">
  <div class="filters" data-filters>
    <div class="filters__row">
      <label class="search">
        <span class="sr-only">Search projects</span>
        <?= icon('search') ?>
        <input type="search" placeholder="Search by name, industry or technology" data-search autocomplete="off">
      </label>

      <div class="filter-group" data-category-filters>
        <span class="filter-label">Category</span>
        <button class="chip is-active" type="button" data-category="all">All</button>
        <?php foreach ($activeCategories as $category): ?>
          <button class="chip" type="button" data-category="<?= h($category['id']) ?>"><?= h($category['name']) ?></button>
        <?php endforeach; ?>
      </div>

      <?php if (count($platforms) > 1): ?>
        <div class="filter-group" data-platform-filters>
          <span class="filter-label">Platform</span>
          <button class="chip is-active" type="button" data-platform="all">All</button>
          <?php foreach ($platforms as $platform): ?>
            <button class="chip" type="button" data-platform="<?= h($platform['id']) ?>"><?= h($platform['name']) ?></button>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>

      <label class="filter-toggle">
        <input class="switch" type="checkbox" data-featured-only>
        Featured only
      </label>
    </div>
  </div>

  <div class="results-bar">
    <span class="results-count" data-results-count><?= h((string) count($all)) ?> projects</span>
    <button class="link" type="button" data-reset hidden>Reset filters <?= icon('close') ?></button>
  </div>

  <?php if ($all): ?>
    <div class="projects-grid projects-grid--three" data-projects-grid>
      <?php foreach ($all as $project): ?>
        <?php $p = $project; $eager = false; $showTags = true; require __DIR__ . '/templates/project-card.php'; ?>
      <?php endforeach; ?>
    </div>
    <div class="empty" data-empty-state hidden style="margin-top:2rem">
      <h3 class="empty__title">No projects match those filters.</h3>
      <p>Try a broader search term, or reset the filters to see the full catalogue.</p>
      <button class="btn btn--line" type="button" data-reset>Reset filters <span class="btn__icon"><?= icon('arrow-right') ?></span></button>
    </div>
  <?php else: ?>
    <div class="empty">
      <span class="eyebrow"><span class="eyebrow__dot"></span>In preparation</span>
      <h2 class="empty__title">Projects will be published here soon.</h2>
      <p>The catalogue is being assembled. In the meantime, <a href="<?= h(url('') . '#contact') ?>">get in touch</a> to discuss what you need.</p>
    </div>
  <?php endif; ?>
</div>

<section class="section section--tight">
  <div class="wrap">
    <div class="dual">
      <article class="cta-card cta-card--dark" data-reveal>
        <div>
          <span class="cta-card__eyebrow">Next step</span>
          <h2 class="cta-card__title">Have a project that needs a careful builder?</h2>
        </div>
        <a class="btn btn--solid cta-card__btn" href="<?= h(url('') . '#contact') ?>">Start a project <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
        <span class="cta-card__mark" aria-hidden="true">→</span>
      </article>
      <article class="cta-card cta-card--light" data-reveal>
        <div>
          <span class="cta-card__eyebrow">Background</span>
          <h2 class="cta-card__title">Two years of hands-on WordPress delivery.</h2>
        </div>
        <a class="btn btn--ink cta-card__btn" href="<?= h(url('') . '#about') ?>">More about me <span class="btn__icon"><?= icon('arrow-right') ?></span></a>
        <span class="cta-card__mark" aria-hidden="true">AM</span>
      </article>
    </div>
  </div>
</section>

<?php
$page['scripts'] = ['assets/js/work.js'];
require __DIR__ . '/templates/footer.php';
