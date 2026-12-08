/*
 * Administration AMMA — front statique + Supabase Auth
 *
 * La page /admin/ ne donne accès aux données nominatives qu'aux utilisateurs
 * authentifiés dont l'e-mail est présent dans public.amma_admins.
 */

const AMMA_ADMIN_SUPABASE_URL = "https://muzyvmdswsccrvntgann.supabase.co";
const AMMA_ADMIN_SUPABASE_ANON_KEY = "sb_publishable_ZqKhjZqSUBDygROcyc0EHw_ZRDDQIRQ";

const adminApp = document.getElementById("amma-admin-app");

let adminSupabaseClient = null;
let adminSessions = [];
let adminReservations = [];
let selectedAdminSessionDate = null;

if (adminApp) {
  initAmmaAdmin();
}

async function initAmmaAdmin() {
  await loadAdminSupabaseLibrary();
  adminSupabaseClient = window.supabase.createClient(
    AMMA_ADMIN_SUPABASE_URL,
    AMMA_ADMIN_SUPABASE_ANON_KEY
  );

  bindAdminEvents();

  const { data } = await adminSupabaseClient.auth.getSession();
  if (data.session) {
    try {
      await showAuthenticatedAdminView(data.session.user.email);
    } catch (error) {
      console.error(error);
      await adminSupabaseClient.auth.signOut();
      showLogin("Connexion impossible ou accès admin non autorisé.");
    }
  } else {
    showLogin();
  }
}

function bindAdminEvents() {
  document
    .getElementById("amma-admin-login-form")
    ?.addEventListener("submit", handleAdminLogin);
  document
    .getElementById("amma-admin-create-session-form")
    ?.addEventListener("submit", handleCreateSession);
  document
    .getElementById("amma-admin-sessions-table")
    ?.addEventListener("click", handleSessionAction);
  document
    .getElementById("amma-admin-session-picker")
    ?.addEventListener("click", handleAdminSessionSelection);
  document
    .getElementById("amma-admin-table")
    ?.addEventListener("click", handleAdminBookingAction);
  document
    .getElementById("amma-admin-booking-form")
    ?.addEventListener("submit", handleAdminBookingSave);
  document.querySelectorAll("[data-admin-booking-close]").forEach((button) => {
    button.addEventListener("click", closeAdminBookingDialog);
  });
}

