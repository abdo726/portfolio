<?php
declare(strict_types=1);

require __DIR__ . '/inc/bootstrap.php';
send_security_headers();

$authed = is_admin();
$configured = admin_configured();
$profile = site()['profile'];
$user = admin_username();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="app-base" content="<?= h(app_base()) ?>">
  <title><?= $authed ? 'Portfolio console' : 'Sign in' ?> — <?= h($profile['name']) ?></title>
  <link rel="icon" href="<?= h(url('assets/img/favicon.svg')) ?>" type="image/svg+xml">
  <link rel="preload" href="<?= h(asset('assets/fonts/manrope-latin-var.woff2')) ?>" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="<?= h(asset('assets/fonts/playfair-latin-var.woff2')) ?>" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="<?= h(asset('assets/css/fonts.css')) ?>">
  <link rel="stylesheet" href="<?= h(asset('assets/css/admin.css')) ?>">
</head>
<body class="a-body" data-authed="<?= $authed ? '1' : '0' ?>">

<?php if (!$authed): ?>
  <main class="auth">
    <div class="auth__panel">
      <div class="auth__brand">
        <span class="auth__mark" aria-hidden="true"><?= h(initials($profile['name'])) ?></span>
        <span>
          <strong><?= h($profile['name']) ?></strong>
          <em>Portfolio console</em>
        </span>
      </div>

      <?php if (!$configured): ?>
        <h1 class="auth__title">Set up your console</h1>
        <p class="auth__intro">This is the first visit, so choose the sign-in details for the dashboard. Store them somewhere safe — they are not emailed to you.</p>
        <form class="auth__form" data-auth-form="setup" novalidate>
          <label class="f">
            <span>Username</span>
            <input type="text" name="username" autocomplete="username" required minlength="3" value="<?= h($user) ?>">
          </label>
          <label class="f">
            <span>Password <em>at least 10 characters</em></span>
            <input type="password" name="password" autocomplete="new-password" required minlength="10">
          </label>
          <label class="f">
            <span>Confirm password</span>
            <input type="password" name="confirm" autocomplete="new-password" required minlength="10">
          </label>
          <p class="auth__error" data-auth-error hidden></p>
          <button class="btn btn--ink" type="submit">Create console access</button>
        </form>
      <?php else: ?>
        <h1 class="auth__title">Welcome back</h1>
        <p class="auth__intro">Sign in to manage projects, content and enquiries.</p>
        <form class="auth__form" data-auth-form="login" novalidate>
          <label class="f">
            <span>Username</span>
            <input type="text" name="username" autocomplete="username" required>
          </label>
          <label class="f">
            <span>Password</span>
            <input type="password" name="password" autocomplete="current-password" required>
          </label>
          <p class="auth__error" data-auth-error hidden></p>
          <button class="btn btn--ink" type="submit">Sign in</button>
        </form>
      <?php endif; ?>

      <a class="auth__back" href="<?= h(url('')) ?>">← Back to the portfolio</a>
    </div>
  </main>

<?php else: ?>
  <div class="app" data-app>
    <aside class="side" data-side>
      <div class="side__top">
        <a class="side__brand" href="<?= h(url('')) ?>" target="_blank" rel="noopener">
          <span class="side__mark"><?= h(initials($profile['name'])) ?></span>
          <span>
            <strong>Console</strong>
            <em><?= h($profile['name']) ?></em>
          </span>
        </a>
        <button class="side__close" type="button" data-side-close aria-label="Close menu"></button>
      </div>

      <nav class="side__nav" aria-label="Console">
        <p class="side__group">Workspace</p>
        <a href="#overview" data-nav>Overview</a>
        <a href="#projects" data-nav>Projects <span class="side__count" data-count-projects></span></a>
        <a href="#messages" data-nav>Messages <span class="side__count side__count--alert" data-count-unread hidden></span></a>

        <p class="side__group">Site content</p>
        <a href="#content/profile" data-nav>Profile</a>
        <a href="#content/hero" data-nav>Hero</a>
        <a href="#content/about" data-nav>About</a>
        <a href="#content/services" data-nav>Services</a>
        <a href="#content/expertise" data-nav>Expertise</a>
        <a href="#content/workflow" data-nav>Workflow</a>
        <a href="#content/cta" data-nav>Calls to action</a>
        <a href="#content/categories" data-nav>Categories &amp; platforms</a>

        <p class="side__group">Settings</p>
        <a href="#content/contact" data-nav>Contact form</a>
        <a href="#content/seo" data-nav>SEO</a>
        <a href="#content/email" data-nav>Email delivery</a>
        <a href="#content/settings" data-nav>Site settings</a>
        <a href="#account" data-nav>Account &amp; security</a>
      </nav>

      <div class="side__foot">
        <a class="side__site" href="<?= h(url('')) ?>" target="_blank" rel="noopener">View portfolio ↗</a>
        <button class="side__out" type="button" data-logout>Sign out</button>
      </div>
    </aside>

    <div class="app__main">
      <header class="topbar">
        <button class="topbar__burger" type="button" data-side-open aria-label="Open menu"><span></span><span></span></button>
        <div class="topbar__title">
          <p class="topbar__kicker" data-view-kicker>Workspace</p>
          <h1 data-view-title>Overview</h1>
        </div>
        <div class="topbar__actions" data-view-actions></div>
        <span class="topbar__save" data-save-state hidden></span>
      </header>

      <main class="view" data-view aria-live="polite"></main>
    </div>
  </div>

  <div class="drawer" data-drawer hidden>
    <div class="drawer__scrim" data-drawer-close></div>
    <section class="drawer__panel" role="dialog" aria-modal="true" aria-label="Project editor">
      <header class="drawer__head">
        <div>
          <p class="drawer__kicker" data-drawer-kicker>Project</p>
          <h2 data-drawer-title>Edit project</h2>
        </div>
        <div class="drawer__head-actions">
          <button class="btn btn--ghost btn--sm" type="button" data-drawer-close>Close</button>
        </div>
      </header>
      <div class="drawer__body" data-drawer-body></div>
    </section>
  </div>

  <div class="modal" data-modal hidden>
    <div class="modal__scrim" data-modal-close></div>
    <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h2 class="modal__title" id="modal-title" data-modal-title>Confirm</h2>
      <div class="modal__body" data-modal-body></div>
      <div class="modal__actions">
        <button class="btn btn--ghost" type="button" data-modal-cancel>Cancel</button>
        <button class="btn btn--ink" type="button" data-modal-confirm>Confirm</button>
      </div>
    </div>
  </div>

  <div class="toasts" data-toasts aria-live="polite"></div>

<?php endif; ?>

<script src="<?= h(asset('assets/js/admin.js')) ?>" defer></script>
</body>
</html>
