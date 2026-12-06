<?php
declare(strict_types=1);

require_once __DIR__ . '/inc/bootstrap.php';
send_security_headers();

$site = site();
$profile = $site['profile'];
$featured = featured_projects(3);
$counts = category_counts();
$perCategory = (int) $site['settings']['per_category_home'];
$publicProjects = projects_public();

$beforeAfter = null;
foreach ($publicProjects as $candidate) {
    if (!empty($candidate['before']) && !empty($candidate['after']) && image_is_usable($candidate['before']) && image_is_usable($candidate['after'])) {
        $beforeAfter = $candidate;
        break;
    }
}

$marqueeItems = ['WordPress', 'WooCommerce', 'Elementor', 'WPBakery', 'Bricks Builder', 'Divi', 'WoodMart', 'Astra', 'Salient', 'Custom PHP', 'Core Web Vitals', 'Theme Customisation'];

$page = [
    'title' => $site['seo']['title'],
    'description' => $site['seo']['description'],
    'header_dark' => true,
    'nav' => '',
    'body_class' => 'page-home',
    'og_image' => $site['seo']['og_image'],
];

require __DIR__ . '/templates/head.php';
?>

<section class="hero" data-hero>
  <div class="wrap hero__grid">
    <div class="hero__copy">
      <p class="eyebrow hero-anim"><span class="eyebrow__dot"></span><?= h($profile['role']) ?> — <?= h((string) $profile['experience_years']) ?> years</p>

      <h1 class="hero__name">
        <span class="hero-anim"><?= h(explode(' ', $profile['name'])[0]) ?></span>
        <em class="hero-anim"><?= h(explode(' ', $profile['name'])[1] ?? '') ?></em>
      </h1>

      <p class="hero__tagline hero-anim">Building digital experiences <em>that work.</em></p>

      <p class="hero__intro hero-anim"><?= h($profile['intro']) ?></p>

      <dl class="hero__meta hero-anim">
        <?php foreach ($site['hero']['meta'] as $meta): ?>
          <div>
            <dt><?= h($meta['label']) ?></dt>
            <dd><?= h($meta['sub']) ?></dd>
          </div>
        <?php endforeach; ?>
      </dl>

      <div class="hero__actions hero-anim">
        <a class="btn btn--solid" href="#work">Explore my work <span class="btn__icon"><?= icon('arrow-down') ?></span></a>
        <a class="btn btn--ghost" href="#contact">Let's work together <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
        <?php if (image_is_usable($profile['cv'])): ?>
          <a class="btn btn--text" href="<?= h(media_url($profile['cv'])) ?>" download>Download my CV <span class="btn__icon"><?= icon('download') ?></span></a>
        <?php endif; ?>
      </div>
    </div>

    <figure class="hero__figure">
      <div class="rotator" aria-hidden="true">
        <svg class="rotator__ring" viewBox="0 0 120 120">
          <defs>
            <path id="rotatorPath" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
          </defs>
          <text>
            <textPath href="#rotatorPath" startOffset="2%" textLength="272" lengthAdjust="spacing">Available for freelance · WordPress developer ·</textPath>
          </text>
        </svg>
        <span class="rotator__core"><?= icon('arrow-down') ?></span>
      </div>
      <div class="hero__portrait hero-anim">
        <img src="<?= h(media_url($profile['portrait'])) ?>" alt="<?= h($profile['name']) ?>, <?= h($profile['role']) ?>" width="1296" height="1756" fetchpriority="high" decoding="async">
      </div>
      <span class="hero__side"><?= h($profile['role']) ?> · <?= h($profile['location']) ?></span>
    </figure>
  </div>
  <a class="scroll-cue" href="#work" aria-label="Scroll to selected work">
    <span class="scroll-cue__line" aria-hidden="true"></span>
    <span>Scroll</span>
  </a>
</section>