function loadAdminSupabaseLibrary() {
  if (window.loadAmmaSupabaseLibrary) {
    return window.loadAmmaSupabaseLibrary();
  }

  return new Promise((resolve, reject) => {
    if (window.supabase) {
      resolve();
      return;
    }

    const existingScript = document.querySelector("script[data-amma-supabase]");
    if (existingScript) {
      existingScript.addEventListener("load", resolve, { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Impossible de charger Supabase.")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.dataset.ammaSupabase = "true";
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Impossible de charger Supabase."));
    document.head.appendChild(script);
  });
}

async function handleAdminLogin(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const message = document.getElementById("amma-admin-login-message");
  const button = form.querySelector("button[type='submit']");

  message.textContent = "Connexion…";
  button.disabled = true;

  try {
    const { data, error } = await adminSupabaseClient.auth.signInWithPassword({
      email: form.email.value.trim().toLowerCase(),
      password: form.password.value,
    });

    if (error) throw error;
    await showAuthenticatedAdminView(data.user.email);
    window.refreshAmmaHeaderActions?.();
    form.reset();
  } catch (error) {
    console.error(error);
    message.textContent = "Connexion impossible ou accès admin non autorisé.";
  } finally {
    button.disabled = false;
  }
}

async function showAuthenticatedAdminView(email) {
  await ensureAdminAccess();

  const page = getAdminPage();

  hideAdminViews();
  const view = document.querySelector(`[data-admin-view='${page}']`);
  if (view) view.hidden = false;

  const user = document.getElementById("amma-admin-user");
  if (user) user.textContent = email || "";

  if (page === "dashboard") {
    await loadDashboardData();
  }

  if (page === "sessions") {
    await loadSessionsAdminData();
  }
}

async function ensureAdminAccess() {
  const { data, error } = await adminSupabaseClient.rpc("is_amma_admin");
  if (error) throw error;
  if (!data) throw new Error("admin_access_required");
}

function showLogin(message = "") {
  hideAdminViews();
  document.querySelector("[data-admin-view='login']").hidden = false;
  setAdminText("amma-admin-login-message", message);
  setAdminText("amma-admin-user", "");
  setAdminHtml("amma-admin-session-picker", "");
  setAdminText("amma-admin-picker-message", "");
  setAdminHtml("amma-admin-summary", "");
  setAdminHtml("amma-admin-sessions-table", "");
  setAdminText("amma-admin-session-message", "");
  setAdminHtml("amma-admin-table", "");
  setAdminText("amma-admin-message", "");
}

function hideAdminViews() {
  document.querySelectorAll("[data-admin-view]").forEach((view) => {
    view.hidden = true;
  });
}

function setAdminText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function setAdminHtml(id, value) {
  const element = document.getElementById(id);
  if (element) element.innerHTML = value;
}

function getAdminPage() {
  return adminApp.dataset.adminPage || "dashboard";
}

async function refreshAdminCurrentPage() {
  if (getAdminPage() === "sessions") {
    await loadSessionsAdminData();
    return;
  }

  await loadDashboardData();
}

async function loadDashboardData() {
  const reservationMessage = document.getElementById("amma-admin-message");

  setAdminText("amma-admin-picker-message", "Chargement des sessions…");
  setAdminText("amma-admin-message", "");

  try {
    adminSessions = await loadAdminSessions();
    adminReservations = [];

    renderAdminSessionPicker(adminSessions);

    if (
      selectedAdminSessionDate &&
      adminSessions.some((session) => session.session_date === selectedAdminSessionDate)
    ) {
      adminReservations = await loadAdminReservations(selectedAdminSessionDate);
      renderSelectedAdminSession(selectedAdminSessionDate);
    } else {
      selectedAdminSessionDate = null;
      hideSelectedAdminSession();
    }

    setAdminText("amma-admin-picker-message", "");
    if (reservationMessage) reservationMessage.textContent = "";
  } catch (error) {
    console.error(error);
    setAdminText("amma-admin-picker-message", getAdminErrorMessage(error));
  }
}

async function loadSessionsAdminData() {
  const message = document.getElementById("amma-admin-session-message");

  setAdminText("amma-admin-session-message", "Chargement des créneaux…");

  try {
    const sessions = await loadAdminSessions();
    renderSessionTable(sessions);
    if (message) message.textContent = "";
  } catch (error) {
    console.error(error);
    setAdminText("amma-admin-session-message", getAdminErrorMessage(error));
  }
}

async function loadAdminSessions() {
  const { data, error } = await adminSupabaseClient.rpc("admin_list_amma_sessions");
  if (error) throw error;
  return data || [];
}

async function loadAdminReservations(sessionDate) {
  const { data, error } = await adminSupabaseClient.rpc("admin_list_amma_reservations", {
    p_session_date: sessionDate,
  });
  if (error) throw error;
  return data || [];
}

async function handleCreateSession(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const message = document.getElementById("amma-admin-session-message");
  const button = form.querySelector("button[type='submit']");

  message.textContent = "Création de la session…";
  button.disabled = true;

  try {
    const { error } = await adminSupabaseClient.rpc("admin_create_amma_session", {
      p_session_date: form.session_date.value,
      p_visible: form.visible.checked,
    });

    if (error) throw error;

    form.reset();
    message.textContent = "Session créée.";
    await refreshAdminCurrentPage();
  } catch (error) {
    console.error(error);
    message.textContent = getAdminErrorMessage(error);
  } finally {
    button.disabled = false;
  }
}

async function handleSessionAction(event) {
  const button = event.target.closest("[data-session-action]");
  if (!button) return;

  const row = button.closest("[data-session-date]");
  if (!row) return;

  const currentDate = row.dataset.sessionDate;
  const newDate = row.querySelector("[data-session-date-input]").value;
  const visible = row.querySelector("[data-session-visible]").checked;
  const action = button.dataset.sessionAction;

  if (action === "update") {
    await updateSession(button, currentDate, newDate, visible);
  }

  if (action === "delete") {
    await deleteSession(button, currentDate);
  }
}

async function updateSession(button, currentDate, newDate, visible) {
  const message = document.getElementById("amma-admin-session-message");

  message.textContent = "Mise à jour de la session…";
  button.disabled = true;

  try {
    const { error } = await adminSupabaseClient.rpc("admin_update_amma_session", {
      p_current_session_date: currentDate,
      p_new_session_date: newDate,
      p_visible: visible,
    });

    if (error) throw error;

    message.textContent = "Session mise à jour.";
    await refreshAdminCurrentPage();
  } catch (error) {
    console.error(error);
    message.textContent = getAdminErrorMessage(error);
  } finally {
    button.disabled = false;
  }
}

async function deleteSession(button, sessionDate) {
  const message = document.getElementById("amma-admin-session-message");
  const confirmed = window.confirm(
    "Supprimer cette session ? Cette action supprimera ses créneaux si aucune réservation n'existe."
  );

  if (!confirmed) return;

  message.textContent = "Suppression de la session…";
  button.disabled = true;

  try {
    const { error } = await adminSupabaseClient.rpc("admin_delete_amma_session", {
      p_session_date: sessionDate,
    });

    if (error) throw error;

    message.textContent = "Session supprimée.";
    await refreshAdminCurrentPage();
  } catch (error) {
    console.error(error);
    message.textContent = getAdminErrorMessage(error);
  } finally {
    button.disabled = false;
  }
}

function renderAdminSummary(session, reservations) {
  const total = reservations.length;
  const booked = reservations.filter((row) => row.booked).length;
  const free = total - booked;
  const pending = Number(session?.pending_requests || 0);

  document.getElementById("amma-admin-summary").innerHTML = `
    <div class="amma-admin-stat">
      <span>${total}</span>
      <strong>Créneaux</strong>
    </div>
    <div class="amma-admin-stat">
      <span>${booked}</span>
      <strong>Réservés</strong>
    </div>
    <div class="amma-admin-stat">
      <span>${free}</span>
      <strong>Libres</strong>
    </div>
    <div class="amma-admin-stat">
      <span>${pending}</span>
      <strong>Demandes en attente</strong>
    </div>
  `;
}

function renderAdminSessionPicker(sessions) {
  const picker = document.getElementById("amma-admin-session-picker");
  if (!picker) return;

  if (!sessions.length) {
    picker.innerHTML = '<p class="amma-admin-empty">Aucune session trouvée.</p>';
    return;
  }

  const today = getAdminLocalIsoDate();
  const currentSessions = sessions.filter((session) => session.session_date >= today);
  const pastSessions = sessions
    .filter((session) => session.session_date < today)
    .sort((a, b) => b.session_date.localeCompare(a.session_date));
  const selectedSessionIsPast = pastSessions.some(
    (session) => session.session_date === selectedAdminSessionDate
  );

  picker.innerHTML = `
    <div class="amma-admin-session-group">
      ${currentSessions.length
        ? renderAdminSessionCards(currentSessions)
        : '<p class="amma-admin-empty">Aucune session à venir.</p>'}
    </div>
    ${pastSessions.length
      ? `
        <details class="amma-admin-history" ${selectedSessionIsPast ? "open" : ""}>
          <summary>Historique des sessions (${pastSessions.length})</summary>
          <div class="amma-admin-session-group">
            ${renderAdminSessionCards(pastSessions)}
          </div>
        </details>
      `
      : ""}
  `;
}

function renderAdminSessionCards(sessions) {
  return sessions
    .map((session) => {
      const selected = session.session_date === selectedAdminSessionDate;
      return `
        <button
          type="button"
          class="amma-admin-session-card${selected ? " is-selected" : ""}"
          data-admin-session-select="${escapeAdminHtml(session.session_date)}"
          aria-pressed="${selected ? "true" : "false"}"
        >
          <strong>${escapeAdminHtml(formatAdminDate(session.session_date))}</strong>
          <span>${escapeAdminHtml(String(session.booked_count || 0))} / ${escapeAdminHtml(String(session.slots_count || 0))} réservés</span>
          ${Number(session.pending_requests || 0) > 0
            ? `<span>${escapeAdminHtml(String(session.pending_requests))} demande(s) en attente</span>`
            : ""}
          ${session.visible ? "" : '<span class="amma-admin-session-hidden">Session masquée</span>'}
        </button>
      `;
    })
    .join("");
}

function getAdminLocalIsoDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function handleAdminSessionSelection(event) {
  const button = event.target.closest("[data-admin-session-select]");
  if (!button) return;

  selectedAdminSessionDate = button.dataset.adminSessionSelect;
  const requestedSessionDate = selectedAdminSessionDate;
  renderAdminSessionPicker(adminSessions);
  hideSelectedAdminSession();
  setAdminText("amma-admin-picker-message", "Chargement des rendez-vous…");

  try {
    const reservations = await loadAdminReservations(requestedSessionDate);
    if (selectedAdminSessionDate !== requestedSessionDate) return;
    adminReservations = reservations;
    renderSelectedAdminSession(requestedSessionDate);
    setAdminText("amma-admin-picker-message", "");
  } catch (error) {
    console.error(error);
    setAdminText("amma-admin-picker-message", getAdminErrorMessage(error));
  }
}

function renderSelectedAdminSession(sessionDate) {
  const session = adminSessions.find((item) => item.session_date === sessionDate);
  const rows = adminReservations.filter((row) => row.session_date === sessionDate);
  const summary = document.getElementById("amma-admin-summary");
  const panel = document.getElementById("amma-admin-reservations-panel");

  if (!session) {
    hideSelectedAdminSession();
    return;
  }

  if (summary) summary.hidden = false;
  if (panel) panel.hidden = false;
  setAdminText("amma-admin-selected-session", formatAdminDate(sessionDate));
  renderAdminSummary(session, rows);
  renderAdminTable(rows);
}

function hideSelectedAdminSession() {
  const summary = document.getElementById("amma-admin-summary");
  const panel = document.getElementById("amma-admin-reservations-panel");
  if (summary) summary.hidden = true;
  if (panel) panel.hidden = true;
  setAdminHtml("amma-admin-summary", "");
  setAdminHtml("amma-admin-table", "");
  setAdminText("amma-admin-selected-session", "");
}

function renderSessionTable(sessions) {
  const table = document.getElementById("amma-admin-sessions-table");

  if (!sessions.length) {
    table.innerHTML = '<p class="amma-admin-empty">Aucune session trouvée.</p>';
    return;
  }

  table.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Visible</th>
          <th>Créneaux</th>
          <th>Réservés</th>
          <th>Demandes</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${sessions.map(renderSessionRow).join("")}
      </tbody>
    </table>
  `;
}

function renderSessionRow(session) {
  return `
    <tr data-session-date="${escapeAdminHtml(session.session_date)}">
      <td>
        <input
          class="amma-admin-date-input"
          data-session-date-input
          type="date"
          value="${escapeAdminHtml(session.session_date)}"
        >
      </td>
      <td>
        <label class="amma-admin-checkbox">
          <input data-session-visible type="checkbox" ${session.visible ? "checked" : ""}>
          <span>${session.visible ? "Oui" : "Non"}</span>
        </label>
      </td>
      <td>${escapeAdminHtml(String(session.slots_count || 0))}</td>
      <td>${escapeAdminHtml(String(session.booked_count || 0))}</td>
      <td>${escapeAdminHtml(String(session.pending_requests || 0))}</td>
      <td>
        <div class="amma-admin-row-actions">
          <button type="button" class="amma-secondary" data-session-action="update">Enregistrer</button>
          <button type="button" class="amma-secondary" data-session-action="delete">Supprimer</button>
        </div>
      </td>
    </tr>
  `;
}

function renderAdminTable(rows) {
  const table = document.getElementById("amma-admin-table");

  if (!rows.length) {
    table.innerHTML = '<p class="amma-admin-empty">Aucun créneau trouvé.</p>';
    return;
  }

  table.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Horaire</th>
          <th>Statut</th>
          <th>Participant</th>
          <th>E-mail</th>
          <th>Demandes</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(renderAdminRow).join("")}
      </tbody>
    </table>
  `;
}

function renderAdminRow(row) {
  const participant = [row.firstname, row.lastname].filter(Boolean).join(" ");

  return `
    <tr data-admin-slot-id="${escapeAdminHtml(String(row.slot_id))}">
      <td>${escapeAdminHtml(shortAdminTime(row.start_time))} - ${escapeAdminHtml(shortAdminTime(row.end_time))}</td>
      <td>
        <span class="amma-admin-status ${row.booked ? "is-booked" : "is-free"}">
          ${row.booked ? "Réservé" : "Libre"}
        </span>
      </td>
      <td>${escapeAdminHtml(participant || "-")}</td>
      <td>${escapeAdminHtml(row.email || "-")}</td>
      <td>${escapeAdminHtml(String(row.pending_requests || 0))}</td>
      <td>
        <div class="amma-admin-row-actions">
          <button type="button" class="amma-secondary" data-admin-booking-action="${row.booked ? "edit" : "add"}">
            ${row.booked ? "Modifier" : "Ajouter"}
          </button>
          ${row.booked
            ? '<button type="button" class="amma-secondary amma-admin-danger" data-admin-booking-action="cancel">Annuler le RDV</button>'
            : ""}
        </div>
      </td>
    </tr>
  `;
}

function handleAdminBookingAction(event) {
  const button = event.target.closest("[data-admin-booking-action]");
  if (!button) return;

  const rowElement = button.closest("[data-admin-slot-id]");
  const row = adminReservations.find(
    (item) => String(item.slot_id) === rowElement?.dataset.adminSlotId
  );
  if (!row) return;

  if (button.dataset.adminBookingAction === "cancel") {
    cancelAdminBooking(row, button);
    return;
  }

  openAdminBookingDialog(row);
}

function openAdminBookingDialog(row) {
  const dialog = document.getElementById("amma-admin-booking-dialog");
  const form = document.getElementById("amma-admin-booking-form");
  const selectedRows = adminReservations.filter(
    (item) => item.session_date === selectedAdminSessionDate
  );

  form.reset();
  form.booking_id.value = row.booking_id || "";
  form.firstname.value = row.firstname || "";
  form.lastname.value = row.lastname || "";
  form.email.value = row.email || "";
  form.send_email.checked = true;
  form.slot_id.innerHTML = selectedRows
    .map((slot) => {
      const isCurrentBooking = slot.booking_id === row.booking_id && row.booking_id;
      const unavailable = slot.booked && !isCurrentBooking;
      return `
        <option
          value="${escapeAdminHtml(String(slot.slot_id))}"
          ${slot.slot_id === row.slot_id ? "selected" : ""}
          ${unavailable ? "disabled" : ""}
        >
          ${escapeAdminHtml(shortAdminTime(slot.start_time))} - ${escapeAdminHtml(shortAdminTime(slot.end_time))}
          ${unavailable ? " — déjà réservé" : ""}
        </option>
      `;
    })
    .join("");

  setAdminText(
    "amma-admin-booking-dialog-title",
    row.booking_id ? "Modifier le rendez-vous" : "Ajouter un rendez-vous"
  );
  setAdminText("amma-admin-booking-message", "");
  dialog.showModal();
}

function closeAdminBookingDialog() {
  document.getElementById("amma-admin-booking-dialog")?.close();
}

async function handleAdminBookingSave(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  const bookingId = form.booking_id.value ? Number(form.booking_id.value) : null;
  const sendEmail = form.send_email.checked;

  setAdminText("amma-admin-booking-message", "Enregistrement…");
  button.disabled = true;

  try {
    const { data, error } = await adminSupabaseClient.rpc("admin_save_amma_booking", {
      p_slot_id: Number(form.slot_id.value),
      p_firstname: form.firstname.value.trim(),
      p_lastname: form.lastname.value.trim(),
      p_email: form.email.value.trim().toLowerCase(),
      p_booking_id: bookingId,
    });

    if (error) throw error;

    let message = bookingId ? "Rendez-vous modifié." : "Rendez-vous ajouté.";
    if (sendEmail) {
      try {
        await sendAdminBookingEmail(data.cancellation_token);
        message += " La confirmation a été envoyée.";
      } catch (emailError) {
        console.error(emailError);
        message += " L’e-mail n’a pas pu être envoyé.";
      }
    }

    closeAdminBookingDialog();
    await loadDashboardData();
    setAdminText("amma-admin-message", message);
  } catch (error) {
    console.error(error);
    setAdminText("amma-admin-booking-message", getAdminErrorMessage(error));
  } finally {
    button.disabled = false;
  }
}

async function cancelAdminBooking(row, button) {
  const participant = [row.firstname, row.lastname].filter(Boolean).join(" ");
  const confirmed = window.confirm(
    `Annuler le rendez-vous de ${participant} à ${shortAdminTime(row.start_time)} ?`
  );
  if (!confirmed) return;

  button.disabled = true;
  setAdminText("amma-admin-message", "Annulation du rendez-vous…");

  try {
    const { data, error } = await adminSupabaseClient.rpc("admin_cancel_amma_booking", {
      p_booking_id: row.booking_id,
    });
    if (error) throw error;

    let message = "Rendez-vous annulé.";
    try {
      await sendAdminCancellationEmail(data.cancellation_email_token);
      message += " La personne a été prévenue par e-mail.";
    } catch (emailError) {
      console.error(emailError);
      message += " L’e-mail d’annulation n’a pas pu être envoyé.";
    }

    await loadDashboardData();
    setAdminText("amma-admin-message", message);
  } catch (error) {
    console.error(error);
    setAdminText("amma-admin-message", getAdminErrorMessage(error));
  } finally {
    button.disabled = false;
  }
}

async function sendAdminBookingEmail(cancellationToken) {
  const cancelUrl = new URL("../", window.location.href);
  cancelUrl.searchParams.set("cancel", cancellationToken);

  const { error } = await adminSupabaseClient.functions.invoke("send-email", {
    body: {
      mode: "booking",
      cancellationToken,
      cancelUrl: cancelUrl.toString(),
    },
  });
  if (error) throw error;
}

async function sendAdminCancellationEmail(cancellationEmailToken) {
  const { error } = await adminSupabaseClient.functions.invoke("send-email", {
    body: {
      mode: "cancellation",
      cancellationEmailToken,
    },
  });
  if (error) throw error;
}

function getAdminErrorMessage(error) {
  const message = `${error?.message || ""} ${error?.details || ""}`;

  if (
    message.includes("PGRST202") ||
    message.includes("Could not find the function") ||
    message.includes("schema cache")
  ) {
    return "La base Supabase doit être mise à jour avec la dernière version de supabase/amma.sql.";
  }

  if (message.includes("admin_access_required")) {
    return "Accès admin non autorisé.";
  }

  if (message.includes("session_already_exists")) {
    return "Une session existe déjà à cette date.";
  }

  if (message.includes("target_session_already_exists")) {
    return "Impossible de déplacer la session : une session existe déjà à la nouvelle date.";
  }

  if (message.includes("session_not_found")) {
    return "Session introuvable.";
  }

  if (message.includes("session_has_bookings")) {
    return "Impossible de modifier ou supprimer cette date : elle contient déjà des réservations.";
  }

  if (message.includes("session_has_pending_requests")) {
    return "Impossible de modifier ou supprimer cette date : des demandes de confirmation sont encore actives.";
  }

  if (message.includes("missing_session_date")) {
    return "Merci de choisir une date.";
  }

  if (message.includes("slot_already_booked")) {
    return "Ce créneau est déjà réservé. Actualisez la page et choisissez-en un autre.";
  }

  if (message.includes("slot_not_found") || message.includes("missing_slot")) {
    return "Créneau introuvable.";
  }

  if (message.includes("booking_not_found")) {
    return "Rendez-vous introuvable. Il a peut-être déjà été annulé.";
  }

  if (message.includes("invalid_email_domain")) {
    return "Merci d’utiliser une adresse e-mail @inria.fr.";
  }

  if (message.includes("missing_fields")) {
    return "Merci de remplir tous les champs.";
  }

  return "Action impossible pour le moment.";
}

function formatAdminDate(isoDate) {
  if (!isoDate) return "-";

  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${isoDate}T12:00:00`));
}

function formatAdminDateTime(value) {
  if (!value) return "-";

  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function shortAdminTime(time) {
  if (!time) return "-";
  return time.slice(0, 5).replace(":", "h");
}

function escapeAdminHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
