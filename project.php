<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';
send_security_headers();

$project = project_find((string) ($_GET['p'] ?? ''));
if (!$project || empty($project['published'])) {
    require __DIR__ . '/404.php';
    exit;
}

$siteData = site();
$profile = $siteData['profile'];
$status = (string) ($project['status'] ?? 'live');
$statusInfo = status_meta($status);
$cover = project_cover($project);
$scrollShot = !empty($project['scroll_image']) && image_is_usable($project['scroll_image']) ? $project['scroll_image'] : '';
$category = category_by_id((string) $project['category']);
$tags = project_tags($project);
$nextP = next_project($project);
$liveUrl = $status === 'live' ? safe_url((string) ($project['url'] ?? '')) : '';
$gallery = array_values(array_filter($project['gallery'] ?? [], 'image_is_usable'));
$hasBeforeAfter = !empty($project['before']) && !empty($project['after']) && image_is_usable($project['before']) && image_is_usable($project['after']);

$absBase = rtrim($siteData['seo']['site_url'] ?: ((isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')), '/');
$absImage = $cover ? (preg_match('~^https?://~', $cover) ? $cover : $absBase . url($cover)) : $absBase . url($profile['portrait']);

$page = [
    'title' => $project['title'] . ' — ' . category_name((string) $project['category']) . ' Case Study | ' . $profile['name'],
    'description' => excerpt((string) ($project['summary'] ?? ''), 158),
    'header_dark' => false,
    'nav' => 'work',
    'body_class' => 'page-project',
    'og_type' => 'article',
    'og_image' => $cover ?: $profile['portrait'],
    'schema' => [
        '@context' => 'https://schema.org',
        '@type' => 'CreativeWork',
        'name' => $project['title'],
        'description' => $project['summary'] ?? '',
        'url' => $absBase . project_url($project),
        'image' => $absImage,
        'creator' => ['@type' => 'Person', 'name' => $profile['name'], 'jobTitle' => $profile['role']],
        'about' => category_name((string) $project['category']),
        'keywords' => implode(', ', $tags),
        'datePublished' => $project['created_at'] ?? '',
        'dateModified' => $project['updated_at'] ?? '',
    ],
];
require __DIR__ . '/templates/head.php';
?>

<article>
<section class="page-hero case-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb" data-reveal>
      <a href="<?= h(url('')) ?>">Home</a> <?= icon('chevron-right') ?>
      <a href="<?= h(url('work')) ?>">Work</a> <?= icon('chevron-right') ?>
      <?php if ($category): ?>
        <a href="<?= h(url('work/' . $category['id'])) ?>"><?= h($category['name']) ?></a> <?= icon('chevron-right') ?>
      <?php endif; ?>
      <span><?= h($project['title']) ?></span>
    </nav>

    <div class="page-hero__head" style="margin-top:1.2rem">
      <div>
        <p class="eyebrow" data-reveal><span class="eyebrow__dot"></span><?= h($category['name'] ?? 'Project') ?><?= $status !== 'live' ? ' · ' . h($statusInfo['label']) : '' ?></p>
        <h1 class="display page-hero__title case-hero__title" data-reveal><?= h($project['title']) ?></h1>
        <?php if (!empty($project['summary'])): ?>
          <p class="lead" style="margin-top:1.2rem" data-reveal><?= h($project['summary']) ?></p>
        <?php endif; ?>
      </div>
      <div class="page-hero__aside" style="justify-items:start">
        <?php if ($liveUrl): ?>
          <a class="btn btn--ink" href="<?= h($liveUrl) ?>" target="_blank" rel="noopener">Visit live website <span class="btn__icon"><?= icon('external') ?></span></a>
        <?php else: ?>
          <span class="status-badge status-badge--<?= h($statusInfo['tone']) ?>"><?= h($statusInfo['label']) ?></span>
          <?php if ($statusInfo['note']): ?><p class="small" style="max-width:32ch"><?= h($statusInfo['note']) ?></p><?php endif; ?>
        <?php endif; ?>
      </div>
    </div>

    <dl class="case-hero__meta">
      <div><dt>Category</dt><dd><?= h($category['name'] ?? '—') ?></dd></div>
      <div><dt>Platform</dt><dd><?= h(platform_name((string) $project['platform'])) ?></dd></div>
      <div><dt>Year</dt><dd><?= h(project_year($project) ?: '—') ?></dd></div>
      <div><dt>Status</dt><dd><?= h($statusInfo['label']) ?></dd></div>
    </dl>
  </div>

  <div class="wrap case-cover">
    <?php if ($liveUrl): ?><a class="project-card__link" href="<?= h($liveUrl) ?>" target="_blank" rel="noopener" aria-label="Open <?= h($project['title']) ?> in a new tab"><?php endif; ?>
    <div class="frame<?= $scrollShot ? '' : ' frame--static' ?>" data-reveal-img>
      <div class="frame__bar" aria-hidden="true">
        <span class="frame__dots"><i></i><i></i><i></i></span>
        <span class="frame__url"><?= h(url_host((string) ($project['url'] ?? ''))) ?: 'case study' ?></span>
        <span style="font-size:9px;color:rgba(36,37,34,.35)">↗</span>
      </div>
      <div class="frame__viewport" <?= $scrollShot ? 'data-hover-scroll' : '' ?>>
        <?php if ($cover): ?>
          <img src="<?= h(media_url($cover)) ?>" alt="<?= h($project['title']) ?> — website screenshot" fetchpriority="high" decoding="async"
               <?= $scrollShot ? 'data-scroll-src="' . h(media_url($scrollShot)) . '"' : '' ?>>
        <?php else: ?>
          <div class="frame__placeholder">
            <div class="ph-top"><span>Case study</span><span><?= h($project['year'] ?? '') ?></span></div>
            <div><div class="ph-title"><?= h($project['title']) ?></div><p class="ph-note"><?= h($statusInfo['label']) ?></p></div>
          </div>
        <?php endif; ?>
      </div>
    </div>
    <?php if ($liveUrl): ?></a><?php endif; ?>
  </div>
</section>

<section class="section">
  <div class="wrap case-body">
    <aside class="case-aside">
      <div class="case-aside__block">
        <span class="meta-label">Project</span>
        <p class="small" style="color:var(--ink)"><?= h($project['title']) ?></p>
        <p class="small"><?= h($category['name'] ?? '') ?></p>
      </div>
      <div class="case-aside__block">
        <span class="meta-label">Platform</span>
        <p class="small" style="color:var(--ink)"><?= h(platform_name((string) $project['platform'])) ?></p>
      </div>
      <?php if ($tags): ?>
        <div class="case-aside__block">
          <span class="meta-label">Technology<?= empty($project['tags_verified']) ? '' : ' · verified on site' ?></span>
          <div class="case-aside__tags">
            <?php foreach ($tags as $tag): ?><span class="tag"><?= h($tag) ?></span><?php endforeach; ?>
          </div>
        </div>
      <?php endif; ?>
      <?php if ($liveUrl): ?>
        <div class="case-aside__block">
          <span class="meta-label">Website</span>
          <a class="link" href="<?= h($liveUrl) ?>" target="_blank" rel="noopener"><?= h(url_host($liveUrl)) ?> <?= icon('external') ?></a>
        </div>
      <?php endif; ?>
      <div class="case-aside__block">
        <a class="btn btn--line" href="<?= h(url('') . '#contact') ?>">Discuss a similar project <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
      </div>
    </aside>

    <div class="case-content">
      <?php $sectionNo = 0; ?>
      <?php if (!empty($project['overview'])): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Overview</h2>
          <div class="prose"><?= nl2br(h((string) $project['overview'])) ?></div>
        </div>
      <?php endif; ?>

      <?php if (!empty($project['objectives'])): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Objectives</h2>
          <ul class="case-list">
            <?php foreach ($project['objectives'] as $item): ?><li><?= h($item) ?></li><?php endforeach; ?>
          </ul>
        </div>
      <?php endif; ?>

      <?php if (!empty($project['responsibilities'])): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> My responsibilities</h2>
          <ul class="case-list">
            <?php foreach ($project['responsibilities'] as $item): ?><li><?= h($item) ?></li><?php endforeach; ?>
          </ul>
        </div>
      <?php endif; ?>

      <?php if (!empty($project['features'])): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Main features</h2>
          <ul class="case-list">
            <?php foreach ($project['features'] as $item): ?><li><?= h($item) ?></li><?php endforeach; ?>
          </ul>
        </div>
      <?php endif; ?>

      <?php if (!empty($project['challenges']) || !empty($project['solutions'])): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Challenges &amp; solutions</h2>
          <div class="case-two">
            <?php if (!empty($project['challenges'])): ?>
              <div><h4>Challenges</h4><ul class="case-list">
                <?php foreach ($project['challenges'] as $item): ?><li><?= h($item) ?></li><?php endforeach; ?>
              </ul></div>
            <?php endif; ?>
            <?php if (!empty($project['solutions'])): ?>
              <div><h4>What I implemented</h4><ul class="case-list">
                <?php foreach ($project['solutions'] as $item): ?><li><?= h($item) ?></li><?php endforeach; ?>
              </ul></div>
            <?php endif; ?>
          </div>
        </div>
      <?php endif; ?>

      <?php if ($hasBeforeAfter): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Before &amp; after</h2>
          <div class="compare" data-compare>
            <img src="<?= h(media_url($project['before'])) ?>" alt="<?= h($project['title']) ?> before redesign" loading="lazy">
            <img class="compare__after" src="<?= h(media_url($project['after'])) ?>" alt="<?= h($project['title']) ?> after redesign" loading="lazy">
            <div class="compare__labels"><span>Before</span><span>After</span></div>
            <div class="compare__handle" aria-hidden="true"></div>
            <input class="compare__range" type="range" min="0" max="100" value="50" step="1" aria-label="Compare before and after" data-compare-range>
          </div>
          <?php if (!empty($project['before_notes'])): ?>
            <div class="ba-notes" style="margin-top:1.5rem">
              <?php foreach ($project['before_notes'] as $note): ?>
                <div class="ba-note"><span class="ba-note__label">Improvement</span><p><?= h($note) ?></p></div>
              <?php endforeach; ?>
            </div>
          <?php endif; ?>
        </div>
      <?php endif; ?>

      <?php if ($gallery): ?>
        <div class="case-section">
          <h2 class="case-section__title"><span class="case-section__no"><?= h(str_pad((string) ++$sectionNo, 2, '0', STR_PAD_LEFT)) ?></span> Gallery</h2>
          <div class="gallery">
            <?php foreach ($gallery as $i => $image): ?>
              <a class="gallery__item<?= count($gallery) % 2 === 1 && $i === 0 ? ' gallery__item--wide' : '' ?>" href="<?= h(media_url($image)) ?>" data-lightbox="<?= h($project['title']) ?> — screen <?= $i + 1 ?>">
                <img src="<?= h(media_url($image)) ?>" alt="<?= h($project['title']) ?> — additional screen <?= $i + 1 ?>" loading="lazy">
              </a>
            <?php endforeach; ?>
          </div>
        </div>
      <?php endif; ?>
    </div>
  </div>
</section>
</article>

<?php if ($nextP): ?>
<section class="section section--tight" style="padding-top:0">
  <div class="wrap">
    <a class="next-project" href="<?= h(project_url($nextP)) ?>">
      <div>
        <span class="next-project__label">Next project</span>
        <h2 class="next-project__title"><?= h($nextP['title']) ?></h2>
        <p class="small" style="margin:0.4rem 0 0"><?= h(category_name((string) $nextP['category'])) ?></p>
      </div>
      <span class="next-project__arrow"><?= icon('arrow-ne') ?></span>
    </a>
  </div>
</section>
<?php endif; ?>

<?php require __DIR__ . '/templates/footer.php'; ?>