<div class="marquee" aria-hidden="true">
  <div class="marquee__track">
    <?php for ($n = 0; $n < 2; $n++): ?>
      <div class="marquee__group">
        <?php foreach ($marqueeItems as $item): ?>
          <span class="marquee__item"><?= h($item) ?></span>
        <?php endforeach; ?>
      </div>
    <?php endfor; ?>
  </div>
</div>

<section class="section" id="work">
  <div class="wrap">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>01 — Selected work</p>
        <span class="section-count"><?= h((string) count($publicProjects)) ?> projects · <?= h((string) count(array_filter($counts))) ?> disciplines</span>
      </div>
      <div class="section-head__row">
        <h2 class="display" data-reveal>A selection of <em>recent builds</em></h2>
        <p class="lead" data-reveal>Business websites, stores and platforms — WordPress builds and tailored front-ends, each one shaped around how the business actually works.</p>
      </div>
    </header>

    <?php if ($featured): ?>
      <div class="featured">
        <?php foreach ($featured as $i => $project): ?>
          <?php
          $layout = match ($i % 3) { 1 => 'flip', 2 => 'wide', default => 'standard' };
          $cover = project_cover($project);
          $scrollShot = !empty($project['scroll_image']) && image_is_usable($project['scroll_image']) ? media_url($project['scroll_image']) : '';
          $status = (string) ($project['status'] ?? 'live');
          ?>
          <article class="featured__item<?= $layout !== 'standard' ? ' featured__item--' . $layout : '' ?>" data-reveal>
            <div class="featured__grid">
              <div class="featured__visual">
                <a class="project-card__link" href="<?= h(project_url($project)) ?>" aria-label="View <?= h($project['title']) ?> case study">
                  <div class="frame<?= $scrollShot ? '' : ' frame--static' ?>" data-reveal-img>
                    <div class="frame__bar" aria-hidden="true">
                      <span class="frame__dots"><i></i><i></i><i></i></span>
                      <span class="frame__url"><?= h(url_host((string) ($project['url'] ?? ''))) ?></span>
                      <span class="frame__arrow">↗</span>
                    </div>
                    <div class="frame__viewport" <?= $scrollShot ? 'data-hover-scroll' : '' ?>>
                      <?php if ($cover): ?>
                        <img src="<?= h(media_url($cover)) ?>" alt="<?= h($project['title']) ?> — website preview"
                             loading="<?= $i === 0 ? 'eager' : 'lazy' ?>" decoding="async"
                             <?= $scrollShot ? 'data-scroll-src="' . h($scrollShot) . '"' : '' ?>>
                      <?php else: ?>
                        <div class="frame__placeholder">
                          <div class="ph-top"><span>Case study</span><span><?= h($project['year'] ?? '') ?></span></div>
                          <div>
                            <div class="ph-title"><?= h($project['title']) ?></div>
                            <p class="ph-note"><?= h(status_meta($status)['label']) ?></p>
                          </div>
                        </div>
                      <?php endif; ?>
                    </div>
                  </div>
                </a>
              </div>

              <div class="featured__body">
                <div class="featured__body-inner">
                  <span class="featured__index"><?= h(str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT)) ?></span>
                  <p class="featured__cat"><?= h(category_name((string) $project['category'])) ?></p>
                  <h3 class="featured__title"><a href="<?= h(project_url($project)) ?>"><?= h($project['title']) ?></a></h3>
                  <p class="featured__desc"><?= h(excerpt((string) ($project['summary'] ?? ''), 150)) ?></p>
                  <div class="featured__meta">
                    <span><?= h(platform_name((string) $project['platform'])) ?></span>
                    <?php if (project_year($project)): ?><span><?= h(project_year($project)) ?></span><?php endif; ?>
                    <?php if ($status !== 'live'): ?><span><?= h(status_meta($status)['label']) ?></span><?php endif; ?>
                  </div>
                </div>
                <a class="featured__link" href="<?= h(project_url($project)) ?>">View project <?= icon('arrow-ne') ?></a>
              </div>
            </div>
          </article>
        <?php endforeach; ?>
      </div>
    <?php else: ?>
      <div class="empty">
        <span class="eyebrow"><span class="eyebrow__dot"></span>In preparation</span>
        <h3 class="empty__title">Case studies are being prepared.</h3>
        <p>Selected WordPress builds will be published here shortly. In the meantime, the services and expertise below describe how I work.</p>
      </div>
    <?php endif; ?>
  </div>
