---
title: Administration
description: Administration des rendez-vous AMMA
hide:
  - navigation
  - toc
---

# Administration AMMA

<div id="amma-admin-app" class="amma-admin">
  <section class="amma-admin-login" data-admin-view="login">
    <form id="amma-admin-login-form">
      <h2>Connexion</h2>

      <label for="amma-admin-email">Adresse e-mail</label>
      <input id="amma-admin-email" name="email" type="email" autocomplete="email" required>

      <label for="amma-admin-password">Mot de passe</label>
      <input
        id="amma-admin-password"
        name="password"
        type="password"
        autocomplete="current-password"
        required
      >

      <button type="submit" class="amma-primary">Se connecter</button>
      <p id="amma-admin-login-message" class="amma-form-message" aria-live="polite"></p>
    </form>
  </section>

  <section class="amma-admin-dashboard" data-admin-view="dashboard" hidden>
    <div class="amma-admin-toolbar">
      <div>
        <p class="amma-admin-kicker">Connecté</p>
        <p id="amma-admin-user" class="amma-admin-user"></p>
      </div>
      <a class="amma-primary amma-admin-manage-link" href="sessions/">Gérer les sessions</a>
    </div>

    <section class="amma-admin-panel" aria-labelledby="amma-admin-session-picker-title">
      <div class="amma-admin-section-header">
        <div>
          <p class="amma-admin-kicker">Étape 1</p>
          <h2 id="amma-admin-session-picker-title">Choisir une session</h2>
        </div>
      </div>

      <div id="amma-admin-session-picker" class="amma-admin-session-picker"></div>
      <p id="amma-admin-picker-message" class="amma-form-message" aria-live="polite"></p>
    </section>

    <div id="amma-admin-summary" class="amma-admin-summary" hidden></div>

    <section id="amma-admin-reservations-panel" class="amma-admin-panel" aria-labelledby="amma-admin-reservations-title" hidden>
      <div class="amma-admin-section-header">
        <div>
          <p class="amma-admin-kicker">Étape 2</p>
          <h2 id="amma-admin-reservations-title">Rendez-vous</h2>
          <p id="amma-admin-selected-session" class="amma-admin-selected-session"></p>
        </div>
      </div>

      <div id="amma-admin-message" class="amma-form-message" aria-live="polite"></div>
      <div id="amma-admin-table" class="amma-admin-table"></div>
    </section>
  </section>
</div>

<dialog id="amma-admin-booking-dialog" class="amma-dialog">
  <form id="amma-admin-booking-form" method="dialog">
    <button type="button" class="amma-dialog-close" data-admin-booking-close aria-label="Fermer">×</button>

    <h2 id="amma-admin-booking-dialog-title">Ajouter un rendez-vous</h2>

    <input name="booking_id" type="hidden">

    <label for="amma-admin-booking-slot">Créneau</label>
    <select id="amma-admin-booking-slot" name="slot_id" required></select>

    <label for="amma-admin-booking-firstname">Prénom</label>
    <input id="amma-admin-booking-firstname" name="firstname" autocomplete="given-name" required>

    <label for="amma-admin-booking-lastname">Nom</label>
    <input id="amma-admin-booking-lastname" name="lastname" autocomplete="family-name" required>

    <label for="amma-admin-booking-email">Adresse e-mail Inria</label>
    <input
      id="amma-admin-booking-email"
      name="email"
      type="email"
      autocomplete="email"
      placeholder="prenom.nom@inria.fr"
      required
    >

    <label class="amma-admin-checkbox">
      <input name="send_email" type="checkbox" checked>
      <span>Envoyer la confirmation par e-mail</span>
    </label>

    <div class="amma-dialog-actions">
      <button type="button" class="amma-secondary" data-admin-booking-close>Fermer</button>
      <button type="submit" class="amma-primary">Enregistrer</button>
    </div>

    <p id="amma-admin-booking-message" class="amma-form-message" aria-live="polite"></p>
  </form>
</dialog>