</section>

<?php if ($counts): ?>
<section class="section section--tight" id="categories">
  <div class="wrap">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>02 — Browse by discipline</p>
        <span class="section-count"><?= h((string) count($publicProjects)) ?> projects</span>
      </div>
      <div class="section-head__row">
        <h2 class="display" data-reveal>Work, <em>organised</em> by industry</h2>
        <p class="lead" data-reveal>Different sectors ask different things of a website. Browse the builds by the business they serve.</p>
      </div>
    </header>

    <?php $activeCats = array_values(array_filter($site['categories'], fn ($c) => !empty($counts[$c['id']]))); ?>
    <div class="cat-browser" data-cat-browser>
      <div class="cat-tabs" role="tablist" aria-label="Project categories">
        <?php foreach ($activeCats as $index => $category): ?>
          <button class="cat-tab" role="tab" id="tab-<?= h($category['id']) ?>" aria-controls="panel-<?= h($category['id']) ?>" aria-selected="<?= $index === 0 ? 'true' : 'false' ?>" tabindex="<?= $index === 0 ? '0' : '-1' ?>">
            <?= h($category['name']) ?><span class="cat-tab__count"><?= h((string) $counts[$category['id']]) ?></span>
          </button>
        <?php endforeach; ?>
      </div>

      <?php foreach ($activeCats as $index => $category): ?>
        <?php $rows = projects_by_category($category['id'], $perCategory, true); ?>
        <div class="cat-panel" role="tabpanel" id="panel-<?= h($category['id']) ?>" aria-labelledby="tab-<?= h($category['id']) ?>" <?= $index === 0 ? '' : 'hidden' ?>>
          <div class="cat-panel__head">
            <p><?= h($category['blurb']) ?></p>
            <a class="link" href="<?= h(url('work/' . $category['id'])) ?>">View all <?= h($category['name']) ?> <?= icon('arrow-right') ?></a>
          </div>
          <div class="cat-grid">
            <?php foreach ($rows as $row): ?>
              <?php $p = $row; $eager = false; $showTags = true; require __DIR__ . '/templates/project-card.php'; ?>
            <?php endforeach; ?>
          </div>
          <div class="cat-panel__foot">
            <a class="btn btn--line" href="<?= h(url('work/' . $category['id'])) ?>">All <?= h((string) $counts[$category['id']]) ?> projects <span class="btn__icon"><?= icon('arrow-right') ?></span></a>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php if ($beforeAfter && $site['settings']['before_after_enabled']): ?>
<section class="section" id="redesigns">
  <div class="wrap">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>Redesigns</p>
        <span class="section-count">Before / after</span>
      </div>
      <div class="section-head__row">
        <h2 class="display" data-reveal>Same platform. <em>Better experience.</em></h2>
        <p class="lead" data-reveal>Drag the handle to compare the previous site with the rebuilt one.</p>
      </div>
    </header>

    <div class="before-after">
      <div class="compare" data-compare>
        <img src="<?= h(media_url($beforeAfter['before'])) ?>" alt="<?= h($beforeAfter['title']) ?> — before redesign" loading="lazy">
        <img class="compare__after" src="<?= h(media_url($beforeAfter['after'])) ?>" alt="<?= h($beforeAfter['title']) ?> — after redesign" loading="lazy">
        <div class="compare__labels"><span>Before</span><span>After</span></div>
        <div class="compare__handle" aria-hidden="true"></div>
        <input class="compare__range" type="range" min="0" max="100" value="50" step="1" aria-label="Reveal the redesigned version" data-compare-range>
      </div>
      <div class="ba-notes">
        <div class="ba-note"><span class="ba-note__label">Project</span><p><a href="<?= h(project_url($beforeAfter)) ?>"><?= h($beforeAfter['title']) ?></a> — <?= h(category_name((string) $beforeAfter['category'])) ?></p></div>
        <?php foreach (($beforeAfter['before_notes'] ?? []) as $note): ?>
          <div class="ba-note"><span class="ba-note__label">Improvement</span><p><?= h($note) ?></p></div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>
<?php endif; ?>

<section class="section s-dark" id="expertise">
  <div class="wrap expertise">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>03 — Expertise</p>
        <span class="section-count">Tools &amp; stack</span>
      </div>
    </header>
    <div class="expertise__grid">
      <div class="expertise__intro">
        <h2 class="display" data-reveal>The <em>WordPress</em> stack I build with</h2>
        <p class="lead" data-reveal>One platform, many ways to build. These are the builders, themes and tools I work in — labelled honestly by how often I use them.</p>
        <div class="legend" data-reveal>
          <span class="legend__item"><span class="legend__dot legend__dot--core"></span>Core</span>
          <span class="legend__item"><span class="legend__dot legend__dot--working"></span>Working</span>
          <span class="legend__item"><span class="legend__dot legend__dot--familiar"></span>Familiar</span>
        </div>
        <p class="expertise__foot" data-reveal>Levels describe depth of hands-on use, not a claim to know everything.</p>
      </div>

      <div class="skills" data-accordion>
        <?php foreach ($site['skill_groups'] as $gi => $group): ?>
          <div class="skill-row<?= $gi === 0 ? ' is-open' : '' ?>">
            <h3>
              <button class="skill-row__head" type="button" aria-expanded="<?= $gi === 0 ? 'true' : 'false' ?>" aria-controls="skills-<?= h($group['id']) ?>">
                <span class="skill-row__no"><?= h(str_pad((string) ($gi + 1), 2, '0', STR_PAD_LEFT)) ?></span>
                <span class="skill-row__title"><?= h($group['title']) ?></span>
                <span class="skill-row__count"><?= h((string) count($group['items'])) ?></span>
                <span class="skill-row__plus" aria-hidden="true"></span>
              </button>
            </h3>
            <div class="skill-row__body" id="skills-<?= h($group['id']) ?>">
              <div class="skill-row__inner">
                <?php if (!empty($group['note'])): ?><p class="skill-row__note"><?= h($group['note']) ?></p><?php endif; ?>
                <ul class="skill-list">
                  <?php foreach ($group['items'] as $item): ?>
                    <li class="skill skill--<?= h($item['level']) ?>" title="<?= h(ucfirst($item['level'])) ?> proficiency"><?= h($item['name']) ?></li>
                  <?php endforeach; ?>
                </ul>
              </div>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>

<section class="section" id="services">
  <div class="wrap">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>04 — Services</p>
        <span class="section-count"><?= h((string) count($site['services'])) ?> services</span>
      </div>
      <div class="section-head__row">
        <h2 class="display" data-reveal>What I can <em>build for you</em></h2>
        <p class="lead" data-reveal>From a first website to a stubborn WooCommerce problem — scoped clearly, delivered properly.</p>
      </div>
    </header>

    <div class="services__list">
      <?php foreach ($site['services'] as $si => $service): ?>
        <div class="service" data-reveal>
          <span class="service__no"><?= h(str_pad((string) ($si + 1), 2, '0', STR_PAD_LEFT)) ?></span>
          <h3 class="service__title"><?= h($service['title']) ?></h3>
          <p class="service__text"><?= h($service['text']) ?></p>
          <span class="service__arrow"><?= icon('arrow-ne') ?></span>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section s-bone" id="about">
  <div class="wrap about">
    <div class="about__grid">
      <div class="about__figure" data-reveal-img>
        <img src="<?= h(media_url($profile['portrait'])) ?>" alt="<?= h($profile['name']) ?>, <?= h($profile['role']) ?>" loading="lazy" width="1296" height="1756">
        <div class="about__caption"><span><?= h($profile['name']) ?></span><span><?= h($profile['role']) ?></span></div>
      </div>

      <div class="about__body">
        <p class="eyebrow" data-reveal><span class="eyebrow__dot"></span>05 — About</p>
        <h2 class="display" data-reveal>More than websites. <em>Digital experiences.</em></h2>
        <div class="prose" data-reveal>
          <?php foreach (preg_split('/\n\s*\n/', (string) $profile['about_body']) as $para): ?>
            <p><?= nl2br(h(trim($para))) ?></p>
          <?php endforeach; ?>
        </div>

        <dl class="about__facts" data-reveal>
          <?php foreach ($site['about']['facts'] as $fact): ?>
            <div class="about__fact">
              <dt><?= h($fact['label']) ?></dt>
              <dd><?= h($fact['detail']) ?></dd>
            </div>
          <?php endforeach; ?>
        </dl>

        <blockquote class="about__quote" data-reveal>“<?= h($site['about']['quote']) ?>”</blockquote>

        <div class="about__stats" data-reveal>
          <?php foreach ($site['about']['highlights'] as $stat): ?>
            <div class="about__stat"><strong><?= h($stat['value']) ?></strong><span><?= h($stat['label']) ?></span></div>
          <?php endforeach; ?>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="section s-beige" id="process">
  <div class="wrap">
    <header class="section-head">
      <div class="section-head__top">
        <p class="eyebrow"><span class="eyebrow__dot"></span>06 — Workflow</p>
        <span class="section-count">Five steps</span>
      </div>
      <div class="section-head__row">
        <h2 class="display" data-reveal>A calm, <em>deliberate</em> process</h2>
        <p class="lead" data-reveal>No mystery, no vanishing act — you know what is happening at each stage.</p>
      </div>
    </header>

    <div class="workflow">
      <?php foreach ($site['workflow'] as $step): ?>
        <div class="wf" data-wf>
          <span class="wf__no"><?= h($step['no']) ?></span>
          <h3 class="wf__title"><?= h($step['title']) ?></h3>
          <p class="wf__text"><?= h($step['text']) ?></p>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section section--tight" id="opportunities">
  <div class="wrap">
    <div class="dual">
      <article class="cta-card cta-card--dark" data-reveal>
        <div>
          <span class="cta-card__eyebrow"><?= h($site['cta']['business']['eyebrow']) ?></span>
          <h2 class="cta-card__title"><?= h($site['cta']['business']['title']) ?></h2>
          <p class="cta-card__text"><?= h($site['cta']['business']['text']) ?></p>
        </div>
        <a class="btn btn--solid cta-card__btn" href="#contact"><?= h($site['cta']['business']['button']) ?> <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
        <span class="cta-card__mark" aria-hidden="true">B</span>
      </article>

      <article class="cta-card cta-card--light" data-reveal>
        <div>
          <span class="cta-card__eyebrow"><?= h($site['cta']['recruiter']['eyebrow']) ?></span>
          <h2 class="cta-card__title"><?= h($site['cta']['recruiter']['title']) ?></h2>
          <p class="cta-card__text"><?= h($site['cta']['recruiter']['text']) ?></p>
        </div>
        <?php if (image_is_usable($profile['cv'])): ?>
          <a class="btn btn--ink cta-card__btn" href="<?= h(media_url($profile['cv'])) ?>" download><?= h($site['cta']['recruiter']['button']) ?> <span class="btn__icon"><?= icon('download') ?></span></a>
        <?php else: ?>
          <a class="btn btn--ink cta-card__btn" href="mailto:<?= h($profile['email']) ?>">Get in touch <span class="btn__icon"><?= icon('mail') ?></span></a>
        <?php endif; ?>
        <span class="cta-card__mark" aria-hidden="true">R</span>
      </article>
    </div>
  </div>
</section>

<section class="section s-dark" id="contact">
  <div class="wrap">
    <div class="contact__grid">
      <div class="contact__head">
        <p class="eyebrow" data-reveal><span class="eyebrow__dot"></span>07 — Contact</p>
        <h2 class="display" data-reveal><?= h($site['contact']['headline']) ?></h2>
        <p class="lead" data-reveal><?= h($site['contact']['intro']) ?></p>

        <div class="contact__lines" data-reveal>
          <a class="contact__line" href="<?= h($profile['whatsapp_url']) ?>" target="_blank" rel="noopener">
            <span><small>WhatsApp</small><strong><?= h($profile['whatsapp']) ?></strong></span>
            <?= icon('arrow-ne') ?>
          </a>
          <a class="contact__line" href="mailto:<?= h($profile['email']) ?>">
            <span><small>Email</small><strong><?= h($profile['email']) ?></strong></span>
            <?= icon('arrow-ne') ?>
          </a>
          <div class="contact__line">
            <span><small>Based in</small><strong><?= h($profile['location']) ?></strong></span>
            <?= icon('spark') ?>
          </div>
        </div>
      </div>

      <form class="contact-form" data-contact-form novalidate>
        <div class="form-alert" role="alert" data-form-alert></div>

        <div class="field">
          <label for="cf-name">Full name</label>
          <input id="cf-name" name="name" type="text" autocomplete="name" placeholder="Your name" required minlength="2" maxlength="80">
          <span class="field__error" data-error-for="name"></span>
        </div>

        <div class="field">
          <label for="cf-email">Email</label>
          <input id="cf-email" name="email" type="email" autocomplete="email" placeholder="you@company.com" required>
          <span class="field__error" data-error-for="email"></span>
        </div>

        <div class="field">
          <label for="cf-company">Company <span class="opt">(optional)</span></label>
          <input id="cf-company" name="company" type="text" autocomplete="organization" placeholder="Company or brand">
        </div>

        <div class="field">
          <label for="cf-type">Project type</label>
          <select id="cf-type" name="project_type">
            <option value="">Select one</option>
            <?php foreach (contact_types() as $type): ?>
              <option value="<?= h($type) ?>"><?= h($type) ?></option>
            <?php endforeach; ?>
          </select>
          <span class="field__arrow"><?= icon('chevron-down') ?></span>
        </div>

        <div class="field field--full">
          <label for="cf-budget">Budget range <span class="opt">(optional)</span></label>
          <select id="cf-budget" name="budget">
            <option value="">Select a range</option>
            <?php foreach (contact_budgets() as $budget): ?>
              <option value="<?= h($budget) ?>"><?= h($budget) ?></option>
            <?php endforeach; ?>
          </select>
          <span class="field__arrow"><?= icon('chevron-down') ?></span>
        </div>

        <div class="field field--full">
          <label for="cf-message">Project details</label>
          <textarea id="cf-message" name="message" rows="4" placeholder="What are you building, and what does success look like?" required minlength="15" maxlength="5000"></textarea>
          <span class="field__error" data-error-for="message"></span>
        </div>

        <div class="hp" aria-hidden="true">
          <label for="cf-website">Website</label>
          <input id="cf-website" name="website" type="text" tabindex="-1" autocomplete="off">
        </div>
        <input type="hidden" name="elapsed" value="0" data-elapsed>

        <div class="form-foot">
          <p class="form-note">Your details are only used to reply to this enquiry. No newsletters, no lists.</p>
          <button class="btn btn--solid" type="submit" data-submit>
            <span data-submit-label>Send message</span>
            <span class="spinner" aria-hidden="true"></span>
            <span class="btn__icon"><?= icon('arrow-ne') ?></span>
          </button>
        </div>

        <div class="form-success" data-form-success>
          <span class="form-success__icon"><?= icon('check') ?></span>
          <h3>Thank you — message received.</h3>
          <p>I read every enquiry myself and will reply within one business day. If it is urgent, WhatsApp is the fastest way to reach me.</p>
          <a class="btn btn--ghost" href="<?= h($profile['whatsapp_url']) ?>" target="_blank" rel="noopener">Message on WhatsApp <span class="btn__icon"><?= icon('arrow-ne') ?></span></a>
        </div>
      </form>
    </div>
  </div>
</section>

<?php require __DIR__ . '/templates/footer.php'; ?>
