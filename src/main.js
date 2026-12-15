// ═══════════════════════════════════════════════════════════════════════════
// IPHAX — main.js COMPLET (SUPABASE + BOT + ÉVOLUTIONS) — PARTIE 1/2
// ═══════════════════════════════════════════════════════════════════════════
import { supabase } from './supabaseClient.js';

console.log('🚀 main.js démarré (Supabase)');

// 🛡️ Sécurité anti-reload SPA
document.addEventListener('submit', e => {
  if (e.target.matches('#chat-form, #chat-eco-form')) return;
  e.preventDefault();
});

// ═══════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════
function notify(msg, type = 'auto', duration = 3500) {
  let container = document.getElementById('iphax-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'iphax-toast-container';
    document.body.appendChild(container);
  }
  const cleanMsg = String(msg || '').replace(/^[✅❌⚠️ℹ️📧📡⏳🚫🔒💬🎯]\s*/u, '');
  if (type === 'auto') {
    if (/^✅/.test(msg)) type = 'success';
    else if (/^❌/.test(msg)) type = 'error';
    else if (/^⚠️/.test(msg)) type = 'warning';
    else type = 'info';
  }
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const titles = { success: 'Succès', error: 'Erreur', warning: 'Attention', info: 'Info' };
  const toast = document.createElement('div');
  toast.className = `iphax-toast iphax-toast-${type}`;
  toast.innerHTML = `<span class="iphax-toast-icon">${icons[type]}</span><div class="iphax-toast-content"><div class="iphax-toast-title">${titles[type]}</div><div class="iphax-toast-msg">${cleanMsg}</div></div>`;
  toast.addEventListener('click', () => { toast.classList.add('iphax-toast-out'); setTimeout(() => toast.remove(), 250); });
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('iphax-toast-out'); setTimeout(() => toast.remove(), 250); }, duration);
}
window._iphaxNotify = notify;
window.alert = (msg) => notify(msg, 'auto');

// ═══════════════════════════════════════════════════════════════════════════
// ÉTAT
// ═══════════════════════════════════════════════════════════════════════════
let currentUser = null, currentUserData = null, authReady = false, currentBulle = 'membre';
let memberConvId = null, memberChatUnsub = null, memberWaitTimer = null;
let ecoConvId = null, ecoChatUnsub = null;
let ecoAttenteCache = [], ecoMesCache = [], ecoResoluesCache = [];
let ecoAttenteFilter = 'Tout', ecoMesFilter = 'Tout', adminConvFilter = 'Tout';
let ecoStatus = localStorage.getItem('iphax_eco_status') || 'disponible';
let unsubEcoAttente = null, unsubEcoMes = null, unsubEcoResolues = null;
let unsubAdminNews = null, unsubEcoNews = null, unsubAdminDemandes = null, unsubFilsList = null;
let currentFilId = null, currentFilData = null, unsubFilPosts = null, unsubDemandesPerso = null;
let moodMonth = new Date(), moodData = {};
let journalCache = [], objectifsCache = [];

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ═══════════════════════════════════════════════════════════════════════════
const ROLES_PAR_BULLE = { membre:['membre'], ecoutant:['ecoutant','responsable','chef_service'], admin:['admin','moderateur'], dev:['dev','developpeur'], fondateur:['fondateur'] };
const LABELS_ESPACES = { membre:'Membre', ecoutant:'Écoutant', admin:'Admin', dev:'Développeur', fondateur:'Fondateur' };
const LABELS_ROLES = { membre:'Membre', ecoutant:'Écoutant·e', responsable:'Responsable', chef_service:'Chef de service', moderateur:'Modérateur', admin:'Administrateur', dev:'Développeur', developpeur:'Développeur', fondateur:'Fondateur' };
const MOOD_ELEMENTS = [{id:'humeur',label:'😊 Humeur'},{id:'sommeil',label:'😴 Sommeil'},{id:'energie',label:'⚡ Énergie'},{id:'anxiete',label:'😰 Anxiété'},{id:'appetit',label:'🍽️ Appétit'},{id:'sociabilite',label:'👥 Sociabilité'},{id:'depression',label:'🌧️ Dépression'}];
const MOOD_COLORS = [{name:'Excellent',hex:'#0F2551'},{name:'Très bien',hex:'#1B7A4D'},{name:'Bien',hex:'#A8E6CF'},{name:'Moyen',hex:'#FFD93D'},{name:'Bof',hex:'#FF9F45'},{name:'Mal',hex:'#E04A5A'},{name:'Très mal',hex:'#7A1525'}];
const ELEMENT_COLORS = ['#FFD93D','#A78BFA','#FF9F45','#E04A5A','#3DDC97','#00E5FF','#5EB0FF'];
const MOTIFS = ['Anxiété','Solitude','Tristesse','Colère','Harcèlement','Famille','École','Amitié','Amour','Deuil','Autre'];
const ATTENTES_ECHANGE = ['Juste être écouté·e (vider mon sac)', 'Avoir des conseils et pistes', 'Discuter pour me changer les idées'];
const TRANCHES_AGE = ['Sans préférence', '15-17 ans', '18-25 ans', '25+ ans'];
const GENRES_ECO = ['Sans préférence', 'Garçon', 'Fille', 'Autre'];
const TYPES_ECO = ['Sans préférence', 'Bénévole', 'Pro'];
const AVATARS = ['🌙','⭐','✨','🌌','🌠','🦉','🐱','🐶','🦊','🐰','🐼','🦋','🌸','🌺','🌻','🍀','💙','🎧','🎨','📚'];

const BOT_MESSAGES_SOUTIEN = [
  "💙 En attendant qu'un écoutant arrive, prends une grande inspiration : inspire 4 secondes, bloque 4 secondes, expire 6 secondes.",
  "✨ Tu as bien fait de venir parler ici. Tu n'es pas seul·e, quelqu'un va te lire avec bienveillance.",
  "🌙 Si l'attente te semble longue, n'hésite pas à écrire tout ce que tu ressens ici : ton écoutant lira tout dès son arrivée."
];

const THEMES = [
  { id:'iphax',     label:'Iphax',      colors:['#050E24','#0A1A3D','#00E5FF'] },
  { id:'treegreen', label:'Tree Green', colors:['#0B5D31','#1F8A57','#2BB673'] },
  { id:'fire',      label:'Fire',       colors:['#B23344','#E04A5A','#FF9E62'] },
  { id:'cherry',    label:'Cherry',     colors:['#C4488F','#F472B6','#FADFEE'] },
  { id:'midnight',  label:'Midnight',   colors:['#2B1D52','#7C5CE0','#A78BFA'] },
  { id:'golden',    label:'Golden',     colors:['#B08D00','#E5B800','#F5CC2E'] },
  { id:'autumn',    label:'Autumn',     colors:['#C46228','#F2874A','#FF9E62'] },
  { id:'sea',       label:'Sea',        colors:['#1F8A8A','#2BB6B6','#5ED8D8'] },
  { id:'ocean',     label:'Ocean',      colors:['#0F3F7A','#1F6FBF','#3DA0F0'] },
  { id:'dark',      label:'Dark',       colors:['#000000','#1A1A1A','#333333'] },
  { id:'white',     label:'White',      colors:['#FFFFFF','#F5F5F5','#E0E0E0'] }
];

const REACTIONS_EMOJIS = ['👍','❤️','😢','😂','🔥','🎉','😮','😡'];

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════
const $ = id => document.getElementById(id);
function showScreen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); const el = $(id); if (el) el.classList.add('active'); }
function showError(id, msg) { const el = $(id); if (el) el.textContent = msg; }
function clearError(id) { const el = $(id); if (el) el.textContent = ''; }
function escapeHtml(text) { const div = document.createElement('div'); div.textContent = text == null ? '' : String(text); return div.innerHTML; }
function calculerAge(date) { const auj = new Date(), naiss = new Date(date); let age = auj.getFullYear() - naiss.getFullYear(); const m = auj.getMonth() - naiss.getMonth(); if (m < 0 || (m === 0 && auj.getDate() < naiss.getDate())) age--; return age; }
function toDate(ts) { if (!ts) return null; return ts instanceof Date ? ts : new Date(ts); }
function toMs(ts) { const d = toDate(ts); return d ? d.getTime() : 0; }
function formatTime(ts) { const d = toDate(ts); return d ? d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }) : ''; }
function formatDateTime(ts) { const d = toDate(ts); return d ? d.toLocaleDateString('fr-FR', { day:'2-digit', month:'short' }) + ' · ' + d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }) : ''; }
function formatDate(ts) { const d = toDate(ts); return d ? d.toLocaleDateString('fr-FR', { day:'2-digit', month:'short' }) : ''; }
function getMonthKey(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }
function getDaysInMonth(d) { return new Date(d.getFullYear(), d.getMonth()+1, 0).getDate(); }
function formatMonthTitle(d) { const mois = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']; return `${mois[d.getMonth()]} ${d.getFullYear()}`; }
function traductError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists')) return '📧 Email déjà utilisé.';
  if (msg.includes('invalid email')) return '📧 Email invalide.';
  if (msg.includes('password') && msg.includes('weak')) return '🔑 Mot de passe trop faible.';
  if (msg.includes('invalid login credentials')) return '🔑 Email ou mot de passe incorrect.';
  if (msg.includes('too many requests') || msg.includes('rate limit')) return '⏳ Trop de tentatives.';
  if (msg.includes('network') || msg.includes('fetch')) return '📡 Problème de connexion.';
  if (msg.includes('permission') || msg.includes('row-level security')) return '🔒 Pas la permission.';
  return `⚠️ Erreur : ${err?.message || 'inconnue'}`;
}
function roleCompatibleAvecBulle(r, b) { return (ROLES_PAR_BULLE[b] || ['membre']).includes(r); }
function bulleDepuisRole(r) { for (const [b, roles] of Object.entries(ROLES_PAR_BULLE)) if (roles.includes(r)) return b; return 'membre'; }
function estEcoutant(r) { return ['ecoutant','responsable','chef_service'].includes(r); }
function estAdmin(r) { return ['admin','moderateur'].includes(r); }
function estDev(r) { return ['dev','developpeur'].includes(r); }
function aAccesAdmin(r) { return estAdmin(r) || estDev(r) || r === 'fondateur'; }
function peutCreerFilThera(r) { return estAdmin(r) || estDev(r) || r === 'fondateur' || r === 'responsable' || r === 'chef_service'; }

function openPage(appId, pageName) {
  const app = $(appId); if (!app) return;
  app.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = app.querySelector(`.page[data-page="${pageName}"]`); if (page) page.classList.add('active');
  const content = app.querySelector('.app-content'); if (content) content.scrollTop = 0;
}
function setActiveNav(appId, pageName) {
  const app = $(appId); if (!app) return;
  app.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const t = app.querySelector(`.nav-item[data-page="${pageName}"]`); if (t) t.classList.add('active');
}
function openModal(html, onMount) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = html;
  document.body.appendChild(overlay);
  overlay.querySelectorAll('.modal-close').forEach(b => b.addEventListener('click', () => overlay.remove()));
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  if (onMount) onMount(overlay);
  return overlay;
}

// ═══════════════════════════════════════════════════════════════════════════
// GUIDE DE PREMIÈRE UTILISATION
// ═══════════════════════════════════════════════════════════════════════════
function openOnboardingGuide(force = false) {
  if (!force && localStorage.getItem('iphax_guide_seen') === '1') return;
  localStorage.setItem('iphax_guide_seen', '1');
  openModal(`
    <div class="modal" style="max-width:500px;">
      <div class="modal-header">
        <div><div class="modal-title">👋 Bienvenue sur Iphax</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Petit guide rapide pour bien démarrer</div></div>
        <button class="modal-close">×</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;line-height:1.6;">
        <div class="card" style="margin:0;"><strong>💬 Écouter</strong><br>Remplis le formulaire pour être mis en relation avec un écoutant. Tu peux revenir discuter à tout moment.</div>
        <div class="card" style="margin:0;"><strong>📔 Espace perso (100% privé)</strong><br>Journal intime, Mood Tracker, Objectifs et Rappels positifs : personne d'autre ne peut lire ton journal privé.</div>
        <div class="card" style="margin:0;"><strong>💭 Fils &amp; 📰 News</strong><br>Partage dans le fil général (même anonymement) et lis les actus du collectif.</div>
        <div class="card" style="margin:0;"><strong>❓ Besoin d'aide ?</strong><br>Retrouve le <strong>Centre d'aide</strong> dans ton Profil, et ce guide à tout moment dans <strong>Paramètres</strong>.</div>
      </div>
      <div class="modal-footer"><button class="btn btn-primary btn-full modal-close">C'est parti 💙</button></div>
    </div>
  `);
}

// ═══════════════════════════════════════════════════════════════════════════
// INTRO + ROUTAGE
// ═══════════════════════════════════════════════════════════════════════════
$('btn-continuer')?.addEventListener('click', async () => {
  let w = 0; while (!authReady && w < 2500) { await new Promise(r => setTimeout(r, 50)); w += 50; }
  const goNext = () => {
    if (currentUser && currentUserData) routeUser(currentUserData);
    else if (currentUser) showScreen('screen-cgu');
    else showScreen('screen-auth');
  };
  if (window.iphaxCredits && typeof window.iphaxCredits.show === 'function') {
    window.iphaxCredits.show(goNext);
  } else {
    goNext();
  }
});
function routeUser(data) {
  if (!data.cgu_accepted) { showScreen('screen-cgu'); return; }
  const role = data.role || 'membre';
  if (aAccesAdmin(role)) { showScreen('app-admin'); setTimeout(initAdmin, 100); }
  else if (estEcoutant(role)) { showScreen('app-ecoutant'); setTimeout(initEcoutant, 100); }
  else { showScreen('app-membre'); setTimeout(() => { initMembre(); openOnboardingGuide(false); }, 100); }
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════════════════
const tabsContainer = document.querySelector('.auth-tabs');
const formLogin = $('form-login'), formSignup = $('form-signup');
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  const t = tab.dataset.tab;
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
  tab.classList.add('active'); tabsContainer.dataset.active = t;
  formLogin.classList.toggle('active', t === 'login');
  formSignup.classList.toggle('active', t === 'signup');
}));
const roleMessages = { membre:"Ici, quelqu'un t'écoute 💙", admin:'Espace administration 🔧', ecoutant:'Espace écoutant·e — Merci 💚', dev:'Espace développeur 💻', fondateur:'Accès fondateur 👑' };
const roleTitles = { membre:'Bienvenue sur Iphax', admin:'Connexion administration', ecoutant:'Connexion écoutant·e', dev:'Connexion développeur', fondateur:'Connexion fondateur' };
document.querySelectorAll('.role-bubble').forEach(bubble => bubble.addEventListener('click', () => {
  const role = bubble.dataset.role;
  document.querySelectorAll('.role-bubble').forEach(b => b.classList.remove('active'));
  bubble.classList.add('active');
  if ($('auth-subtitle')) $('auth-subtitle').textContent = roleMessages[role] || roleMessages.membre;
  if ($('auth-title')) $('auth-title').textContent = roleTitles[role] || roleTitles.membre;
  if (role === 'membre') tabsContainer.style.display = 'flex';
  else { tabsContainer.style.display = 'none'; formLogin.classList.add('active'); formSignup.classList.remove('active'); }
  currentBulle = role;
  clearError('login-error'); clearError('signup-error');
}));
document.querySelectorAll('.toggle-eye').forEach(btn => btn.addEventListener('click', () => {
  const input = btn.parentElement.querySelector('input');
  const isP = input.type === 'password';
  input.type = isP ? 'text' : 'password';
  btn.style.color = isP ? 'var(--accent)' : 'var(--text-muted)';
}));
document.querySelector('.forgot-link')?.addEventListener('click', e => {
  e.preventDefault();
  notify('⏳ Fonctionnalité bientôt disponible (Coming soon).', 'info');
});
formSignup?.addEventListener('submit', async e => {
  e.preventDefault(); clearError('signup-error');
  const email = $('signup-email').value.trim(), username = $('signup-username').value.trim();
  const displayName = $('signup-displayname').value.trim(), birthdate = $('signup-birthdate').value;
  const password = $('signup-password').value;
  const age = calculerAge(birthdate);
  if (age >= 18) return showError('signup-error', '❌ Réservé aux moins de 18 ans.');
  if (age < 8) return showError('signup-error', '❌ Minimum 8 ans.');
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return showError('signup-error', '🔑 1 lettre + 1 chiffre minimum.');
  if (!/^[A-Za-z][A-Za-z0-9._-]{2,23}$/.test(username)) return showError('signup-error', '👤 Nom d\'utilisateur invalide.');
  try {
    const { data: available } = await supabase.rpc('is_username_available', { p_username: username });
    if (available === false) return showError('signup-error', '❌ Ce nom d\'utilisateur est déjà pris.');

    const { data, error } = await supabase.auth.signUp({
      email, password, options: { data: { username, display_name: displayName, birthdate, age } }
    });
    if (error) throw error;
    if (!data.session) {
      notify('📧 Vérifie ta boîte mail pour confirmer ton inscription.', 'info', 6000);
      return;
    }
    currentUser = data.user;
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    currentUserData = profile || { id: data.user.id, email, username, display_name: displayName, birthdate, age, role: 'membre', cgu_accepted: false };
    showScreen('screen-cgu');
  } catch (error) { showError('signup-error', traductError(error)); }
});
formLogin?.addEventListener('submit', async e => {
  e.preventDefault(); clearError('login-error');
  const email = $('login-email').value.trim(), password = $('login-password').value;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const { data: profile, error: profErr } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (profErr || !profile) { showError('login-error', '⚠️ Profil incomplet.'); await supabase.auth.signOut(); return; }
    const role = profile.role || 'membre';
    if (!roleCompatibleAvecBulle(role, currentBulle)) {
      await supabase.auth.signOut();
      const vrai = LABELS_ESPACES[bulleDepuisRole(role)], rl = LABELS_ROLES[role] || role;
      showError('login-error', `🚫 Mauvais espace ! Compte ${rl}. Utilise la bulle « ${vrai} ».`);
      return;
    }
    currentUser = data.user; currentUserData = profile;
    routeUser(profile);
  } catch (error) { showError('login-error', traductError(error)); }
});
$('btn-google')?.addEventListener('click', async () => {
  clearError('login-error'); clearError('signup-error');
  sessionStorage.setItem('iphax_bulle_choisie', currentBulle);
  try {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) throw error;
  } catch (error) { showError('login-error', traductError(error)); }
});

// CGU
const cguText = $('cgu-text'), cguCheckbox = $('cgu-checkbox'), cguCheckLabel = $('cgu-check-label');
const btnAcceptCgu = $('btn-accept-cgu'), btnRefuseCgu = $('btn-refuse-cgu');
let cguUnlocked = false;
cguText?.addEventListener('scroll', () => {
  if (cguText.scrollTop + cguText.clientHeight >= cguText.scrollHeight - 15 && !cguUnlocked) {
    cguUnlocked = true; cguCheckbox.disabled = false; cguCheckLabel.classList.remove('disabled');
  }
});
cguCheckbox?.addEventListener('change', () => { btnAcceptCgu.disabled = !cguCheckbox.checked; });
btnRefuseCgu?.addEventListener('click', () => {
  supabase.auth.signOut().then(() => { currentUser = null; currentUserData = null; showScreen('screen-intro'); });
  if (cguCheckbox) { cguCheckbox.checked = false; cguCheckbox.disabled = true; cguCheckLabel.classList.add('disabled'); btnAcceptCgu.disabled = true; cguUnlocked = false; }
});
btnAcceptCgu?.addEventListener('click', async () => {
  if (!currentUser) return;
  try {
    const { error } = await supabase.from('profiles').update({
      cgu_accepted: true, cgu_accepted_at: new Date().toISOString(), cgu_version: '1.0'
    }).eq('id', currentUser.id);
    if (error) throw error;
    currentUserData.cgu_accepted = true;
    await logAction('cgu', `<strong>${escapeHtml(currentUserData?.display_name || 'Utilisateur')}</strong> a accepté les CGU v1.0`);
    routeUser(currentUserData);
  } catch (e) { notify('Erreur : ' + e.message, 'error'); }
});

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════
function setupAppNavigation(appId) {
  const app = $(appId); if (!app) return;
  const navItems = app.querySelectorAll('.nav-item'), pages = app.querySelectorAll('.page');
  navItems.forEach(item => item.addEventListener('click', () => {
    const target = item.dataset.page;
    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    pages.forEach(p => p.classList.remove('active'));
    const page = app.querySelector(`.page[data-page="${target}"]`);
    if (page) page.classList.add('active');
    const content = app.querySelector('.app-content'); if (content) content.scrollTop = 0;
    if (appId === 'app-membre' && target !== 'chat' && memberChatUnsub) { memberChatUnsub(); memberChatUnsub = null; }
    if (appId === 'app-ecoutant' && target !== 'chat-eco' && ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; }
    if (!target.startsWith('fil-detail') && unsubFilPosts) { unsubFilPosts(); unsubFilPosts = null; }
  }));
}
setupAppNavigation('app-membre');
setupAppNavigation('app-ecoutant');
setupAppNavigation('app-admin');

function bindBack(btnId, appId, targetPage) {
  const btn = $(btnId);
  if (btn) btn.addEventListener('click', () => { openPage(appId, targetPage); setActiveNav(appId, targetPage); });
}
bindBack('btn-back-perso', 'app-membre', 'perso');
bindBack('btn-back-perso-journal', 'app-membre', 'perso');
bindBack('btn-back-perso-objectifs', 'app-membre', 'perso');
bindBack('btn-back-perso-rappels', 'app-membre', 'perso');
bindBack('btn-back-profil-aide', 'app-membre', 'profil');
bindBack('btn-back-fils', 'app-membre', 'fils');
bindBack('btn-back-chat-eco', 'app-ecoutant', 'conversations');
bindBack('btn-back-fils-eco', 'app-ecoutant', 'fils');
bindBack('btn-back-fils-admin', 'app-admin', 'admin-fils');

// ═══════════════════════════════════════════════════════════════════════════
// INIT MEMBRE
// ═══════════════════════════════════════════════════════════════════════════
function initMembre() {
  document.querySelectorAll('#app-membre .grid-card[data-target]').forEach(btn => {
    if (btn.dataset.bound) return; btn.dataset.bound = '1';
    btn.addEventListener('click', async () => {
      const target = btn.dataset.target;
      openPage('app-membre', target);
      if (target === 'mood-tracker') await initMoodTracker();
      if (target === 'journal') await loadJournal();
      if (target === 'objectifs') await loadObjectifs();
      if (target === 'rappels') await loadRappels();
    });
  });
  startEcoNewsListener('news-dynamic');
  const bfg = $('btn-fil-general');
  if (bfg && !bfg.dataset.bound) { bfg.dataset.bound = '1'; bfg.addEventListener('click', () => openFil('general', 'membre')); }
  loadFilsTheraMembre();
  const bindOnce = (id, evt, fn) => {
    const el = $(id);
    if (!el || el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener(evt, fn);
  };
  bindOnce('btn-parler-maintenant', 'click', () => openMemberChat('parler-maintenant'));
  bindOnce('btn-mon-ecoutant', 'click', () => openMemberChat('mon-ecoutant'));
  bindOnce('btn-quit-chat', 'click', quitMemberChat);
  bindOnce('chat-form', 'submit', sendMemberMessage);
  initProfilUI();
}

// MOOD TRACKER
function renderMoodLegend() {
  const legend = $('mood-legend'); if (!legend) return;
  legend.innerHTML = MOOD_COLORS.map(c => `<div class="mood-legend-item"><span class="mood-legend-dot" style="background:${c.hex}"></span><span>${c.name}</span></div>`).join('');
}
function renderMoodTable() {
  const table = $('mood-table'), title = $('mood-month-title'); if (!table || !title) return;
  title.textContent = formatMonthTitle(moodMonth);
  const days = getDaysInMonth(moodMonth), today = new Date();
  const isCurrent = today.getFullYear() === moodMonth.getFullYear() && today.getMonth() === moodMonth.getMonth();
  let thead = '<thead><tr><th>Élément</th>';
  for (let d = 1; d <= days; d++) {
    const date = new Date(moodMonth.getFullYear(), moodMonth.getMonth(), d);
    const we = date.getDay() === 0 || date.getDay() === 6;
    const tj = isCurrent && today.getDate() === d;
    thead += `<th class="${we?'weekend':''} ${tj?'today':''}">${d}</th>`;
  }
  thead += '</tr></thead>';
  let tbody = '<tbody>';
  MOOD_ELEMENTS.forEach(el => {
    tbody += `<tr><th>${el.label}</th>`;
    for (let d = 1; d <= days; d++) {
      const tj = isCurrent && today.getDate() === d;
      const idx = moodData[d] && moodData[d][el.id] != null ? moodData[d][el.id] : -1;
      const bg = idx >= 0 ? MOOD_COLORS[idx].hex : 'transparent';
      tbody += `<td class="mood-cell ${idx>=0?'has-color':''} ${tj?'today':''}" data-day="${d}" data-el="${el.id}" style="background:${bg}"></td>`;
    }
    tbody += '</tr>';
  });
  tbody += '</tbody>';
  table.innerHTML = thead + tbody;
  table.querySelectorAll('.mood-cell').forEach(cell => cell.addEventListener('click', () => openMoodPicker(parseInt(cell.dataset.day, 10), cell.dataset.el)));
}
async function loadMoodData() {
  if (!currentUser) return;
  try {
    const { data } = await supabase.from('moods').select('cells').eq('user_id', currentUser.id).eq('month_key', getMonthKey(moodMonth)).maybeSingle();
    moodData = data?.cells || {};
  } catch (e) { moodData = {}; }
}
async function saveMoodData() {
  if (!currentUser) return;
  try {
    const { error } = await supabase.from('moods').upsert({
      user_id: currentUser.id, month_key: getMonthKey(moodMonth), cells: moodData, updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,month_key' });
    if (error) throw error;
  } catch (e) { notify('Impossible d\'enregistrer.', 'error'); }
}
async function initMoodTracker() { renderMoodLegend(); await loadMoodData(); renderMoodTable(); }
function openMoodPicker(day, elementId) {
  const el = MOOD_ELEMENTS.find(e => e.id === elementId);
  const cur = (moodData[day] && moodData[day][elementId] != null) ? moodData[day][elementId] : -1;
  const overlay = openModal(`
    <div class="mood-picker">
      <div class="mood-picker-title">${el ? el.label : elementId}</div>
      <div class="mood-picker-sub">Jour ${day}</div>
      <div class="mood-picker-grid">${MOOD_COLORS.map((c,i) => `<button class="mood-color-btn ${i===cur?'selected':''}" data-idx="${i}" style="background:${c.hex}" title="${c.name}"></button>`).join('')}</div>
      <div class="mood-picker-actions"><button class="mood-btn-clear">Effacer</button><button class="mood-btn-cancel">Annuler</button></div>
    </div>`);
  overlay.className = 'mood-picker-overlay';
  overlay.querySelectorAll('.mood-color-btn').forEach(btn => btn.addEventListener('click', async () => {
    const idx = parseInt(btn.dataset.idx, 10);
    if (!moodData[day]) moodData[day] = {};
    moodData[day][elementId] = idx;
    overlay.remove(); renderMoodTable(); await saveMoodData();
  }));
  overlay.querySelector('.mood-btn-clear').addEventListener('click', async () => {
    if (moodData[day]) { delete moodData[day][elementId]; if (Object.keys(moodData[day]).length === 0) delete moodData[day]; }
    overlay.remove(); renderMoodTable(); await saveMoodData();
  });
  overlay.querySelector('.mood-btn-cancel').addEventListener('click', () => overlay.remove());
}
$('mood-prev')?.addEventListener('click', async () => { moodMonth.setMonth(moodMonth.getMonth() - 1); await loadMoodData(); renderMoodTable(); });
$('mood-next')?.addEventListener('click', async () => { moodMonth.setMonth(moodMonth.getMonth() + 1); await loadMoodData(); renderMoodTable(); });

// JOURNAL, OBJECTIFS, RAPPELS
async function loadJournal() {
  const list = $('journal-list'); if (!list || !currentUser) return;
  try {
    const { data, error } = await supabase.from('journal_entries').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    journalCache = data || [];
    if (journalCache.length === 0) { list.innerHTML = '<p class="empty-state">Aucune note pour l\'instant. Écris ta première 💙</p>'; return; }
    list.innerHTML = journalCache.map(e => {
      const date = toDate(e.created_at) || new Date();
      const ds = date.toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric' });
      const preview = (e.content || '').substring(0, 180);
      return `<div class="journal-entry" data-id="${e.id}"><div class="journal-entry-header"><span class="journal-entry-date">${ds}</span><span class="journal-entry-mood">${e.mood_emoji || ''}</span></div><div class="journal-entry-title">${escapeHtml(e.title || 'Sans titre')}</div><div class="journal-entry-preview">${escapeHtml(preview)}${preview.length>=180?'…':''}</div><span class="journal-entry-badge ${e.shared?'shared':'private'}">${e.shared?'🔓 Partagé':'🔒 Privé'}</span></div>`;
    }).join('');
    list.querySelectorAll('.journal-entry').forEach(el => el.addEventListener('click', () => openJournalEntry(el.dataset.id)));
  } catch (e) { list.innerHTML = '<p class="empty-state">⚠️ Erreur.</p>'; }
}
function openJournalEntry(id) {
  const entry = journalCache.find(e => e.id === id); if (!entry) return;
  const date = toDate(entry.created_at) || new Date();
  const ds = date.toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' });
  const overlay = openModal(`
    <div class="modal">
      <div class="modal-header"><div><div class="modal-title">${escapeHtml(entry.title || 'Sans titre')}</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${ds} · ${entry.shared ? '🔓 Partagé' : '🔒 Privé'}</div></div><button class="modal-close">×</button></div>
      <div class="modal-body"><div style="font-size:14px;line-height:1.7;color:var(--text-primary);white-space:pre-wrap;">${escapeHtml(entry.content || '')}</div></div>
      <div class="modal-footer"><button class="btn btn-danger" id="jd">🗑️ Supprimer</button><button class="btn btn-ghost modal-close">Fermer</button></div>
    </div>`);
  overlay.querySelector('#jd').addEventListener('click', async () => {
    if (!confirm('Supprimer cette note ?')) return;
    try { await supabase.from('journal_entries').delete().eq('id', id).eq('user_id', currentUser.id); overlay.remove(); await loadJournal(); } catch (e) { notify('Erreur', 'error'); }
  });
}
$('btn-new-journal')?.addEventListener('click', () => {
  let privacy = 'private', mood = '';
  const EMOJIS = ['😢','😔','😐','🙂','😄','😰','😡','😴','🥰','🤔'];
  const overlay = openModal(`
    <div class="modal">
      <div class="modal-header"><div class="modal-title">📔 Nouvelle note</div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label>Confidentialité</label><div class="journal-privacy-choice">
          <button type="button" class="journal-privacy-option active" data-privacy="private"><span class="privacy-icon">🔒</span><span class="privacy-label">Privé</span></button>
          <button type="button" class="journal-privacy-option" data-privacy="shared"><span class="privacy-icon">🔓</span><span class="privacy-label">Partagé</span></button>
        </div></div>
        <div class="field"><label>Humeur</label><div style="display:flex;flex-wrap:wrap;gap:8px;">${EMOJIS.map(e => `<button type="button" class="mood-emoji-btn" data-emoji="${e}" style="width:40px;height:40px;border-radius:10px;background:rgba(10,26,61,0.6);border:1.5px solid var(--border);font-size:22px;cursor:pointer;">${e}</button>`).join('')}</div></div>
        <div class="field"><label>Titre</label><input type="text" id="jtitle" placeholder="Un titre..." maxlength="80"></div>
        <div class="field"><label>Ton ressenti</label><textarea id="jcontent" placeholder="Écris librement..."></textarea></div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="jsave">💾 Enregistrer</button></div>
    </div>`);
  overlay.querySelectorAll('.journal-privacy-option').forEach(opt => opt.addEventListener('click', () => {
    overlay.querySelectorAll('.journal-privacy-option').forEach(o => o.classList.remove('active'));
    opt.classList.add('active'); privacy = opt.dataset.privacy;
  }));
  overlay.querySelectorAll('.mood-emoji-btn').forEach(btn => btn.addEventListener('click', () => {
    overlay.querySelectorAll('.mood-emoji-btn').forEach(b => b.style.borderColor = 'var(--border)');
    if (mood === btn.dataset.emoji) mood = ''; else { mood = btn.dataset.emoji; btn.style.borderColor = 'var(--accent)'; }
  }));
  overlay.querySelector('#jsave').addEventListener('click', async () => {
    const title = overlay.querySelector('#jtitle').value.trim(), content = overlay.querySelector('#jcontent').value.trim();
    if (!content) { notify('Écris quelque chose', 'warning'); return; }
    try {
      const { error } = await supabase.from('journal_entries').insert({
        user_id: currentUser.id, title: title || 'Sans titre', content, shared: privacy === 'shared', mood_emoji: mood
      });
      if (error) throw error;
      overlay.remove(); await loadJournal();
    } catch (e) { notify('Erreur', 'error'); }
  });
});

async function loadObjectifs() {
  const list = $('objectifs-list'); if (!list || !currentUser) return;
  try {
    const { data, error } = await supabase.from('objectifs').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    objectifsCache = data || [];
    if (objectifsCache.length === 0) { list.innerHTML = '<p class="empty-state">Aucun objectif.</p>'; return; }
    list.innerHTML = objectifsCache.map(o => `<div class="objectif-item ${o.done?'done':''}" data-id="${o.id}"><button class="objectif-check" data-id="${o.id}"></button><span class="objectif-text">${escapeHtml(o.text)}</span><button class="objectif-delete" data-id="${o.id}">🗑️</button></div>`).join('');
    list.querySelectorAll('.objectif-check').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation(); const item = objectifsCache.find(o => o.id === btn.dataset.id); if (!item) return;
      try { await supabase.from('objectifs').update({ done: !item.done }).eq('id', btn.dataset.id).eq('user_id', currentUser.id); await loadObjectifs(); } catch (e) {}
    }));
    list.querySelectorAll('.objectif-delete').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation(); if (!confirm('Supprimer ?')) return;
      try { await supabase.from('objectifs').delete().eq('id', btn.dataset.id).eq('user_id', currentUser.id); await loadObjectifs(); } catch (e) {}
    }));
  } catch (e) { list.innerHTML = '<p class="empty-state">⚠️ Erreur.</p>'; }
}
$('btn-new-objectif')?.addEventListener('click', () => {
  const overlay = openModal(`
    <div class="modal"><div class="modal-header"><div class="modal-title">🎯 Nouvel objectif</div><button class="modal-close">×</button></div>
    <div class="modal-body"><div class="field"><label>Mon objectif</label><input type="text" id="otext" maxlength="120"></div></div>
    <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="osave">Ajouter</button></div></div>`);
  overlay.querySelector('#osave').addEventListener('click', async () => {
    const text = overlay.querySelector('#otext').value.trim();
    if (!text) { notify('Écris ton objectif', 'warning'); return; }
    try { await supabase.from('objectifs').insert({ user_id: currentUser.id, text, done: false }); overlay.remove(); await loadObjectifs(); } catch (e) { notify('Erreur', 'error'); }
  });
});

async function loadRappels() {
  const list = $('rappels-list'); if (!list || !currentUser) return;
  try {
    const { data, error } = await supabase.from('rappels').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    const rappels = data || [];
    if (rappels.length === 0) { list.innerHTML = '<p class="empty-state">Aucun rappel.</p>'; return; }
    list.innerHTML = rappels.map(r => `<div class="rappel-item"><div class="rappel-text">« ${escapeHtml(r.text)} »</div><button class="rappel-delete" data-id="${r.id}">🗑️</button></div>`).join('');
    list.querySelectorAll('.rappel-delete').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Supprimer ?')) return;
      try { await supabase.from('rappels').delete().eq('id', btn.dataset.id).eq('user_id', currentUser.id); await loadRappels(); } catch (e) {}
    }));
  } catch (e) { list.innerHTML = '<p class="empty-state">⚠️ Erreur.</p>'; }
}
$('btn-new-rappel')?.addEventListener('click', () => {
  const overlay = openModal(`
    <div class="modal"><div class="modal-header"><div class="modal-title">💡 Nouveau rappel</div><button class="modal-close">×</button></div>
    <div class="modal-body"><div class="field"><label>Ta phrase bienveillante</label><input type="text" id="rtext" maxlength="200"></div></div>
    <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="rsave">Ajouter</button></div></div>`);
  overlay.querySelector('#rsave').addEventListener('click', async () => {
    const text = overlay.querySelector('#rtext').value.trim();
    if (!text) { notify('Écris ton rappel', 'warning'); return; }
    try { await supabase.from('rappels').insert({ user_id: currentUser.id, text }); overlay.remove(); await loadRappels(); } catch (e) { notify('Erreur', 'error'); }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// FORMULAIRE RETRAVAILLÉ & BOT AUTOMATIQUE
// ═══════════════════════════════════════════════════════════════════════════
function openConvForm(type) {
  return new Promise(resolve => {
    let motif = '', urgence = 3, attente = ATTENTES_ECHANGE[0];
    let prefAge = 'Sans préférence', prefGenre = 'Sans préférence', prefType = 'Sans préférence', mots = '';
    const isRef = type === 'referent';
    const overlay = openModal(`
      <div class="modal" style="max-width:580px;">
        <div class="modal-header"><div><div class="modal-title">${isRef ? '👤 Trouver mon écoutant' : '💬 Nouvelle demande'}</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Remplis ce formulaire : notre bot te mettra en relation.</div></div><button class="modal-close">×</button></div>
        <div class="modal-body">
          <div class="section-label" style="margin-top:0;">GÉNÉRAL</div>
          <div class="field"><label>🎯 Motif</label><div class="checkbox-list">${MOTIFS.map(m => `<label class="checkbox-item"><input type="checkbox" name="motif" value="${m}"><span class="checkbox-box"></span><span class="checkbox-label">${m}</span></label>`).join('')}</div></div>
          <div class="field"><label>🚦 Niveau d'urgence (/5)</label><div class="urgence-picker">${[1,2,3,4,5].map(n => `<button type="button" class="urgence-btn" data-urg="${n}">${'🔴'.repeat(n)}${'⚪'.repeat(5-n)}</button>`).join('')}</div><p class="field-hint" id="urgh">3/5</p></div>
          <div class="field"><label>💬 Ce que tu attends de l'échange</label><select id="cvatt">${ATTENTES_ECHANGE.map(a => `<option value="${a}">${a}</option>`).join('')}</select></div>

          <div class="section-label">PRÉFÉRENCE ÉCOUTANT</div>
          <div class="field-row">
            <div class="field"><label>🎂 Tranche d'âge</label><select id="cvage">${TRANCHES_AGE.map(a => `<option value="${a}">${a}</option>`).join('')}</select></div>
            <div class="field"><label>👤 Genre</label><select id="cvgen">${GENRES_ECO.map(g => `<option value="${g}">${g}</option>`).join('')}</select></div>
          </div>
          <div class="field"><label>🎓 Type</label><select id="cvtyp">${TYPES_ECO.map(t => `<option value="${t}">${t}</option>`).join('')}</select></div>

          <div class="field"><label>📝 Quelques mots ? (facultatif)</label><textarea id="cvmots" maxlength="600" style="min-height:90px;" placeholder="Tu peux poser le contexte ici..."></textarea></div>
        </div>
        <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="cvsub">${isRef ? 'Envoyer' : 'Lancer'}</button></div>
      </div>`, ov => { ov.querySelector('.modal-close').addEventListener('click', () => { ov.remove(); resolve(null); }); });

    const mCbs = overlay.querySelectorAll('input[name="motif"]');
    mCbs.forEach(cb => cb.addEventListener('change', () => {
      if (cb.checked) { mCbs.forEach(o => { if (o !== cb) o.checked = false; }); motif = cb.value; } else motif = '';
    }));
    const urgLabels = ['', '1/5', '2/5', '3/5', '4/5', '5/5'];
    overlay.querySelectorAll('.urgence-btn').forEach(btn => btn.addEventListener('click', () => {
      urgence = parseInt(btn.dataset.urg, 10);
      overlay.querySelectorAll('.urgence-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      overlay.querySelector('#urgh').textContent = urgLabels[urgence];
    }));
    overlay.querySelector('.urgence-btn[data-urg="3"]')?.classList.add('active');
    overlay.querySelector('#cvatt').addEventListener('change', e => { attente = e.target.value; });
    overlay.querySelector('#cvage').addEventListener('change', e => { prefAge = e.target.value; });
    overlay.querySelector('#cvgen').addEventListener('change', e => { prefGenre = e.target.value; });
    overlay.querySelector('#cvtyp').addEventListener('change', e => { prefType = e.target.value; });
    overlay.querySelector('#cvmots').addEventListener('input', e => { mots = e.target.value; });
    overlay.querySelector('#cvsub').addEventListener('click', () => {
      if (!motif) { notify('Choisis un motif.', 'warning'); return; }
      overlay.remove();
      resolve({ motif, urgence, attente, prefAge, prefGenre, prefType, mots: mots.trim() });
    });
  });
}

// CONVERSATIONS MEMBRE + BOT AUTO-DISPATCH
async function findExistingConversation(type) {
  if (!currentUser) return null;
  try {
    const { data } = await supabase.from('conversations').select('*').eq('member_id', currentUser.id).eq('type', type).in('status', ['waiting', 'claimed']).order('created_at', { ascending: false }).limit(1);
    return (data && data.length > 0) ? data[0] : null;
  } catch (e) {}
  return null;
}

async function runBotAutoDispatch(conv, fd) {
  try {
    // 1. Message de début verrouillé (récapitulatif formulaire + délai 5 min à 24h)
    const recap = `🤖 [Bot Iphax — Récapitulatif verrouillé]\n• Motif : ${fd.motif}\n• Urgence : ${fd.urgence}/5\n• Attente : ${fd.attente}\n• Préférences : ${fd.prefAge} | ${fd.prefGenre} | ${fd.prefType}${fd.mots ? `\n• Mots : "${fd.mots}"` : ''}\n\n⏳ Merci pour ta confiance. Un écoutant va te répondre dans un délai de 5 minutes à 24h.`;
    await supabase.from('conversation_messages').insert({
      conversation_id: conv.id, text: recap, sender_id: currentUser.id, sender_name: '🤖 Bot Iphax', sender_role: 'bot'
    });

    if (fd.urgence === 5) {
      await supabase.from('conversation_messages').insert({
        conversation_id: conv.id,
        text: "🚨 [Urgence] Si tu es en danger immédiat, appelle tout de suite le 3114 (Prévention suicide), le 119 (Enfance en danger), le 3018 (Harcèlement) ou le 15 / 112.",
        sender_id: currentUser.id, sender_name: '🤖 Bot Iphax', sender_role: 'bot'
      });
    }

    // 2. Recherche d'un écoutant disponible correspondant aux critères
    const { data: ecoutants } = await supabase.from('users_public').select('*').in('role', ['ecoutant', 'responsable', 'chef_service']);
    let candidates = (ecoutants || []).filter(e => e.id !== currentUser.id);
    if (fd.prefType === 'Pro') candidates = candidates.filter(e => ['responsable', 'chef_service'].includes(e.role));

    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      await supabase.from('conversations').update({
        status: 'claimed', claimed_by: chosen.id, claimed_by_name: chosen.display_name || 'Écoutant', claimed_at: new Date().toISOString()
      }).eq('id', conv.id);
      await supabase.from('conversation_messages').insert({
        conversation_id: conv.id,
        text: `🤖 [Bot Iphax] Ta demande a été attribuée automatiquement à ${chosen.display_name || 'un écoutant'}. Il/elle te répondra dès que possible 💙`,
        sender_id: currentUser.id, sender_name: '🤖 Bot Iphax', sender_role: 'bot'
      });
    } else {
      // Aucun écoutant ne correspond -> alerte assistance + message membre
      await supabase.from('conversation_messages').insert({
        conversation_id: conv.id,
        text: "🤖 [Bot Iphax] Aucun écoutant ne correspond exactement à tes critères pour le moment. L'assistance a été prévenue et va venir t'aider rapidement 💙",
        sender_id: currentUser.id, sender_name: '🤖 Bot Iphax', sender_role: 'bot'
      });
      await supabase.from('signalements').insert({
        conv_id: conv.id, titre: '🤖 Bot : Aucun écoutant pour ces critères',
        categorie: '🤖 Assistance Bot',
        raison: `Critères non matchés (${fd.motif}, ${fd.prefAge}, ${fd.prefGenre}, ${fd.prefType}). L'assistance doit intervenir.`,
        member_id: currentUser.id, member_name: currentUserData?.display_name || 'Membre', status: 'pending'
      });
    }
  } catch (e) { console.warn('Bot dispatch info:', e); }
}

async function createConversation(type, fd) {
  if (!currentUser) return null;
  try {
    const nc = {
      member_id: currentUser.id,
      member_name: currentUserData?.display_name || 'Membre',
      member_username: currentUserData?.username || 'membre',
      status: 'waiting', claimed_by: null, claimed_by_name: null,
      type, motif: fd.motif, urgence: fd.urgence, mots: fd.mots || '',
      last_message: fd.mots ? fd.mots.substring(0, 60) : '(nouvelle demande)',
      last_message_at: new Date().toISOString(), last_message_from: currentUser.id
    };
    const { data, error } = await supabase.from('conversations').insert(nc).select().single();
    if (error) throw error;
    await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Membre')}</strong> a lancé une nouvelle conversation`);
    await runBotAutoDispatch(data, fd);
    return data;
  } catch (e) { notify('Impossible de créer.', 'error'); return null; }
}

async function openMemberChat(type) {
  const chatType = type === 'mon-ecoutant' ? 'referent' : 'ephemere';
  const existing = await findExistingConversation(chatType);
  const needForm = chatType === 'ephemere' || (chatType === 'referent' && !existing);
  let fd = null;
  if (needForm) { fd = await openConvForm(chatType); if (!fd) return; }
  let conv = existing;
  if (!conv) { conv = await createConversation(chatType, fd); if (!conv) return; }
  const tEl = $('chat-title'), sEl = $('chat-subtitle'), qBtn = $('btn-quit-chat');
  if (type === 'mon-ecoutant') {
    if (tEl) tEl.textContent = '👤 Mon écoutant'; if (sEl) sEl.textContent = 'Écoutant référent permanent'; if (qBtn) qBtn.style.display = 'none';
  } else {
    if (tEl) tEl.textContent = '💬 Parler maintenant'; if (sEl) sEl.textContent = 'En attente…'; if (qBtn) qBtn.style.display = 'inline-flex';
  }
  openPage('app-membre', 'chat');
  memberConvId = conv.id;
  startMemberChatListener(conv.id);
}

function startMemberChatListener(convId) {
  if (memberChatUnsub) { memberChatUnsub(); memberChatUnsub = null; }
  if (memberWaitTimer) { clearTimeout(memberWaitTimer); memberWaitTimer = null; }
  const messagesEl = $('chat-messages'); if (!messagesEl) return;
  messagesEl.innerHTML = '<p class="empty-state">Chargement...</p>';

  const refreshConvStatus = async () => {
    const { data } = await supabase.from('conversations').select('status, claimed_by_name').eq('id', convId).maybeSingle();
    if (!data) return;
    const sEl = $('chat-subtitle');
    if (data.status === 'waiting') { if (sEl) sEl.textContent = '⏳ En attente…'; }
    else if (data.status === 'claimed') { if (sEl) sEl.textContent = '💚 ' + (data.claimed_by_name || 'Écoutant') + ' t\'écoute'; }
    else if (data.status === 'resolved') { if (sEl) sEl.textContent = '✅ Terminée'; }
  };

  const refreshMsgs = async () => {
    try {
      const { data } = await supabase.from('conversation_messages').select('*').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(300);
      if (!data || data.length === 0) { messagesEl.innerHTML = '<p class="empty-state">Dis bonjour 💙</p>'; return; }
      messagesEl.innerHTML = '';
      data.forEach(msg => {
        const isMe = msg.sender_id === currentUser.id && msg.sender_role !== 'bot';
        const div = document.createElement('div'); div.className = 'chat-msg ' + (isMe ? 'me' : 'them');
        div.innerHTML = `${escapeHtml(msg.text)}<span class="chat-msg-time">${formatDateTime(msg.created_at)}</span>`;
        messagesEl.appendChild(div);
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } catch (e) { console.error('ERREUR rendu messages:', e); }
  };

  refreshConvStatus();
  refreshMsgs();

  // Bot : message d'attente prolongée + mot gentil si attente > 2 min sans réponse humaine
  memberWaitTimer = setTimeout(async () => {
    const { data: c } = await supabase.from('conversations').select('status').eq('id', convId).maybeSingle();
    if (c && c.status === 'waiting') {
      const tip = BOT_MESSAGES_SOUTIEN[Math.floor(Math.random() * BOT_MESSAGES_SOUTIEN.length)];
      await supabase.from('conversation_messages').insert({
        conversation_id: convId,
        text: `🤖 [Bot Iphax — Attente prolongée] L'attente est un peu plus longue que prévu. ${tip}`,
        sender_id: currentUser.id, sender_name: '🤖 Bot Iphax', sender_role: 'bot'
      });
    }
  }, 120000);

  const ch = supabase.channel(`member-chat-${convId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations', filter: `id=eq.${convId}` }, refreshConvStatus)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_messages', filter: `conversation_id=eq.${convId}` }, refreshMsgs)
    .subscribe();

  memberChatUnsub = () => {
    if (memberWaitTimer) { clearTimeout(memberWaitTimer); memberWaitTimer = null; }
    supabase.removeChannel(ch);
  };
}

async function sendMemberMessage(e) {
  e.preventDefault();
  const input = $('chat-input'); const text = input.value.trim();
  if (!text || !currentUser || !memberConvId) return;
  input.value = '';
  try {
    const { error } = await supabase.from('conversation_messages').insert({
      conversation_id: memberConvId, text, sender_id: currentUser.id,
      sender_name: currentUserData?.display_name || 'Membre', sender_role: 'membre'
    });
    if (error) throw error;
    await supabase.from('conversations').update({
      last_message: text.substring(0, 60), last_message_at: new Date().toISOString(), last_message_from: currentUser.id
    }).eq('id', memberConvId);
  } catch (err) {
    console.error('Erreur sendMessage:', err);
    notify('Erreur : ' + err.message, 'error');
  }
}

function maybeOpenEvaluation() {
  if (Math.random() > 0.35) return; // Occasionnelle (~1 fois sur 3) et facultative
  openModal(`
    <div class="modal" style="max-width:440px;">
      <div class="modal-header"><div><div class="modal-title">💙 Ton avis (facultatif)</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Tu peux passer si tu veux.</div></div><button class="modal-close">×</button></div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field"><label>Est-ce que tu t'es senti écouté·e ?</label><select id="ev-1"><option>Oui, beaucoup</option><option>Plutôt oui</option><option>Moyen</option><option>Pas vraiment</option></select></div>
        <div class="field"><label>L'échange t'a-t-il été utile ?</label><select id="ev-2"><option>Oui</option><option>Un peu</option><option>Non</option></select></div>
        <div class="field"><label>Un problème rencontré ? (facultatif)</label><input type="text" id="ev-3" maxlength="200" placeholder="Rien à signaler..."></div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Passer</button><button class="btn btn-primary" id="ev-send">Envoyer</button></div>
    </div>
  `, ov => {
    ov.querySelector('#ev-send').addEventListener('click', () => {
      ov.remove();
      notify('Merci pour ton retour 💙', 'success');
    });
  });
}

async function quitMemberChat() {
  if (!memberConvId) return;
  if (!confirm('Quitter ?')) return;
  const convId = memberConvId;
  if (memberChatUnsub) { memberChatUnsub(); memberChatUnsub = null; }
  try { await supabase.from('conversations').update({ status: 'abandoned', abandoned_at: new Date().toISOString() }).eq('id', convId); } catch (e) {}
  memberConvId = null;
  openPage('app-membre', 'ecouter'); setActiveNav('app-membre', 'ecouter');
  setTimeout(maybeOpenEvaluation, 400);
}
// ═══════════════════════════════════════════════════════════════════════════
// INIT ÉCOUTANT
// ═══════════════════════════════════════════════════════════════════════════
function initEcoutant() {
  initProfilUI();
  startAttenteListener();
  startMesConvsListener();
  startResoluesListener();

  // Barre de disponibilité écoutant
  const statusBar = $('eco-status-bar');
  if (statusBar && !statusBar.dataset.bound) {
    statusBar.dataset.bound = '1';
    statusBar.querySelectorAll('[data-eco-status]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.ecoStatus === ecoStatus);
      btn.addEventListener('click', () => {
        ecoStatus = btn.dataset.ecoStatus;
        localStorage.setItem('iphax_eco_status', ecoStatus);
        statusBar.querySelectorAll('[data-eco-status]').forEach(b => b.classList.toggle('active', b === btn));
        notify(`Statut : ${btn.textContent.trim()}`, 'success');
      });
    });
  }

  // Filtres Écoutant (en-attente & mes-convs)
  document.querySelectorAll('#app-ecoutant .mini-content[data-mini-content="en-attente"] .filter').forEach(btn => {
    if (btn.dataset.bound) return; btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.filter').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      ecoAttenteFilter = btn.textContent.trim();
      renderAttente();
    });
  });
  document.querySelectorAll('#app-ecoutant .mini-content[data-mini-content="mes-convs"] .filter').forEach(btn => {
    if (btn.dataset.bound) return; btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.filter').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      ecoMesFilter = btn.textContent.trim();
      renderMesConvs();
    });
  });

  document.querySelectorAll('#app-ecoutant .mini-tab').forEach(tab => {
    if (tab.dataset.bound) return; tab.dataset.bound = '1';
    tab.addEventListener('click', () => {
      const c = tab.closest('.mini-tabs'); if (c) c.dataset.active = tab.dataset.mini;
      tab.closest('.mini-tabs').querySelectorAll('.mini-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const page = tab.closest('.page');
      page.querySelectorAll('.mini-content').forEach(x => x.classList.remove('active'));
      const content = page.querySelector(`.mini-content[data-mini-content="${tab.dataset.mini}"]`);
      if (content) content.classList.add('active');
      if (tab.dataset.mini === 'stats') renderEcoDashboardStats();
    });
  });
  startEcoNewsListener('news-eco-dynamic');
  const bindOnce = (id, evt, fn) => {
    const el = $(id);
    if (!el || el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener(evt, fn);
  };
  bindOnce('chat-eco-form', 'submit', sendEcoMessage);
  loadFilsList('eco');
  const bp = $('btn-proposer-post-eco');
  if (bp && !bp.dataset.bound) { bp.dataset.bound = '1'; bp.addEventListener('click', () => openFil('general', 'eco')); }
  const btnPanelToggle = $('btn-panel-toggle');
  if (btnPanelToggle && !btnPanelToggle.dataset.bound) {
    btnPanelToggle.dataset.bound = '1';
    btnPanelToggle.addEventListener('click', () => { $('chat-eco-panel')?.classList.toggle('open'); });
  }
  const btnPanelClose = $('btn-panel-close');
  if (btnPanelClose && !btnPanelClose.dataset.bound) {
    btnPanelClose.dataset.bound = '1';
    btnPanelClose.addEventListener('click', () => { $('chat-eco-panel')?.classList.remove('open'); });
  }
}

function renderEcoDashboardStats() {
  const c = $('eco-dashboard-stats'); if (!c) return;
  const unreadCount = ecoMesCache.filter(isUnread).length;
  c.innerHTML = `
    <div class="dev-stat-card"><div class="dev-stat-icon">💬</div><div class="dev-stat-value">${ecoMesCache.length}</div><div class="dev-stat-label">Convs en cours</div></div>
    <div class="dev-stat-card"><div class="dev-stat-icon">🔥</div><div class="dev-stat-value">${ecoAttenteCache.length}</div><div class="dev-stat-label">En attente</div></div>
    <div class="dev-stat-card"><div class="dev-stat-icon">📩</div><div class="dev-stat-value">${unreadCount}</div><div class="dev-stat-label">Non lues</div></div>
    <div class="dev-stat-card"><div class="dev-stat-icon">✅</div><div class="dev-stat-value">${ecoResoluesCache.length}</div><div class="dev-stat-label">Résolues</div></div>
  `;
}

async function fetchEcoNotesMap(convIds) {
  if (!convIds || convIds.length === 0) return {};
  const { data } = await supabase.from('conversation_internal_notes').select('*').in('conv_id', convIds);
  const map = {};
  (data || []).forEach(n => { map[n.conv_id] = n; });
  return map;
}

function applyConvFilter(list, filterName) {
  if (filterName === 'Non lus') return list.filter(isUnread);
  if (filterName === 'Sans réponse') return list.filter(x => x.last_message_from === x.member_id);
  if (filterName === 'Marqués') return list.filter(x => x.marked);
  return list;
}

function startAttenteListener() {
  if (unsubEcoAttente) unsubEcoAttente();
  const refresh = async () => {
    const { data } = await supabase.from('conversations').select('*').eq('status', 'waiting');
    ecoAttenteCache = data || [];
    renderAttente();
  };
  refresh();
  const ch = supabase.channel('eco-attente')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, refresh)
    .subscribe();
  unsubEcoAttente = () => supabase.removeChannel(ch);
}
function renderAttente() {
  const c = $('convs-en-attente'), badge = $('badge-attente'); if (!c) return;
  let convs = applyConvFilter([...ecoAttenteCache], ecoAttenteFilter)
    .sort((a, b) => { const uA = a.urgence || 0, uB = b.urgence || 0; if (uB !== uA) return uB - uA; return toMs(a.created_at) - toMs(b.created_at); });
  if (badge) { if (ecoAttenteCache.length > 0) { badge.textContent = ecoAttenteCache.length; badge.style.display = 'inline-block'; } else badge.style.display = 'none'; }
  if (convs.length === 0) { c.innerHTML = '<p class="empty-state">Aucune conversation en attente ✨</p>'; return; }
  c.innerHTML = convs.map(x => {
    const urg = x.urgence || 0;
    const stars = '🔴'.repeat(urg) + '⚪'.repeat(5 - urg);
    return `<div class="conv-card conv-urgent" data-conv-id="${x.id}"><div class="conv-info"><div class="conv-header-row"><span class="conv-name">${escapeHtml(x.member_name || 'Membre')}</span><span class="conv-urgency">${stars}</span></div><span class="conv-username">@${escapeHtml(x.member_username || '')}</span>${x.motif?`<span class="conv-motif">🎯 ${escapeHtml(x.motif)}</span>`:''}${x.mots?`<span class="conv-msg" style="font-style:italic;">"${escapeHtml(x.mots)}"</span>`:''}</div><button class="conv-action" data-claim-id="${x.id}">Prendre</button></div>`;
  }).join('');
  c.querySelectorAll('[data-claim-id]').forEach(btn => btn.addEventListener('click', async e => { e.stopPropagation(); await claimConversation(btn.dataset.claimId); }));
}
async function claimConversation(convId) {
  if (!currentUser) return;
  try {
    const { data } = await supabase.from('conversations').select('status, claimed_by').eq('id', convId).single();
    if (!data || data.status !== 'waiting' || data.claimed_by) { notify('Déjà prise.', 'warning'); return; }
    const { error } = await supabase.from('conversations').update({
      status: 'claimed', claimed_by: currentUser.id,
      claimed_by_name: currentUserData?.display_name || 'Écoutant', claimed_at: new Date().toISOString()
    }).eq('id', convId).eq('status', 'waiting');
    if (error) throw error;
    await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a pris en charge une conversation`);
    openEcoChat(convId);
  } catch (e) { notify('Impossible de prendre.', 'error'); }
}
function startMesConvsListener() {
  if (unsubEcoMes) unsubEcoMes();
  const refresh = async () => {
    if (!currentUser) return;
    const { data } = await supabase.from('conversations').select('*').eq('claimed_by', currentUser.id).eq('status', 'claimed');
    const list = data || [];
    const notesMap = await fetchEcoNotesMap(list.map(x => x.id));
    ecoMesCache = list.map(x => ({ ...x, ...(notesMap[x.id] || {}) }));
    renderMesConvs();
  };
  refresh();
  const ch = supabase.channel(`eco-mes-${currentUser?.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, refresh)
    .subscribe();
  unsubEcoMes = () => supabase.removeChannel(ch);
}
function renderMesConvs() {
  const c = $('convs-mes'); if (!c) return;
  let convs = applyConvFilter([...ecoMesCache], ecoMesFilter)
    .sort((a, b) => { if (a.pinned && !b.pinned) return -1; if (!a.pinned && b.pinned) return 1; return toMs(b.last_message_at) - toMs(a.last_message_at); });
  if (convs.length === 0) { c.innerHTML = '<p class="empty-state">Aucune conversation.</p>'; return; }
  c.innerHTML = convs.map(x => {
    const mk = x.marked ? '<span class="conv-marked">⭐</span>' : '';
    const pn = x.pinned ? '📌 ' : '';
    const ur = isUnread(x) ? '<span class="conv-pastille"></span>' : '';
    return `<div class="conv-card ${x.pinned?'conv-pinned':''}" data-open-conv="${x.id}"><div class="conv-info"><span class="conv-name">${pn}${mk} ${escapeHtml(x.member_name || 'Membre')} <small style="opacity:0.5;">@${escapeHtml(x.member_username || '')}</small></span><span class="conv-msg">${escapeHtml(x.last_message || 'Nouvelle conversation')}</span></div>${ur}<button class="conv-menu">⋯</button></div>`;
  }).join('');
  c.querySelectorAll('[data-open-conv]').forEach(el => el.addEventListener('click', () => openEcoChat(el.dataset.openConv)));
}
function startResoluesListener() {
  if (unsubEcoResolues) unsubEcoResolues();
  const refresh = async () => {
    if (!currentUser) return;
    const { data } = await supabase.from('conversations').select('*').eq('claimed_by', currentUser.id).eq('status', 'resolved');
    ecoResoluesCache = data || [];
    renderResolues();
  };
  refresh();
  const ch = supabase.channel(`eco-resolues-${currentUser?.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, refresh)
    .subscribe();
  unsubEcoResolues = () => supabase.removeChannel(ch);
}
function renderResolues() {
  const c = $('convs-resolues'); if (!c) return;
  if (ecoResoluesCache.length === 0) { c.innerHTML = '<p class="empty-state">Aucune résolue ✅</p>'; return; }
  const sorted = [...ecoResoluesCache].sort((a, b) => toMs(b.resolved_at) - toMs(a.resolved_at));
  c.innerHTML = sorted.map(x => `<div class="conv-card conv-resolved" data-open-conv="${x.id}"><div class="conv-info"><span class="conv-name">✅ ${escapeHtml(x.member_name || 'Membre')}</span><span class="conv-msg">${escapeHtml(x.last_message || 'Aucun message')}</span></div></div>`).join('');
  c.querySelectorAll('[data-open-conv]').forEach(el => el.addEventListener('click', () => openEcoChat(el.dataset.openConv)));
}
async function openEcoChat(convId) {
  ecoConvId = convId;
  markConvAsRead(convId);
  openPage('app-ecoutant', 'chat-eco');
  const tEl = $('chat-eco-title'), sEl = $('chat-eco-subtitle'), iEl = $('chat-eco-infos');

  let convData = null;
  try {
    const [{ data: x }, { data: notes }] = await Promise.all([
      supabase.from('conversations').select('*').eq('id', convId).single(),
      supabase.from('conversation_internal_notes').select('*').eq('conv_id', convId).maybeSingle()
    ]);
    if (x) {
      convData = { ...x, ...(notes || {}) };
      if (tEl) tEl.textContent = '💬 ' + (x.member_name || 'Membre');
      if (sEl) sEl.textContent = '@' + (x.member_username || 'membre');
      if (iEl) {
        iEl.innerHTML = '';
        const urg = x.urgence || 0;
        const stars = '🔴'.repeat(urg) + '⚪'.repeat(5 - urg);
        const b = document.createElement('div'); b.className = 'conv-infos-banner';
        b.innerHTML = `${x.motif?`<span class="conv-infos-item">🎯 <strong>${escapeHtml(x.motif)}</strong></span>`:''}${urg?`<span class="conv-infos-item">🚦 <strong>${stars}</strong></span>`:''}${x.mots?`<span class="conv-infos-item" style="font-style:italic;">📝 "${escapeHtml(x.mots)}"</span>`:''}`;
        iEl.appendChild(b);
      }
    }
  } catch (e) { console.error('Erreur openEcoChat:', e); }

  renderEcoPanel(convData);
  startEcoChatListener(convId);
}
function startEcoChatListener(convId) {
  if (ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; }
  const mEl = $('chat-eco-messages'); if (!mEl) return;
  mEl.innerHTML = '<p class="empty-state">Chargement...</p>';

  const refreshMsgs = async () => {
    try {
      const { data } = await supabase.from('conversation_messages').select('*').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(300);
      if (!data || data.length === 0) { mEl.innerHTML = '<p class="empty-state">Aucun message.</p>'; return; }
      mEl.innerHTML = '';
      data.forEach(msg => {
        const isMe = msg.sender_id === currentUser.id && msg.sender_role !== 'bot';
        const div = document.createElement('div'); div.className = 'chat-msg ' + (isMe ? 'me' : 'them');
        div.innerHTML = `${escapeHtml(msg.text)}<span class="chat-msg-time">${formatDateTime(msg.created_at)}</span>`;
        mEl.appendChild(div);
      });
      mEl.scrollTop = mEl.scrollHeight;
    } catch (e) { console.error('ERREUR rendu messages eco:', e); }
  };
  refreshMsgs();

  const ch = supabase.channel(`eco-chat-${convId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_messages', filter: `conversation_id=eq.${convId}` }, refreshMsgs)
    .subscribe();
  ecoChatUnsub = () => supabase.removeChannel(ch);
}
async function sendEcoMessage(e) {
  e.preventDefault();
  const input = $('chat-eco-input'); const text = input.value.trim();
  if (!text || !currentUser || !ecoConvId) return;
  input.value = '';
  try {
    const { error } = await supabase.from('conversation_messages').insert({
      conversation_id: ecoConvId, text, sender_id: currentUser.id,
      sender_name: currentUserData?.display_name || 'Écoutant', sender_role: 'ecoutant'
    });
    if (error) throw error;
    await supabase.from('conversations').update({
      last_message: text.substring(0, 60), last_message_at: new Date().toISOString(), last_message_from: currentUser.id
    }).eq('id', ecoConvId);
  } catch (err) {
    console.error('Erreur sendEcoMessage:', err);
    notify('Erreur : ' + err.message, 'error');
  }
}
function isUnread(c) {
  if (!c.last_message_from) return false;
  if (c.last_message_from === currentUser.id) return false;
  if (!c.last_read_at) return true;
  return toMs(c.last_message_at) > toMs(c.last_read_at);
}
async function markConvAsRead(convId) {
  if (!currentUser) return;
  try { await supabase.from('conversations').update({ last_read_at: new Date().toISOString() }).eq('id', convId); } catch (e) {}
}
document.addEventListener('click', e => {
  const btn = e.target.closest('.conv-menu'); if (!btn) return;
  const card = btn.closest('[data-conv-id], [data-open-conv]'); if (!card) return;
  const convId = card.dataset.convId || card.dataset.openConv;
  if (convId) openConvMenu(convId, btn);
});
function openConvMenu(convId, anchorEl) {
  document.querySelector('.conv-menu-popup')?.remove();
  const conv = [...ecoMesCache, ...ecoAttenteCache, ...ecoResoluesCache].find(c => c.id === convId);
  if (!conv) return;
  const isEph = conv.type === 'ephemere';
  const isRes = conv.status === 'resolved';
  const m = document.createElement('div'); m.className = 'conv-menu-popup';
  m.innerHTML = `
    <button class="conv-menu-item" data-action="urgence"><span class="menu-icon">🎯</span> Urgence perso ${conv.urgence_eco ? '· ' + conv.urgence_eco + '/5' : ''}</button>
    <button class="conv-menu-item" data-action="important"><span class="menu-icon">${conv.marked ? '⭐' : '☆'}</span> ${conv.marked ? 'Retirer' : 'Marquer important'}</button>
    <button class="conv-menu-item" data-action="pin"><span class="menu-icon">📌</span> ${conv.pinned ? 'Désépingler' : 'Épingler'}</button>
    <button class="conv-menu-item" data-action="notes"><span class="menu-icon">📝</span> Notes internes</button>
    <div class="conv-menu-sep"></div>
    ${isEph ? `<button class="conv-menu-item" data-action="${isRes ? 'unresolve' : 'resoudre'}"><span class="menu-icon">${isRes ? '↩️' : '✅'}</span> ${isRes ? 'Rouvrir' : 'Marquer résolu'}</button><div class="conv-menu-sep"></div>` : ''}
    <button class="conv-menu-item danger" data-action="signaler"><span class="menu-icon">🚨</span> Signaler</button>`;
  document.body.appendChild(m);
  const r = anchorEl.getBoundingClientRect();
  let top = r.bottom + 6, left = r.left - 180;
  if (left < 10) left = 10;
  if (top + m.offsetHeight > window.innerHeight) top = r.top - m.offsetHeight - 6;
  m.style.top = Math.max(10, top) + 'px'; m.style.left = left + 'px';
  const close = e => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', close); } };
  setTimeout(() => document.addEventListener('click', close), 10);
  m.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', async () => { const a = btn.dataset.action; m.remove(); await handleConvAction(conv, a); }));
}
async function handleConvAction(conv, action) {
  switch (action) {
    case 'urgence': return openUrgenceEcoModal(conv);
    case 'important': return await supabase.from('conversations').update({ marked: !conv.marked }).eq('id', conv.id);
    case 'pin': return await supabase.from('conversations').update({ pinned: !conv.pinned }).eq('id', conv.id);
    case 'notes': return openNotesModal(conv);
    case 'resoudre':
      await supabase.from('conversations').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', conv.id);
      await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a marqué une conversation comme résolue`);
      if (ecoConvId === conv.id) { if (ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; } openPage('app-ecoutant', 'conversations'); }
      return;
    case 'unresolve': return await supabase.from('conversations').update({ status: 'claimed', resolved_at: null }).eq('id', conv.id);
    case 'signaler': return openSignalerModal(conv);
  }
}
function openUrgenceEcoModal(conv) {
  const cur = conv.urgence_eco || 0;
  const ov = openModal(`<div class="modal" style="max-width:400px;"><div class="modal-header"><div class="modal-title">🎯 Urgence perso</div><button class="modal-close">×</button></div><div class="modal-body"><p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">Note personnelle</p><div class="conv-opt-grid">${[1,2,3,4,5].map(n => `<button class="conv-opt-btn ${n===cur?'active':''}" data-urg="${n}">${n}</button>`).join('')}</div><button class="btn btn-ghost btn-full" data-urg="0">Effacer</button></div></div>`);
  ov.querySelectorAll('[data-urg]').forEach(b => b.addEventListener('click', async () => {
    const v = parseInt(b.dataset.urg, 10);
    await supabase.from('conversation_internal_notes').upsert({ conv_id: conv.id, urgence_eco: v > 0 ? v : null, updated_at: new Date().toISOString() }, { onConflict: 'conv_id' });
    conv.urgence_eco = v > 0 ? v : null;
    ov.remove();
  }));
}
function openNotesModal(conv) {
  const cur = conv.notes_internes || '';
  const ov = openModal(`<div class="modal" style="max-width:500px;"><div class="modal-header"><div class="modal-title">📝 Notes internes</div><button class="modal-close">×</button></div><div class="modal-body"><p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Visible seulement par toi.</p><textarea id="ntx" style="min-height:180px;">${escapeHtml(cur)}</textarea></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="nsv">💾 Enregistrer</button></div></div>`);
  ov.querySelector('#nsv').addEventListener('click', async () => {
    const t = ov.querySelector('#ntx').value.trim();
    await supabase.from('conversation_internal_notes').upsert({ conv_id: conv.id, notes_internes: t || null, updated_at: new Date().toISOString() }, { onConflict: 'conv_id' });
    conv.notes_internes = t || null;
    ov.remove(); notify('Notes enregistrées ✅', 'success');
  });
}
function openSignalerModal(conv) {
  const ov = openModal(`<div class="modal" style="max-width:500px;"><div class="modal-header"><div class="modal-title">🚨 Signaler</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>Raison</label><textarea id="sgr" style="min-height:120px;"></textarea></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="sgs">Envoyer</button></div></div>`);
  ov.querySelector('#sgs').addEventListener('click', async () => {
    const r = ov.querySelector('#sgr').value.trim();
    if (!r) { notify('Indique une raison.', 'warning'); return; }
    try {
      const { error } = await supabase.from('signalements').insert({
        conv_id: conv.id, member_id: conv.member_id, member_name: conv.member_name,
        ecoutant_id: currentUser.id, ecoutant_name: currentUserData?.display_name || 'Écoutant',
        raison: r, status: 'pending'
      });
      if (error) throw error;
      await logAction('signalement', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a signalé une conversation`);
      ov.remove(); notify('Signalement envoyé ✅', 'success');
    } catch (e) { notify('Erreur.', 'error'); }
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// MOOD VIEWER
// ═══════════════════════════════════════════════════════════════════════════
setInterval(() => {
  const btn = $('btn-see-mood-eco'); if (!btn) return;
  if (!ecoConvId) { btn.style.display = 'none'; return; }
  const conv = [...ecoMesCache, ...ecoAttenteCache, ...ecoResoluesCache].find(c => c.id === ecoConvId);
  if (conv && conv.member_id) {
    btn.style.display = 'inline-flex';
    btn.dataset.memberId = conv.member_id;
    btn.dataset.memberName = conv.member_name || 'Membre';
  }
}, 800);
setTimeout(() => {
  const btn = $('btn-see-mood-eco');
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      const mid = btn.dataset.memberId, mn = btn.dataset.memberName;
      if (mid) openMoodViewerFor(mid, mn);
    });
  }
}, 300);
function openMoodViewerFor(memberId, memberName) {
  let vM = new Date(), vMode = 'line', vPeriod = 30;
  const ov = openModal(`<div class="modal" style="max-width:900px;"><div class="modal-header"><div><div class="modal-title">📊 Mood de ${escapeHtml(memberName)}</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Suivi personnel</div></div><button class="modal-close">×</button></div><div class="modal-body" id="mv-body"><p class="empty-state">Chargement…</p></div></div>`);
  const loadM = async m => { try { const { data } = await supabase.from('moods').select('cells').eq('user_id', memberId).eq('month_key', getMonthKey(m)).maybeSingle(); return data?.cells || {}; } catch (e) { return {}; } };
  const loadR = async days => {
    const today = new Date(), all = {}, set = new Set();
    for (let i = 0; i < days; i++) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i); set.add(getMonthKey(d)); }
    const { data } = await supabase.from('moods').select('month_key, cells').eq('user_id', memberId).in('month_key', Array.from(set));
    (data || []).forEach(r => { all[r.month_key] = r.cells || {}; });
    return all;
  };
  const bTable = cells => {
    const days = getDaysInMonth(vM), today = new Date();
    const isCur = today.getFullYear() === vM.getFullYear() && today.getMonth() === vM.getMonth();
    let h = '<table class="mood-table"><thead><tr><th>Élément</th>';
    for (let d = 1; d <= days; d++) { const dt = new Date(vM.getFullYear(), vM.getMonth(), d); const we = dt.getDay() === 0 || dt.getDay() === 6; const tj = isCur && today.getDate() === d; h += `<th class="${we?'weekend':''} ${tj?'today':''}">${d}</th>`; }
    h += '</tr></thead><tbody>';
    MOOD_ELEMENTS.forEach(el => { h += `<tr><th>${el.label}</th>`; for (let d = 1; d <= days; d++) { const tj = isCur && today.getDate() === d; const idx = cells[d] && cells[d][el.id] != null ? cells[d][el.id] : -1; const bg = idx >= 0 ? MOOD_COLORS[idx].hex : 'transparent'; h += `<td class="mood-cell ${idx>=0?'has-color':''} ${tj?'today':''}" style="background:${bg}"></td>`; } h += '</tr>'; });
    return h + '</tbody></table>';
  };
  const bChart = (all, daysCount, mode) => {
    const Wc = 860, Hc = 320, pL = 30, pR = 20, pT = 20;
    const iW = Wc - pL - pR, iH = Hc - pT - 30;
    const today = new Date(), pts = [];
    for (let i = daysCount - 1; i >= 0; i--) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i); const mk = getMonthKey(d), day = d.getDate(); pts.push({ day, cells: (all[mk] && all[mk][day]) || {} }); }
    const maxY = 6;
    let svg = `<svg viewBox="0 0 ${Wc} ${Hc}" class="mood-chart-svg" preserveAspectRatio="none">`;
    for (let l = 0; l <= maxY; l++) { const y = pT + iH - (l / maxY) * iH; svg += `<line x1="${pL}" y1="${y}" x2="${Wc - pR}" y2="${y}" stroke="rgba(255,255,255,0.06)"/>`; }
    if (mode === 'line') {
      MOOD_ELEMENTS.forEach((el, i) => { const col = ELEMENT_COLORS[i], p = []; pts.forEach((pt, idx) => { const v = pt.cells[el.id]; if (v == null) return; const x = pL + (idx / (pts.length - 1 || 1)) * iW; const y = pT + iH - (v / maxY) * iH; p.push(`${x.toFixed(1)},${y.toFixed(1)}`); }); if (p.length > 1) svg += `<polyline points="${p.join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`; });
    } else {
      const cw = iW / pts.length, bw = Math.max(0.8, (cw * 0.9) / 7), gap = (cw - bw * 7) / 2;
      pts.forEach((pt, i) => { MOOD_ELEMENTS.forEach((el, ei) => { const v = pt.cells[el.id]; if (v == null) return; const col = ELEMENT_COLORS[ei]; const x = pL + i * cw + gap + ei * bw; const hh = (v / maxY) * iH, y = pT + iH - hh; svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(2)}" height="${hh.toFixed(1)}" fill="${col}" opacity="0.9"/>`; }); });
    }
    return svg + '</svg>';
  };
  const renderAll = async () => {
    const body = ov.querySelector('#mv-body');
    const tc = await loadM(vM), cd = await loadR(vPeriod);
    const mt = formatMonthTitle(vM);
    body.innerHTML = `<div class="section-label">📋 ${mt}</div><div class="mood-table-wrapper" style="max-height:380px;">${bTable(tc)}</div><div class="section-label" style="margin-top:24px;">📈 Graphique</div><div class="mood-viewer-controls"><div class="mood-view-periods">${[7,30,90,180].map(p => `<button class="mood-period-btn ${vPeriod===p?'active':''}" data-period="${p}">${p===7?'7j':p===30?'30j':p===90?'3m':'6m'}</button>`).join('')}</div><div class="mood-view-modes"><button class="mood-mode-btn ${vMode==='line'?'active':''}" data-mode="line">📈</button><button class="mood-mode-btn ${vMode==='bar'?'active':''}" data-mode="bar">📊</button></div></div><div class="mood-view-chart">${bChart(cd, vPeriod, vMode)}</div>`;
    body.querySelectorAll('.mood-period-btn').forEach(b => b.addEventListener('click', () => { vPeriod = parseInt(b.dataset.period, 10); renderAll(); }));
    body.querySelectorAll('.mood-mode-btn').forEach(b => b.addEventListener('click', () => { vMode = b.dataset.mode; renderAll(); }));
  };
  renderAll();
}

// ═══════════════════════════════════════════════════════════════════════════
// NEWS
// ═══════════════════════════════════════════════════════════════════════════
function startEcoNewsListener(containerId) {
  const c = $(containerId); if (!c) return;
  if (containerId === 'news-eco-dynamic' && unsubEcoNews) unsubEcoNews();
  const refresh = async () => {
    const { data } = await supabase.from('news').select('*').order('created_at', { ascending: false }).limit(50);
    const news = data || [];
    if (news.length === 0) { c.innerHTML = ''; return; }
    c.innerHTML = '';
    news.forEach(n => {
      const a = document.createElement('article'); a.className = 'card';
      a.innerHTML = `<span class="card-badge">${escapeHtml(n.type || '📰')}</span><h3>${escapeHtml(n.title || 'Sans titre')}</h3><p>${escapeHtml(n.content || '')}</p><span class="card-meta">Par ${escapeHtml(n.author_name || 'Admin')} • ${formatDate(n.created_at)}</span>`;
      c.appendChild(a);
    });
  };
  refresh();
  const ch = supabase.channel(`news-${containerId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'news' }, refresh)
    .subscribe();
  if (containerId === 'news-eco-dynamic') unsubEcoNews = () => supabase.removeChannel(ch);
}

// ═══════════════════════════════════════════════════════════════════════════
// FILS
// ═══════════════════════════════════════════════════════════════════════════
async function openFil(filId, contexte) {
  currentFilId = filId;
  const pageName = contexte === 'admin' ? 'fil-detail-admin' : contexte === 'eco' ? 'fil-detail-eco' : 'fil-detail';
  const appName = contexte === 'admin' ? 'app-admin' : contexte === 'eco' ? 'app-ecoutant' : 'app-membre';
  openPage(appName, pageName);
  try {
    const { data } = await supabase.from('fils').select('*').eq('id', filId).maybeSingle();
    if (!data) { notify('Ce fil n\'existe pas encore.', 'info'); currentFilData = { title:'Fil', theme:'' }; }
    else currentFilData = data;

    const tId = pageName === 'fil-detail' ? 'fil-detail-title' : pageName === 'fil-detail-eco' ? 'fil-detail-eco-title' : 'fil-detail-admin-title';
    const sId = pageName === 'fil-detail' ? 'fil-detail-subtitle' : pageName === 'fil-detail-eco' ? 'fil-detail-eco-subtitle' : 'fil-detail-admin-subtitle';
    if ($(tId)) $(tId).textContent = currentFilData.title || 'Fil';
    if ($(sId)) $(sId).textContent = currentFilData.theme || '';

    const btnA = $('btn-add-member-admin');
    if (btnA) {
      btnA.style.display = (aAccesAdmin(currentUserData.role) || peutCreerFilThera(currentUserData.role)) ? 'flex' : 'none';
      if (!btnA.dataset.bound) { btnA.dataset.bound = '1'; btnA.addEventListener('click', () => openAddMemberModal(filId)); }
    }

    bindFilBottomButton(filId, contexte);
    const pId = pageName === 'fil-detail' ? 'fil-posts' : pageName === 'fil-detail-eco' ? 'fil-eco-posts' : 'fil-admin-posts';
    startFilPostsListener(filId, pId);
    setTimeout(() => refreshDemandesEnAttente(filId, pId), 300);
  } catch (e) { notify('Impossible d\'ouvrir.', 'error'); }
}
function bindFilBottomButton(filId, contexte) {
  const ids = { membre:'btn-fil-demande', eco:'btn-fil-eco-demande', admin:'btn-fil-admin-message' };
  const b = $(ids[contexte]); if (!b) return;
  const f = b.cloneNode(true); b.parentNode.replaceChild(f, b);
  if (aAccesAdmin(currentUserData.role)) {
    f.textContent = '✍️ Envoyer un message';
    f.addEventListener('click', () => openAdminEmbedForm(filId));
  } else {
    f.textContent = '✍️ Envoyer une demande';
    f.addEventListener('click', () => openDemandePostModal(filId));
  }
}
function startFilPostsListener(filId, containerId) {
  if (unsubFilPosts) { unsubFilPosts(); unsubFilPosts = null; }
  const c = $(containerId); if (!c) return;
  c.innerHTML = '<p class="empty-state">Chargement…</p>';
  const refresh = async () => {
    const { data, error } = await supabase.from('fil_posts').select('*').eq('fil_id', filId).order('created_at', { ascending: true }).limit(200);
    if (error) { c.innerHTML = '<p class="empty-state">⚠️ Impossible de charger.</p>'; return; }
    if (!data || data.length === 0) { c.innerHTML = '<p class="empty-state">Aucun message pour l\'instant.</p>'; return; }
    c.innerHTML = '';
    data.forEach(p => c.appendChild(buildFilPostEl(p, filId)));
    c.scrollTop = c.scrollHeight;
  };
  refresh();
  const ch = supabase.channel(`fil-posts-${filId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fil_posts', filter: `fil_id=eq.${filId}` }, refresh)
    .subscribe();
  unsubFilPosts = () => supabase.removeChannel(ch);
}
function buildFilPostEl(post, filId) {
  const isOwner = post.author_id === currentUser?.id;
  const canDel = isOwner || aAccesAdmin(currentUserData?.role);
  const color = post.color || currentFilData?.color || '#00E5FF';
  const date = toDate(post.created_at) || new Date();
  const ds = date.toLocaleDateString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
  const reacts = REACTIONS_EMOJIS.map(e => {
    const users = (post.reactions && post.reactions[e]) || {};
    const cnt = Object.keys(users).length;
    const act = !!users[currentUser?.id];
    return `<button class="fil-react-btn ${act?'active':''}" data-emoji="${e}" type="button">${e}<span class="fil-react-count">${cnt>0?cnt:''}</span></button>`;
  }).join('');
  const el = document.createElement('div');
  el.className = 'fil-post';
  el.innerHTML = `
    <div class="fil-post-bar" style="background:${color};"></div>
    <div class="fil-post-content">
      <div class="fil-post-header"><span class="fil-post-author">${escapeHtml(post.author_name || 'Anonyme')}</span><span>${ds}</span></div>
      ${post.title ? `<div class="fil-post-title">${escapeHtml(post.title)}</div>` : ''}
      <div class="fil-post-message">${escapeHtml(post.message || '')}</div>
      ${post.footer ? `<div class="fil-post-footer">${escapeHtml(post.footer)}</div>` : ''}
      <div class="fil-post-actions">${reacts}<button class="fil-react-plus" type="button" title="Réagir">➕</button><button class="fil-comment-btn" type="button" title="Commentaires">💬</button>${canDel ? '<button class="fil-delete-btn" type="button" title="Supprimer">🗑️</button>' : ''}</div>
    </div>`;
  el.querySelectorAll('.fil-react-btn').forEach(b => b.addEventListener('click', () => toggleFilReaction(filId, post.id, b.dataset.emoji)));
  el.querySelector('.fil-react-plus').addEventListener('click', e => { e.stopPropagation(); openReactionPalette(filId, post.id, el.querySelector('.fil-react-plus')); });
  el.querySelector('.fil-comment-btn').addEventListener('click', () => {
    openModal(`<div class="modal" style="max-width:400px;"><div class="modal-header"><div class="modal-title">💬 Commentaires</div><button class="modal-close">×</button></div><div class="modal-body" style="text-align:center;padding:30px 20px;"><svg class="wysp" viewBox="0 0 200 240" style="width:100px;height:120px;"><use href="#wysp-icon"/></svg><p style="margin-top:14px;font-size:14px;color:var(--text-secondary);line-height:1.6;">Wysp code les commentaires 🔨<br>Ça arrive bientôt !</p></div></div>`);
  });
  const del = el.querySelector('.fil-delete-btn');
  if (del) del.addEventListener('click', async () => {
    if (!confirm('Supprimer ce message ?')) return;
    try { await supabase.from('fil_posts').delete().eq('id', post.id); } catch (e) { notify('Erreur', 'error'); }
  });
  return el;
}
function openReactionPalette(filId, postId, anchor) {
  document.querySelector('.reaction-palette')?.remove();
  const p = document.createElement('div');
  p.className = 'reaction-palette';
  p.style.cssText = 'position:fixed;z-index:2000;background:linear-gradient(180deg,rgba(15,37,81,0.99),rgba(10,26,61,0.99));border:1.5px solid var(--border-focus);border-radius:14px;padding:8px;display:flex;gap:4px;box-shadow:0 12px 40px rgba(0,0,0,0.6);';
  p.innerHTML = REACTIONS_EMOJIS.map(e => `<button type="button" style="width:38px;height:38px;border-radius:10px;background:transparent;border:none;font-size:20px;cursor:pointer;color:inherit;transition:transform 0.2s;" onmouseover="this.style.transform='scale(1.25)'" onmouseout="this.style.transform='scale(1)'">${e}</button>`).join('');
  document.body.appendChild(p);
  const r = anchor.getBoundingClientRect();
  p.style.top = Math.max(10, r.top - 56) + 'px';
  p.style.left = Math.min(window.innerWidth - p.offsetWidth - 10, r.left) + 'px';
  p.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', async () => { await toggleFilReaction(filId, postId, REACTIONS_EMOJIS[i]); p.remove(); }));
  const close = e => { if (!p.contains(e.target)) { p.remove(); document.removeEventListener('click', close); } };
  setTimeout(() => document.addEventListener('click', close), 10);
}
async function toggleFilReaction(filId, postId, emoji) {
  if (!currentUser) return;
  try { await supabase.rpc('toggle_fil_reaction', { p_post_id: postId, p_emoji: emoji }); } catch (e) {}
}
function openDemandePostModal(filId) {
  let anonyme = true;
  const ov = openModal(`
    <div class="modal" style="max-width:520px;">
      <div class="modal-header"><div><div class="modal-title">✍️ Envoyer une demande</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Ton message sera validé avant publication.</div></div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label>Publier en tant que</label><div class="journal-privacy-choice">
          <button type="button" class="journal-privacy-option" data-anon="false"><span class="privacy-icon">👤</span><span class="privacy-label">${escapeHtml(currentUserData?.display_name || 'Moi')}</span></button>
          <button type="button" class="journal-privacy-option active" data-anon="true"><span class="privacy-icon">🎭</span><span class="privacy-label">Anonyme</span></button>
        </div></div>
        <div class="field" style="margin-top:14px;"><label>Titre (facultatif)</label><input type="text" id="dpT" maxlength="80"></div>
        <div class="field" style="margin-top:14px;"><label>Ton message</label><textarea id="dpM" style="min-height:140px;" maxlength="1000"></textarea></div>
        <p class="auth-error" id="dpE" style="margin-top:10px;"></p>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="dpS">📩 Envoyer la demande</button></div>
    </div>`);
  ov.querySelectorAll('.journal-privacy-option').forEach(o => o.addEventListener('click', () => {
    ov.querySelectorAll('.journal-privacy-option').forEach(x => x.classList.remove('active'));
    o.classList.add('active'); anonyme = o.dataset.anon === 'true';
  }));
  ov.querySelector('#dpS').addEventListener('click', async () => {
    const err = ov.querySelector('#dpE'), btn = ov.querySelector('#dpS');
    err.textContent = '';
    const title = ov.querySelector('#dpT').value.trim(), message = ov.querySelector('#dpM').value.trim();
    if (!message) { err.textContent = '⚠️ Écris ton message.'; err.style.color = 'var(--error)'; return; }
    btn.disabled = true; btn.textContent = '⏳ Envoi...';
    try {
      if (!currentUser || !currentUser.id) throw new Error('Non connecté');
      const { error } = await supabase.from('demandes_fil').insert({
        fil_id: filId || 'general', author_id: currentUser.id,
        author_name: currentUserData?.display_name || 'Utilisateur',
        anonyme, title: title || '', message, status: 'pending'
      });
      if (error) throw error;
      btn.textContent = '✅ Envoyée !';
      err.textContent = '✅ Ta demande a été envoyée ! Un admin va la valider.';
      err.style.color = 'var(--success)';
      notify('Ta demande a été envoyée !', 'success');
      setTimeout(() => { ov.remove(); const pId = filId === 'general' ? ($('fil-posts') ? 'fil-posts' : $('fil-eco-posts') ? 'fil-eco-posts' : 'fil-admin-posts') : null; if (pId) refreshDemandesEnAttente(filId, pId); }, 1000);
    } catch (e) {
      err.textContent = '❌ Erreur : ' + (e.message || 'réessaie.');
      err.style.color = 'var(--error)';
      btn.disabled = false; btn.textContent = '📩 Envoyer la demande';
    }
  });
}
function refreshDemandesEnAttente(filId, containerId) {
  if (unsubDemandesPerso) { unsubDemandesPerso(); unsubDemandesPerso = null; }
  if (!currentUser) return;
  let container = $(containerId);
  if (!container) container = $('fil-posts') || $('fil-eco-posts') || $('fil-admin-posts');
  if (!container) return;
  const old = $('demandes-perso-block'); if (old) old.remove();

  const refresh = async () => {
    const { data } = await supabase.from('demandes_fil').select('*').eq('author_id', currentUser.id).eq('fil_id', filId || 'general').eq('status', 'pending');
    const demandes = data || [];
    const ex = $('demandes-perso-block'); if (ex) ex.remove();
    if (demandes.length === 0) return;
    const b = document.createElement('div');
    b.id = 'demandes-perso-block';
    b.style.cssText = 'margin-bottom:16px;padding:12px;background:rgba(255,179,71,0.08);border:1.5px dashed rgba(255,179,71,0.5);border-radius:12px;';
    b.innerHTML = `<div style="font-size:12px;font-weight:700;color:var(--warning);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">⏳ Tes demandes en attente</div>${demandes.map(dm => `<div style="padding:10px 12px;background:rgba(10,26,61,0.5);border-radius:8px;margin-bottom:6px;">${dm.title ? `<div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">${escapeHtml(dm.title)}</div>` : ''}<div style="font-size:13px;color:var(--text-secondary);white-space:pre-wrap;">${escapeHtml(dm.message)}</div><div style="font-size:11px;color:var(--text-muted);margin-top:6px;font-style:italic;">Envoyée ${formatDate(dm.created_at)}</div></div>`).join('')}`;
    container.insertBefore(b, container.firstChild);
  };
  refresh();
  const ch = supabase.channel(`demandes-perso-${currentUser.id}-${filId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'demandes_fil', filter: `author_id=eq.${currentUser.id}` }, refresh)
    .subscribe();
  unsubDemandesPerso = () => supabase.removeChannel(ch);
}
function openAdminEmbedForm(filId) {
  let selectedColor = currentFilData?.color || '#00E5FF';
  const COLORS = ['#00E5FF','#A78BFA','#F472B6','#3DDC97','#FB923C','#FFD93D','#E04A5A','#8FA6C7','#5EB0FF'];
  const ov = openModal(`
    <div class="modal" style="max-width:560px;">
      <div class="modal-header"><div><div class="modal-title">✍️ Envoyer un message</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Publication directe.</div></div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label>Titre</label><input type="text" id="efT" maxlength="80"></div>
        <div class="field" style="margin-top:14px;"><label>Message</label><textarea id="efM" maxlength="1000" style="min-height:100px;"></textarea></div>
        <div class="field" style="margin-top:14px;"><label>Mini-texte de fin (facultatif)</label><input type="text" id="efF" maxlength="120"></div>
        <div class="field" style="margin-top:14px;"><label>Couleur</label><div style="display:flex;gap:8px;flex-wrap:wrap;">${COLORS.map(c => `<button type="button" class="color-choice" data-color="${c}" style="width:36px;height:36px;border-radius:50%;background:${c};border:2px solid ${c===selectedColor?'#fff':'transparent'};cursor:pointer;"></button>`).join('')}</div></div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="efS">📩 Publier</button></div>
    </div>`);
  ov.querySelectorAll('.color-choice').forEach(b => b.addEventListener('click', () => {
    ov.querySelectorAll('.color-choice').forEach(x => x.style.borderColor = 'transparent');
    b.style.borderColor = '#fff'; selectedColor = b.dataset.color;
  }));
  ov.querySelector('#efS').addEventListener('click', async () => {
    const title = ov.querySelector('#efT').value.trim(), message = ov.querySelector('#efM').value.trim(), footer = ov.querySelector('#efF').value.trim();
    if (!message) { notify('Écris un message.', 'warning'); return; }
    try {
      const { error } = await supabase.from('fil_posts').insert({
        fil_id: filId, author_id: currentUser.id, author_name: currentUserData?.display_name || 'Admin',
        title: title || '', message, footer: footer || '', color: selectedColor, reactions: {}, is_embed: true
      });
      if (error) throw error;
      ov.remove();
    } catch (e) { notify('Erreur : ' + e.message, 'error'); }
  });
}
function openAddMemberModal(filId) {
  const ov = openModal(`<div class="modal" style="max-width:480px;"><div class="modal-header"><div class="modal-title">➕ Ajouter un membre</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>@pseudo</label><div class="field-input"><span class="field-prefix">@</span><input type="text" id="ami" autocomplete="off"></div><p class="field-hint" id="amh">Tape le pseudo exact.</p></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="ams">Ajouter</button></div></div>`);
  ov.querySelector('#ams').addEventListener('click', async () => {
    const p = ov.querySelector('#ami').value.trim().replace(/^@/, '');
    const h = ov.querySelector('#amh');
    if (!p) { h.textContent = '⚠️ Entre un pseudo.'; h.style.color = 'var(--error)'; return; }
    h.textContent = '🔍...'; h.style.color = 'var(--text-muted)';
    try {
      const { data: userFound } = await supabase.from('users_public').select('id, username').ilike('username', p).maybeSingle();
      if (!userFound) { h.textContent = '❌ Aucun utilisateur.'; h.style.color = 'var(--error)'; return; }
      if (userFound.id === currentUser.id) { h.textContent = '⚠️ C\'est toi.'; h.style.color = 'var(--error)'; return; }
      const { data: filData } = await supabase.from('fils').select('members').eq('id', filId).single();
      const mem = filData?.members || [];
      if (mem.includes(userFound.id)) { h.textContent = '⚠️ Déjà membre.'; h.style.color = 'var(--error)'; return; }
      mem.push(userFound.id);
      await supabase.from('fils').update({ members: mem }).eq('id', filId);
      ov.remove(); notify(`@${userFound.username} ajouté ✅`, 'success');
    } catch (e) { h.textContent = '❌ ' + e.message; h.style.color = 'var(--error)'; }
  });
}
function openCreateFilTheraModal() {
  let selCol = '#00E5FF';
  const COLORS = ['#00E5FF','#A78BFA','#F472B6','#3DDC97','#FB923C','#FFD93D','#E04A5A','#8FA6C7'];
  const ov = openModal(`<div class="modal" style="max-width:560px;"><div class="modal-header"><div class="modal-title">➕ Nouveau fil thérapeutique</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>Titre</label><input type="text" id="ftT" maxlength="80"></div><div class="field" style="margin-top:14px;"><label>Thème</label><input type="text" id="ftTh" maxlength="40"></div><div class="field" style="margin-top:14px;"><label>Description</label><textarea id="ftD" maxlength="500" style="min-height:100px;"></textarea></div><div class="field" style="margin-top:14px;"><label>Mini-texte</label><input type="text" id="ftF" maxlength="120"></div><div class="field" style="margin-top:14px;"><label>Couleur</label><div style="display:flex;gap:8px;flex-wrap:wrap;">${COLORS.map(c => `<button type="button" class="cc" data-color="${c}" style="width:36px;height:36px;border-radius:50%;background:${c};border:2px solid ${c===selCol?'#fff':'transparent'};cursor:pointer;"></button>`).join('')}</div></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="ftS">✨ Créer</button></div></div>`);
  ov.querySelectorAll('.cc').forEach(b => b.addEventListener('click', () => {
    ov.querySelectorAll('.cc').forEach(x => x.style.borderColor = 'transparent');
    b.style.borderColor = '#fff'; selCol = b.dataset.color;
  }));
  ov.querySelector('#ftS').addEventListener('click', async () => {
    const title = ov.querySelector('#ftT').value.trim(), theme = ov.querySelector('#ftTh').value.trim(), desc = ov.querySelector('#ftD').value.trim(), footer = ov.querySelector('#ftF').value.trim();
    if (!title) { notify('Titre obligatoire', 'warning'); return; }
    try {
      const id = crypto.randomUUID ? crypto.randomUUID() : ('thera-' + Date.now());
      const { error } = await supabase.from('fils').insert({
        id, title, theme: theme || 'Thérapie', description: desc, footer, color: selCol,
        type: 'thera', author_name: currentUserData?.display_name || 'Admin', author_id: currentUser.id, members: [], is_system: false
      });
      if (error) throw error;
      ov.remove(); notify('Fil créé ✅', 'success');
    } catch (e) { notify('Erreur : ' + e.message, 'error'); }
  });
}
function loadFilsTheraMembre() {
  const c = $('fils-thera-membre-list'); if (!c) return;
  if (unsubFilsList) unsubFilsList();
  const refresh = async () => {
    if (!currentUser) return;
    const { data } = await supabase.from('fils').select('*').eq('type', 'thera');
    const fils = (data || []).filter(f => (f.members || []).includes(currentUser.id));
    if (fils.length === 0) { c.innerHTML = '<p class="empty-state">Aucun fil thérapeutique rejoint.</p>'; return; }
    c.innerHTML = fils.map(f => renderFilCard(f)).join('');
    c.querySelectorAll('[data-fil-open]').forEach(el => el.addEventListener('click', () => openFil(el.dataset.filOpen, 'membre')));
  };
  refresh();
  const ch = supabase.channel('fils-thera-membre')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fils' }, refresh)
    .subscribe();
  unsubFilsList = () => supabase.removeChannel(ch);
}
function renderFilCard(f) {
  return `<div class="fil-embed" data-fil-open="${f.id}" style="--fil-color:${f.color || '#00E5FF'};cursor:pointer;margin-bottom:12px;"><div class="fil-embed-bar"></div><div class="fil-embed-body"><h3 class="fil-embed-title">${escapeHtml(f.title || '')}</h3><div class="fil-embed-meta"><span class="fil-embed-author">@${escapeHtml(f.author_name || 'system')}</span><span class="fil-embed-theme">${escapeHtml(f.theme || '')}</span><span class="fil-embed-date">${formatDate(f.created_at)}</span></div><p class="fil-embed-desc">${escapeHtml(f.description || '')}</p>${f.footer ? `<p class="fil-embed-footer">${escapeHtml(f.footer)}</p>` : ''}</div></div>`;
}
function loadFilsList(contexte) {
  const id = contexte === 'eco' ? 'fils-thera-eco-list' : 'admin-fils-thera-list';
  const c = $(id); if (!c) return;
  const refresh = async () => {
    const { data } = await supabase.from('fils').select('*').eq('type', 'thera');
    const fils = data || [];
    if (fils.length === 0) { c.innerHTML = '<p class="empty-state">Aucun fil thérapeutique.</p>'; return; }
    c.innerHTML = fils.map(f => renderFilCard(f)).join('');
    c.querySelectorAll('[data-fil-open]').forEach(el => el.addEventListener('click', () => openFil(el.dataset.filOpen, contexte)));
  };
  refresh();
  supabase.channel(`fils-list-${contexte}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fils' }, refresh)
    .subscribe();
}
function setupFilsButtons() {
  const bfg = $('btn-fil-general');
  if (bfg && !bfg.dataset.bound) { bfg.dataset.bound = '1'; bfg.addEventListener('click', () => openFil('general', 'membre')); }
  const ec = document.querySelector('#app-ecoutant [data-page="fils"] .card-pinned');
  if (ec && !ec.dataset.bound) { ec.dataset.bound = '1'; ec.style.cursor = 'pointer'; ec.addEventListener('click', () => openFil('general', 'eco')); }
  ['btn-admin-fil-general:general','btn-admin-fil-perso:personnel','btn-admin-fil-staff:staff'].forEach(p => {
    const [id, fId] = p.split(':'); const b = $(id);
    if (b && !b.dataset.bound) { b.dataset.bound = '1'; b.addEventListener('click', () => openFil(fId, 'admin')); }
  });
  const bc = $('btn-admin-create-fil-thera');
  if (bc && !bc.dataset.bound) { bc.dataset.bound = '1'; bc.addEventListener('click', openCreateFilTheraModal); }
}

// ═══════════════════════════════════════════════════════════════════════════
// PROFIL
// ═══════════════════════════════════════════════════════════════════════════
function applyTheme(t) {
  const theme = t || 'iphax';
  document.body.dataset.theme = theme;
  try { localStorage.setItem('iphax_theme', theme); } catch (e) {}
  if (window.iphaxThemeBg && window.iphaxThemeBg.apply) {
    window.iphaxThemeBg.apply(theme);
  }
}
applyTheme(localStorage.getItem('iphax_theme') || 'iphax');
function joursRestants(ts, jours) { if (!ts) return 0; const l = toMs(ts); const d = (jours * 24 * 60 * 60 * 1000) - (Date.now() - l); if (d <= 0) return 0; return Math.ceil(d / (24 * 60 * 60 * 1000)); }
function renderProfilHeader(id, data) {
  const c = $(id); if (!c || !data) return;
  c.innerHTML = `<div class="profil-avatar" id="${id}-av" title="Changer"><span class="profil-avatar-emoji">${data.avatar || '🌙'}</span><span class="profil-avatar-edit">✏️</span></div><div class="profil-infos"><div class="profil-name">${escapeHtml(data.display_name || 'Utilisateur')}</div><div class="profil-username">@${escapeHtml(data.username || 'inconnu')}</div>${data.bio ? `<div class="profil-bio">${escapeHtml(data.bio)}</div>` : ''}</div>`;
  $(`${id}-av`)?.addEventListener('click', () => openAvatarPicker(data));
}
function refreshProfils() {
  if (!currentUserData) return;
  renderProfilHeader('profil-header', currentUserData);
  renderProfilHeader('profil-eco-header', currentUserData);
  renderProfilHeader('profil-admin-header', currentUserData);
}
function initProfilUI() {
  refreshProfils();
  ['btn-gear','btn-gear-eco','btn-gear-admin'].forEach(id => {
    const b = $(id);
    if (b && !b.dataset.bound) {
      b.dataset.bound = '1';
      b.addEventListener('click', (e) => { e.preventDefault(); openSettingsModal(); });
      b.addEventListener('touchstart', (e) => { e.preventDefault(); openSettingsModal(); }, { passive: false });
    }
  });
}
function openAvatarPicker(data) {
  const cur = data.avatar || '🌙';
  const ov = openModal(`<div class="modal" style="max-width:420px;"><div class="modal-header"><div class="modal-title">🖼️ Avatar</div><button class="modal-close">×</button></div><div class="modal-body"><div class="avatar-grid">${AVATARS.map(a => `<button class="avatar-choice ${a===cur?'selected':''}" data-avatar="${a}">${a}</button>`).join('')}</div></div></div>`);
  ov.querySelectorAll('.avatar-choice').forEach(b => b.addEventListener('click', async () => {
    try {
      const { error } = await supabase.from('profiles').update({ avatar: b.dataset.avatar }).eq('id', currentUser.id);
      if (error) throw error;
      currentUserData.avatar = b.dataset.avatar;
      ov.remove(); refreshProfils();
    } catch (e) { notify('Erreur', 'error'); }
  }));
}
function openEditDisplayName() {
  const cur = currentUserData.display_name || '';
  const j = joursRestants(currentUserData.last_display_name_change, 7);
  if (j > 0) { notify(`Attends encore ${j} jour(s).`, 'warning'); return; }
  const ov = openModal(`<div class="modal" style="max-width:480px;"><div class="modal-header"><div class="modal-title">✏️ Nom d'affichage</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>1x/7j</label><input type="text" id="dn" value="${escapeHtml(cur)}" maxlength="30"></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="dns">💾</button></div></div>`);
  ov.querySelector('#dns').addEventListener('click', async () => {
    const v = ov.querySelector('#dn').value.trim();
    if (!v) { notify('Entre un nom.', 'warning'); return; }
    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from('profiles').update({ display_name: v, last_display_name_change: now }).eq('id', currentUser.id);
      if (error) throw error;
      currentUserData.display_name = v; currentUserData.last_display_name_change = now;
      ov.remove(); refreshProfils(); notify('Enregistré ✅', 'success');
    } catch (e) { notify('Erreur', 'error'); }
  });
}
function openEditUsername() {
  const cur = currentUserData.username || '';
  const j = joursRestants(currentUserData.last_username_change, 30);
  if (j > 0) { notify(`Attends encore ${j} jour(s).`, 'warning'); return; }
  const ov = openModal(`<div class="modal" style="max-width:480px;"><div class="modal-header"><div class="modal-title">✏️ Nom d'utilisateur</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>1x/30j</label><div class="field-input"><span class="field-prefix">@</span><input type="text" id="un" value="${escapeHtml(cur)}" autocomplete="off"></div><p class="field-hint" id="unh">3-24 car.</p></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="uns">💾</button></div></div>`);
  ov.querySelector('#uns').addEventListener('click', async () => {
    const v = ov.querySelector('#un').value.trim(); const h = ov.querySelector('#unh');
    if (!/^[A-Za-z][A-Za-z0-9._-]{2,23}$/.test(v)) { h.textContent = '⚠️ Invalide.'; h.style.color = 'var(--error)'; return; }
    if (v.toLowerCase() === cur.toLowerCase()) { ov.remove(); return; }
    h.textContent = '🔍...'; h.style.color = 'var(--text-muted)';
    try {
      const { data: available } = await supabase.rpc('is_username_available', { p_username: v, p_exclude_uid: currentUser.id });
      if (available === false) { h.textContent = '❌ Déjà pris.'; h.style.color = 'var(--error)'; return; }
      const now = new Date().toISOString();
      const { error } = await supabase.from('profiles').update({ username: v, last_username_change: now }).eq('id', currentUser.id);
      if (error) throw error;
      currentUserData.username = v; currentUserData.last_username_change = now;
      ov.remove(); refreshProfils(); notify('Enregistré ✅', 'success');
    } catch (e) { h.textContent = '❌ Erreur.'; h.style.color = 'var(--error)'; }
  });
}
function openEditBio() {
  const cur = currentUserData.bio || '';
  const ov = openModal(`<div class="modal" style="max-width:480px;"><div class="modal-header"><div class="modal-title">📝 Bio</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>150 car. max</label><textarea id="bio" maxlength="150" style="min-height:100px;">${escapeHtml(cur)}</textarea><div class="bio-counter" id="bc">${cur.length}/150</div></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="bs">💾</button></div></div>`);
  const ta = ov.querySelector('#bio'), bc = ov.querySelector('#bc');
  ta.addEventListener('input', () => bc.textContent = `${ta.value.length}/150`);
  ov.querySelector('#bs').addEventListener('click', async () => {
    const v = ta.value.trim();
    try {
      const { error } = await supabase.from('profiles').update({ bio: v || null }).eq('id', currentUser.id);
      if (error) throw error;
      currentUserData.bio = v; ov.remove(); refreshProfils(); notify('Enregistré ✅', 'success');
    } catch (e) { notify('Erreur', 'error'); }
  });
}
function openChangePassword() {
  const ov = openModal(`<div class="modal" style="max-width:480px;"><div class="modal-header"><div class="modal-title">🔑 Mot de passe</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>Actuel</label><div class="field-input"><input type="password" id="pc" autocomplete="current-password"></div></div><div class="field" style="margin-top:14px;"><label>Nouveau</label><div class="field-input"><input type="password" id="pn" autocomplete="new-password"></div></div><div class="field" style="margin-top:14px;"><label>Confirmer</label><div class="field-input"><input type="password" id="pf" autocomplete="new-password"></div></div><p class="auth-error" id="pe" style="margin-top:12px;"></p></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="ps">💾</button></div></div>`);
  ov.querySelector('#ps').addEventListener('click', async () => {
    const c = ov.querySelector('#pc').value, n = ov.querySelector('#pn').value, f = ov.querySelector('#pf').value;
    const e = ov.querySelector('#pe'); e.textContent = '';
    if (!c) { e.textContent = '⚠️ Actuel requis.'; return; }
    if (n.length < 8) { e.textContent = '⚠️ 8 car. min.'; return; }
    if (!/[A-Za-z]/.test(n) || !/[0-9]/.test(n)) { e.textContent = '⚠️ 1 lettre + 1 chiffre.'; return; }
    if (n !== f) { e.textContent = '⚠️ Ne correspondent pas.'; return; }
    try {
      e.textContent = '🔍...'; e.style.color = 'var(--text-muted)';
      const { error: authErr } = await supabase.auth.signInWithPassword({ email: currentUser.email, password: c });
      if (authErr) { e.style.color = 'var(--error)'; e.textContent = '❌ Actuel incorrect.'; return; }
      const { error: updErr } = await supabase.auth.updateUser({ password: n });
      if (updErr) throw updErr;
      ov.remove(); notify('Mot de passe changé ✅', 'success');
    } catch (err) { e.style.color = 'var(--error)'; e.textContent = '❌ ' + (err.message || 'Erreur'); }
  });
}
function openCustomTheme() {
  openModal(`
    <div class="modal" style="max-width:460px;">
      <div class="modal-header"><div class="modal-title">🎨 Thème personnalisé</div><button class="modal-close">×</button></div>
      <div class="modal-body" style="text-align:center;padding:30px 20px;">
        <svg class="wysp" viewBox="0 0 200 240" style="width:130px;height:156px;margin:0 auto;"><use href="#wysp-icon"/></svg>
        <h3 style="font-size:18px;font-weight:800;color:var(--text-primary);margin-top:18px;letter-spacing:-0.3px;">Chut…</h3>
        <p style="margin-top:10px;font-size:14px;color:var(--text-secondary);line-height:1.6;">Wysp prépare une nouvelle fonctionnalité de personnalisation 🔨</p>
        <p style="margin-top:14px;font-size:12.5px;color:var(--text-muted);">⏳ Bientôt disponible</p>
      </div>
    </div>
  `);
}
function openSettingsModal() {
  const curT = localStorage.getItem('iphax_theme') || 'iphax';
  const ov = openModal(`
    <div class="modal" style="max-width:520px;">
      <div class="modal-header"><div class="modal-title">⚙️ Paramètres</div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label style="font-size:14px;color:var(--text-primary);font-weight:600;">🎨 Thème</label><div class="theme-grid">${THEMES.map(t => `<div><button class="theme-choice ${t.id===curT?'selected':''}" data-theme="${t.id}" style="background:linear-gradient(135deg,${t.colors[0]},${t.colors[1]},${t.colors[2]});"></button><div class="theme-label">${t.label}</div></div>`).join('')}<div><button class="theme-choice theme-choice-custom" id="theme-custom" style="background:linear-gradient(135deg,#888,#ccc,#fff);display:flex;align-items:center;justify-content:center;font-size:22px;">🎨</button><div class="theme-label">Personnalisé</div></div></div></div>
        <div class="field" style="margin-top:24px;"><label style="font-size:14px;color:var(--text-primary);font-weight:600;">👤 Profil</label>
          <button class="btn btn-ghost btn-full" id="s-dn" style="justify-content:flex-start;">✏️ Nom d'affichage</button>
          <button class="btn btn-ghost btn-full" id="s-un" style="justify-content:flex-start;margin-top:8px;">👤 Nom d'utilisateur</button>
          <button class="btn btn-ghost btn-full" id="s-bio" style="justify-content:flex-start;margin-top:8px;">📝 Bio</button>
        </div>
        <div class="field" style="margin-top:24px;"><label style="font-size:14px;color:var(--text-primary);font-weight:600;">🔐 Sécurité</label>
          <button class="btn btn-ghost btn-full" id="s-pw" style="justify-content:flex-start;">🔑 Changer mot de passe</button>
        </div>
        <div class="field" style="margin-top:24px;"><label style="font-size:14px;color:var(--text-primary);font-weight:600;">🎬 À propos</label>
          <button class="btn btn-ghost btn-full" id="s-guide" style="justify-content:flex-start;">👋 Revoir le guide</button>
          <button class="btn btn-ghost btn-full" id="s-credits" style="justify-content:flex-start;margin-top:8px;">🎬 Voir les crédits</button>
        </div>
        <div class="field" style="margin-top:24px;"><label style="font-size:14px;color:var(--text-primary);font-weight:600;">ℹ️ Infos</label>
          <div style="padding:12px;background:rgba(10,26,61,0.5);border-radius:var(--radius-sm);font-size:13px;color:var(--text-secondary);">📧 ${escapeHtml(currentUserData?.email || '—')}<br>🎂 ${escapeHtml(currentUserData?.birthdate || '—')}</div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="s-reset" style="flex:1;">🔄 Reset thème</button>
        <button class="btn btn-ghost" id="s-lo" style="flex:1;">🚪 Déconnexion</button>
      </div>
    </div>`);
  ov.querySelectorAll('.theme-choice').forEach(b => {
    if (b.id === 'theme-custom') return;
    b.addEventListener('click', async () => {
      const c = b.dataset.theme; applyTheme(c);
      ov.querySelectorAll('.theme-choice').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      try {
        const { error } = await supabase.from('profiles').update({ theme: c }).eq('id', currentUser.id);
        if (error) throw error;
        currentUserData.theme = c;
        notify('Thème enregistré ✅', 'success');
      } catch (e) { notify('Erreur sauvegarde : ' + e.message, 'error'); }
    });
  });
  ov.querySelector('#theme-custom')?.addEventListener('click', () => { ov.remove(); setTimeout(openCustomTheme, 150); });
  ov.querySelector('#s-dn').addEventListener('click', () => { ov.remove(); setTimeout(openEditDisplayName, 150); });
  ov.querySelector('#s-un').addEventListener('click', () => { ov.remove(); setTimeout(openEditUsername, 150); });
  ov.querySelector('#s-bio').addEventListener('click', () => { ov.remove(); setTimeout(openEditBio, 150); });
  ov.querySelector('#s-pw').addEventListener('click', () => { ov.remove(); setTimeout(openChangePassword, 150); });
  ov.querySelector('#s-guide').addEventListener('click', () => { ov.remove(); setTimeout(() => openOnboardingGuide(true), 150); });
  ov.querySelector('#s-credits').addEventListener('click', () => {
    ov.remove();
    setTimeout(() => {
      if (window.iphaxCredits && typeof window.iphaxCredits.show === 'function') {
        window.iphaxCredits.show(() => {
          const profilActif = document.querySelector('.screen.active');
          if (profilActif) profilActif.classList.add('active');
        });
      }
    }, 150);
  });
  ov.querySelector('#s-reset').addEventListener('click', () => {
    localStorage.removeItem('iphax_theme');
    notify('Thème réinitialisé ✅', 'success');
    setTimeout(() => location.reload(), 500);
  });
  ov.querySelector('#s-lo').addEventListener('click', () => { ov.remove(); handleLogout(); });
}
function handleLogout() {
  if (!confirm('Se déconnecter ?')) return;
  supabase.auth.signOut().then(() => {
    currentUser = null; currentUserData = null;
    [memberChatUnsub, ecoChatUnsub, unsubEcoAttente, unsubEcoMes, unsubEcoResolues, unsubAdminNews, unsubEcoNews, unsubAdminDemandes, unsubFilPosts, unsubFilsList, unsubDemandesPerso].forEach(u => { if (typeof u === 'function') u(); });
    showScreen('screen-intro');
  });
}
$('btn-logout')?.addEventListener('click', handleLogout);
$('btn-logout-eco')?.addEventListener('click', handleLogout);

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN
// ═══════════════════════════════════════════════════════════════════════════
function initAdmin() {
  initProfilUI(); setupFilsButtons();
  ['admin-panel-tabs','admin-sup-tabs','dev-tabs'].forEach(id => {
    const c = $(id); if (!c || c.dataset.bound) return; c.dataset.bound = '1';
    const tabs = c.querySelectorAll('.mini-tab'), ind = c.querySelector('.mini-tab-indicator');
    tabs.forEach((t, i) => t.addEventListener('click', () => {
      tabs.forEach(x => x.classList.remove('active')); t.classList.add('active');
      c.dataset.active = t.dataset.mini;
      if (ind) { const n = tabs.length; ind.style.width = `calc(${100/n}% - ${(8/n)}px)`; ind.style.transform = `translateX(calc(100% * ${i}))`; }
      const p = c.closest('.page');
      if (p) { p.querySelectorAll('.mini-content').forEach(x => x.classList.remove('active')); const cc = p.querySelector(`.mini-content[data-mini-content="${t.dataset.mini}"]`); if (cc) cc.classList.add('active'); }
    }));
  });
  document.querySelectorAll('#app-admin .mini-content[data-mini-content="actives"] .filter').forEach(btn => {
    if (btn.dataset.bound) return; btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.filter').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      adminConvFilter = btn.textContent.trim();
      loadAdminConvs();
    });
  });

  loadAdminNews(); loadAdminDemandes(); loadAdminMembres(''); loadAdminEcoutants(''); loadAdminConvs(); loadAdminSignalements();
  ['admin-search-membres','admin-search-ecoutants','admin-search-users'].forEach(id => {
    const i = $(id); if (!i || i.dataset.bound) return; i.dataset.bound = '1';
    i.addEventListener('input', e => {
      const v = e.target.value;
      if (id === 'admin-search-membres') loadAdminMembres(v);
      if (id === 'admin-search-ecoutants') loadAdminEcoutants(v);
      if (id === 'admin-search-users') loadAdminUsersSearch(v);
    });
  });
  const bn = $('btn-admin-new-news');
  if (bn && !bn.dataset.bound) { bn.dataset.bound = '1'; bn.addEventListener('click', openCreateNewsModal); }
  loadFilsList('admin');
  loadDevStats();
  bindDevTabs();

  const devSearch = $('dev-search-users');
  if (devSearch && !devSearch.dataset.bound) {
    devSearch.dataset.bound = '1';
    devSearch.addEventListener('input', e => loadDevUsers(e.target.value));
  }
}
function openCreateNewsModal() {
  const ov = openModal(`<div class="modal" style="max-width:520px;"><div class="modal-header"><div class="modal-title">📰 Nouvelle annonce</div><button class="modal-close">×</button></div><div class="modal-body"><div class="field"><label>Type</label><select id="nt" style="width:100%;padding:12px;background:var(--bg-input);border:1.5px solid var(--border);border-radius:var(--radius-md);color:var(--text-primary);font-family:inherit;"><option value="📰 Annonce">📰 Annonce</option><option value="🎉 Événement">🎉 Événement</option><option value="💬 Témoignage">💬 Témoignage</option><option value="🆕 Nouveau contenu">🆕 Nouveau contenu</option><option value="📌 Épinglé">📌 Épinglé</option></select></div><div class="field" style="margin-top:14px;"><label>Destinataires</label><select id="ncible" style="width:100%;padding:12px;background:var(--bg-input);border:1.5px solid var(--border);border-radius:var(--radius-md);color:var(--text-primary);font-family:inherit;"><option value="Tous">🌐 Tous les membres d'Iphax</option><option value="Membres">👤 Utilisateurs uniquement</option><option value="Écoutants">🧑‍⚕️ Écoutants uniquement</option><option value="Pros">🎓 Professionnels uniquement</option></select></div><div class="field" style="margin-top:14px;"><label>Titre</label><input type="text" id="nti" maxlength="100"></div><div class="field" style="margin-top:14px;"><label>Contenu</label><textarea id="nc" style="min-height:140px;"></textarea></div></div><div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="ns">Publier</button></div></div>`);
  ov.querySelector('#ns').addEventListener('click', async () => {
    const type = ov.querySelector('#nt').value, cible = ov.querySelector('#ncible').value, title = ov.querySelector('#nti').value.trim(), content = ov.querySelector('#nc').value.trim();
    if (!title || !content) { notify('Titre + contenu obligatoires', 'warning'); return; }
    try {
      const { error } = await supabase.from('news').insert({
        type: `${type} (${cible})`, title, content, author_id: currentUser.id, author_name: currentUserData?.display_name || 'Admin'
      });
      if (error) throw error;
      ov.remove(); notify('Annonce publiée ✅', 'success');
    } catch (e) { notify('Erreur : ' + e.message, 'error'); }
  });
}
function loadAdminNews() {
  const c = $('admin-news-list'); if (!c) return;
  if (unsubAdminNews) unsubAdminNews();
  const refresh = async () => {
    const { data } = await supabase.from('news').select('*').order('created_at', { ascending: false }).limit(50);
    const news = data || [];
    if (news.length === 0) { c.innerHTML = '<p class="empty-state">Aucune news.</p>'; return; }
    c.innerHTML = '';
    news.forEach(n => {
      const a = document.createElement('article'); a.className = 'card';
      a.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><span class="card-badge">${escapeHtml(n.type || '📰')}</span><button class="nd" data-id="${n.id}" style="background:transparent;border:none;color:var(--error);cursor:pointer;font-size:16px;padding:2px 6px;">🗑️</button></div><h3>${escapeHtml(n.title || 'Sans titre')}</h3><p>${escapeHtml(n.content || '')}</p><span class="card-meta">Par ${escapeHtml(n.author_name || 'Admin')} • ${formatDate(n.created_at)}</span>`;
      c.appendChild(a);
    });
    c.querySelectorAll('.nd').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Supprimer cette news ?')) return;
      try { await supabase.from('news').delete().eq('id', b.dataset.id); await logAction('delete', `<strong>${escapeHtml(currentUserData?.display_name || 'Admin')}</strong> a supprimé une news`); } catch (e) { notify('Erreur', 'error'); }
    }));
  };
  refresh();
  const ch = supabase.channel('admin-news')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'news' }, refresh)
    .subscribe();
  unsubAdminNews = () => supabase.removeChannel(ch);
}
function loadAdminDemandes() {
  const c = $('admin-demandes-list'); if (!c) return;
  if (unsubAdminDemandes) unsubAdminDemandes();
  const refresh = async () => {
    const { data } = await supabase.from('demandes_fil').select('*').order('created_at', { ascending: false });
    if (!data || data.length === 0) { c.innerHTML = '<p class="empty-state">Aucune demande ✨</p>'; return; }
    c.innerHTML = '';
    data.forEach(dm => {
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `<span class="card-badge">${dm.anonyme ? '🎭 Anonyme' : '👤 ' + escapeHtml(dm.author_name || 'Membre')}</span>${dm.title ? `<h3>${escapeHtml(dm.title)}</h3>` : ''}<p>${escapeHtml(dm.message || '')}</p><span class="card-meta">Fil : ${escapeHtml(dm.fil_id || 'general')}</span><div style="display:flex;gap:8px;margin-top:12px;"><button class="btn btn-primary btn-small" data-action="valider" data-id="${dm.id}">✅ Publier</button><button class="btn btn-danger btn-small" data-action="refuser" data-id="${dm.id}">❌ Refuser</button></div>`;
      c.appendChild(card);
    });
    c.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.id, a = b.dataset.action;
      b.disabled = true; b.textContent = '⏳...';
      try {
        if (a === 'valider') {
          const { data: dm } = await supabase.from('demandes_fil').select('*').eq('id', id).maybeSingle();
          if (dm) {
            await supabase.from('fil_posts').insert({
              fil_id: dm.fil_id || 'general', author_id: dm.author_id || null,
              author_name: dm.anonyme ? 'Anonyme' : (dm.author_name || 'Membre'),
              title: dm.title || '', message: dm.message || '', reactions: {}, is_embed: false
            });
          }
        }
        await supabase.from('demandes_fil').delete().eq('id', id);
        notify(a === 'valider' ? 'Publié ✅' : 'Refusé', a === 'valider' ? 'success' : 'info');
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    }));
  };
  refresh();
  const ch = supabase.channel('admin-demandes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'demandes_fil' }, refresh)
    .subscribe();
  unsubAdminDemandes = () => supabase.removeChannel(ch);
}
async function loadAdminMembres(search) {
  const c = $('admin-membres-list'); if (!c) return;
  try {
    const { data } = await supabase.from('profiles').select('*').eq('role', 'membre').limit(200);
    const u = data || [];
    const f = search ? u.filter(x => (x.username||'').toLowerCase().includes(search.toLowerCase()) || (x.display_name||'').toLowerCase().includes(search.toLowerCase())) : u;
    if (f.length === 0) { c.innerHTML = '<p class="empty-state">Aucun membre.</p>'; return; }
    c.innerHTML = f.map(x => `<div class="admin-user-card" data-uid="${x.id}"><div class="admin-user-avatar">${x.avatar || '👤'}</div><div class="admin-user-infos"><div class="admin-user-name">${escapeHtml(x.display_name || 'Sans nom')}</div><div class="admin-user-meta">@${escapeHtml(x.username || 'inconnu')}</div></div><span class="admin-role-badge">${x.role || 'membre'}</span></div>`).join('');
  } catch (e) { c.innerHTML = '<p class="empty-state">Impossible de charger.</p>'; }
}
async function loadAdminEcoutants(search) {
  const c = $('admin-ecoutants-list'); if (!c) return;
  try {
    const { data } = await supabase.from('profiles').select('*').in('role', ['ecoutant','responsable','chef_service']).limit(200);
    const u = data || [];
    const f = search ? u.filter(x => (x.username||'').toLowerCase().includes(search.toLowerCase()) || (x.display_name||'').toLowerCase().includes(search.toLowerCase())) : u;
    if (f.length === 0) { c.innerHTML = '<p class="empty-state">Aucun écoutant.</p>'; return; }
    c.innerHTML = f.map(x => `<div class="admin-user-card" data-uid="${x.id}"><div class="admin-user-avatar">${x.avatar || '🧑‍⚕️'}</div><div class="admin-user-infos"><div class="admin-user-name">${escapeHtml(x.display_name || 'Sans nom')}</div><div class="admin-user-meta">@${escapeHtml(x.username || 'inconnu')}</div></div><span class="admin-role-badge">${x.role || 'ecoutant'}</span></div>`).join('');
  } catch (e) { c.innerHTML = '<p class="empty-state">Impossible de charger.</p>'; }
}
async function loadAdminConvs() {
  const c = $('admin-convs-list'); if (!c) return;
  try {
    const { data } = await supabase.from('conversations').select('*').in('status', ['waiting','claimed']).limit(100);
    let convs = (data || []).sort((a, b) => (b.urgence || 0) - (a.urgence || 0));
    if (adminConvFilter.includes('5')) convs = convs.filter(x => x.urgence === 5);
    else if (adminConvFilter.includes('4')) convs = convs.filter(x => x.urgence === 4);
    if (convs.length === 0) { c.innerHTML = '<p class="empty-state">Aucune conversation active ✨</p>'; return; }
    c.innerHTML = convs.map(x => {
      const urg = x.urgence || 0;
      const stars = '🔴'.repeat(urg) + '⚪'.repeat(5 - urg);
      const st = x.status === 'waiting' ? '⏳ En attente' : '💚 ' + (x.claimed_by_name || 'En cours');
      return `<div class="conv-card ${urg >= 4 ? 'conv-urgent' : ''}"><div class="conv-info"><div class="conv-header-row"><span class="conv-name">${escapeHtml(x.member_name || 'Membre')}</span><span class="conv-urgency">${stars}</span></div><span class="conv-username">@${escapeHtml(x.member_username || '')} · ${st}</span>${x.motif ? `<span class="conv-motif">🎯 ${escapeHtml(x.motif)}</span>` : ''}</div></div>`;
    }).join('');
  } catch (e) { c.innerHTML = '<p class="empty-state">Impossible de charger.</p>'; }
}
async function loadAdminSignalements() {
  const c = $('admin-signalements-list'); if (!c) return;
  try {
    const { data } = await supabase.from('signalements').select('*').eq('status', 'pending').order('created_at', { ascending: false });
    if (!data || data.length === 0) { c.innerHTML = '<p class="empty-state">Aucun signalement ✨</p>'; return; }
    c.innerHTML = '';
    data.forEach(sg => {
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `
        <span class="card-badge" style="background:rgba(255,107,122,0.15);color:var(--error);">🚨 Signalement</span>
        <h3>${escapeHtml(sg.member_name || 'Membre')}</h3>
        <p><strong>Raison :</strong> ${escapeHtml(sg.raison || '')}</p>
        <span class="card-meta">Signalé par ${escapeHtml(sg.ecoutant_name || 'Écoutant')}</span>
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button class="btn btn-primary btn-small" data-asig="ok" data-id="${sg.id}">✅ Traité</button>
          <button class="btn btn-danger btn-small" data-asig="del" data-id="${sg.id}">🗑️ Supprimer</button>
        </div>`;
      c.appendChild(card);
    });
    c.querySelectorAll('[data-asig]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.id, act = btn.dataset.asig;
      btn.disabled = true; btn.textContent = '⏳...';
      try {
        if (act === 'ok') {
          await supabase.from('signalements').update({
            status: 'handled', handled_at: new Date().toISOString(),
            handled_by: currentUser.id, handled_by_name: currentUserData?.display_name || 'Admin'
          }).eq('id', id);
        } else {
          await supabase.from('signalements').delete().eq('id', id);
        }
        notify('Fait ✅', 'success');
        loadAdminSignalements();
      } catch (e) { notify('Erreur', 'error'); btn.disabled = false; }
    }));
  } catch (e) { c.innerHTML = '<p class="empty-state">Impossible de charger.</p>'; }
}
async function loadAdminUsersSearch(search) {
  const c = $('admin-users-results'); if (!c) return;
  if (!search || search.length < 2) { c.innerHTML = '<p class="empty-state">Tape au moins 2 lettres</p>'; return; }
  try {
    const { data } = await supabase.from('profiles').select('*').limit(200);
    const r = (data || []).filter(u => (u.username||'').toLowerCase().includes(search.toLowerCase()) || (u.display_name||'').toLowerCase().includes(search.toLowerCase()));
    if (r.length === 0) { c.innerHTML = '<p class="empty-state">Aucun résultat</p>'; return; }
    c.innerHTML = r.map(x => `<div class="admin-user-card" data-uid="${x.id}" data-name="${escapeHtml(x.display_name || x.username || 'User')}"><div class="admin-user-avatar">${x.avatar || '👤'}</div><div class="admin-user-infos"><div class="admin-user-name">${escapeHtml(x.display_name || 'Sans nom')}</div><div class="admin-user-meta">@${escapeHtml(x.username || 'inconnu')}</div></div><span class="admin-role-badge">${x.role || 'membre'}</span></div>`).join('');
    c.querySelectorAll('.admin-user-card').forEach(card => card.addEventListener('click', () => notify('Chat admin ↔ ' + card.dataset.name + ' — à venir.', 'info')));
  } catch (e) {}
}

// ═══════════════════════════════════════════════════════════════════════════
// PANEL DEV — DASHBOARD & RÔLES & LOGS
// ═══════════════════════════════════════════════════════════════════════════
async function loadDevStats() {
  const c = $('dev-stats'); if (!c) return;
  c.innerHTML = '<p class="empty-state">Chargement…</p>';
  try {
    const [usersRes, convsRes, newsRes, sigRes, demRes] = await Promise.all([
      supabase.from('profiles').select('role').limit(500),
      supabase.from('conversations').select('status, created_at, claimed_at').limit(500),
      supabase.from('news').select('id', { count: 'exact', head: true }),
      supabase.from('signalements').select('status').limit(500),
      supabase.from('demandes_fil').select('status').limit(500)
    ]);
    const users = usersRes.data || [], convs = convsRes.data || [], sigs = sigRes.data || [], dems = demRes.data || [];
    const nbEcoutants = users.filter(u => estEcoutant(u.role)).length;
    const convWaiting = convs.filter(x => x.status === 'waiting').length;
    const convResolved = convs.filter(x => x.status === 'resolved').length;
    const sigPending = sigs.filter(x => x.status === 'pending').length;
    const demPending = dems.filter(x => x.status === 'pending').length;

    const waits = convs.filter(x => x.claimed_at && x.created_at).map(x => (toMs(x.claimed_at) - toMs(x.created_at)) / 60000).filter(m => m >= 0);
    const avgWait = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) + ' min' : '—';

    c.innerHTML = `
      <div class="dev-stat-card"><div class="dev-stat-icon">👥</div><div class="dev-stat-value">${users.length}</div><div class="dev-stat-label">Utilisateurs</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">💬</div><div class="dev-stat-value">${convs.length}</div><div class="dev-stat-label">Conversations</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">🧑‍⚕️</div><div class="dev-stat-value">${nbEcoutants}</div><div class="dev-stat-label">Écoutants</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">⏱️</div><div class="dev-stat-value">${avgWait}</div><div class="dev-stat-label">Attente moyenne</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">🔥</div><div class="dev-stat-value">${convWaiting}</div><div class="dev-stat-label">En attente</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">🚨</div><div class="dev-stat-value">${sigPending}</div><div class="dev-stat-label">Signalements</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">📥</div><div class="dev-stat-value">${demPending}</div><div class="dev-stat-label">Demandes</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">📰</div><div class="dev-stat-value">${newsRes.count || 0}</div><div class="dev-stat-label">News publiées</div></div>
      <div class="dev-stat-card"><div class="dev-stat-icon">✅</div><div class="dev-stat-value">${convResolved}</div><div class="dev-stat-label">Convs résolues</div></div>
    `;
  } catch (e) {
    console.error(e);
    c.innerHTML = '<p class="empty-state">⚠️ Impossible de charger les stats.</p>';
  }
}

const DEV_ROLES_LIST = [
  { id: 'membre', label: '👤 Membre' }, { id: 'ecoutant', label: '🧑‍⚕️ Écoutant' },
  { id: 'responsable', label: '🎓 Responsable' }, { id: 'chef_service', label: '🏅 Chef de service' },
  { id: 'moderateur', label: '🛡️ Modérateur' }, { id: 'admin', label: '🔧 Admin' },
  { id: 'dev', label: '💻 Dev' }, { id: 'fondateur', label: '👑 Fondateur' }
];
function peutChangerRoles() { const r = currentUserData?.role; return r === 'fondateur' || estDev(r); }

async function loadDevUsers(search) {
  const c = $('dev-users-list'); if (!c) return;
  if (!peutChangerRoles()) { c.innerHTML = '<p class="empty-state">🚫 Accès réservé aux Devs / Fondateurs.</p>'; return; }
  if (!search || search.length < 2) { c.innerHTML = '<p class="empty-state">Tape au moins 2 lettres</p>'; return; }
  c.innerHTML = '<p class="empty-state">Recherche…</p>';
  try {
    const { data } = await supabase.from('profiles').select('*').limit(300);
    const s = search.toLowerCase();
    const found = (data || []).filter(u => (u.username || '').toLowerCase().includes(s) || (u.display_name || '').toLowerCase().includes(s));
    if (found.length === 0) { c.innerHTML = '<p class="empty-state">Aucun résultat</p>'; return; }

    c.innerHTML = found.map(u => {
      const isMe = u.id === currentUser.id;
      const options = DEV_ROLES_LIST.map(r => `<option value="${r.id}" ${u.role === r.id ? 'selected' : ''}>${r.label}</option>`).join('');
      return `
        <div class="admin-user-card">
          <div class="admin-user-avatar">${u.avatar || '👤'}</div>
          <div class="admin-user-infos">
            <div class="admin-user-name">${escapeHtml(u.display_name || 'Sans nom')}</div>
            <div class="admin-user-meta">@${escapeHtml(u.username || 'inconnu')}</div>
          </div>
          <div class="dev-user-actions">
            <select class="dev-role-select" data-uid="${u.id}" data-old-role="${u.role || 'membre'}" data-uname="${escapeHtml(u.display_name || u.username || 'utilisateur')}" ${isMe ? 'disabled title="Impossible de modifier ton propre rôle"' : ''}>${options}</select>
          </div>
        </div>
      `;
    }).join('');

    c.querySelectorAll('.dev-role-select').forEach(sel => {
      sel.addEventListener('change', async () => {
        const uid = sel.dataset.uid, oldRole = sel.dataset.oldRole, newRole = sel.value, uname = sel.dataset.uname;
        if (newRole === oldRole) return;
        const ok = confirm(`Changer le rôle de ${uname} ?\n\n${LABELS_ROLES[oldRole] || oldRole} → ${LABELS_ROLES[newRole] || newRole}`);
        if (!ok) { sel.value = oldRole; return; }
        sel.disabled = true;
        try {
          const { error } = await supabase.from('profiles').update({
            role: newRole, role_changed_at: new Date().toISOString(),
            role_changed_by: currentUser.id, role_changed_by_name: currentUserData?.display_name || 'Dev'
          }).eq('id', uid);
          if (error) throw error;
          await logAction('role',
            `<strong>${escapeHtml(currentUserData?.display_name || 'Dev')}</strong> a changé le rôle de <strong>${escapeHtml(uname)}</strong> : ${LABELS_ROLES[oldRole] || oldRole} → <strong>${LABELS_ROLES[newRole] || newRole}</strong>`,
            { targetUid: uid, oldRole, newRole });
          sel.dataset.oldRole = newRole;
          notify(`Rôle mis à jour : ${LABELS_ROLES[newRole] || newRole}`, 'success');
        } catch (e) { sel.value = oldRole; notify('Erreur : ' + e.message, 'error'); }
        finally { sel.disabled = false; }
      });
    });
  } catch (e) { c.innerHTML = '<p class="empty-state">⚠️ Erreur de recherche.</p>'; }
}

let unsubDevLogs = null, devLogsCache = [], devLogsFilter = 'all';
const DEV_LOG_ICONS = { role: '👥', delete: '🗑️', signalement: '🚨', conversation: '💬', cgu: '📜' };

async function logAction(type, text, extra = {}) {
  try {
    await supabase.from('logs').insert({
      type, text, extra, author_id: currentUser?.id || null, author_name: currentUserData?.display_name || 'Système'
    });
  } catch (e) { console.warn('Impossible d\'écrire le log :', e); }
}

function loadDevLogs() {
  const c = $('dev-logs-list'); if (!c) return;
  if (unsubDevLogs) { unsubDevLogs(); unsubDevLogs = null; }
  c.innerHTML = '<p class="empty-state">Chargement…</p>';
  const refresh = async () => {
    const { data, error } = await supabase.from('logs').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) { c.innerHTML = '<p class="empty-state">⚠️ Impossible de charger les logs.</p>'; return; }
    devLogsCache = data || [];
    renderDevLogs();
  };
  refresh();
  const ch = supabase.channel('dev-logs')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'logs' }, refresh)
    .subscribe();
  unsubDevLogs = () => supabase.removeChannel(ch);
}

function renderDevLogs() {
  const c = $('dev-logs-list'); if (!c) return;
  const filtered = devLogsFilter === 'all' ? devLogsCache : devLogsCache.filter(l => l.type === devLogsFilter);
  if (filtered.length === 0) { c.innerHTML = '<p class="empty-state">Aucun log pour l\'instant.</p>'; return; }
  c.innerHTML = filtered.map(l => {
    const icon = DEV_LOG_ICONS[l.type] || '📝';
    const date = toDate(l.created_at);
    const ds = date ? date.toLocaleDateString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
    return `<div class="dev-log"><div class="dev-log-icon">${icon}</div><div class="dev-log-body"><div class="dev-log-text">${l.text || ''}</div><div class="dev-log-meta">${escapeHtml(l.author_name || 'Système')} • ${ds}</div></div></div>`;
  }).join('');
}

function bindDevTabs() {
  document.querySelectorAll('#dev-tabs .mini-tab').forEach(tab => {
    if (tab.dataset.boundDev) return;
    tab.dataset.boundDev = '1';
    tab.addEventListener('click', () => {
      const target = tab.dataset.mini;
      if (target === 'dashboard') loadDevStats();
      if (target === 'logs') loadDevLogs();
      if (target === 'signalements') loadDevSignalements();
      if (target === 'outils') initDevTools();
      if (target === 'roles') {
        const c = $('dev-users-list');
        if (c && !c.querySelector('.admin-user-card')) c.innerHTML = '<p class="empty-state">Tape un pseudo pour commencer</p>';
      }
    });
  });

  const filtersBox = $('dev-log-filters');
  if (filtersBox && !filtersBox.dataset.bound) {
    filtersBox.dataset.bound = '1';
    filtersBox.querySelectorAll('.filter').forEach(f => {
      f.addEventListener('click', () => {
        filtersBox.querySelectorAll('.filter').forEach(x => x.classList.remove('active'));
        f.classList.add('active');
        devLogsFilter = f.dataset.logFilter || 'all';
        renderDevLogs();
      });
    });
  }
}

async function loadDevSignalements() {
  const c = $('dev-signalements-list'); if (!c) return;
  c.innerHTML = '<p class="empty-state">Chargement…</p>';
  try {
    const { data, error } = await supabase.from('signalements').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    if (!data || data.length === 0) { c.innerHTML = '<p class="empty-state">Aucun signalement ✨</p>'; return; }
    c.innerHTML = '';
    data.forEach(sg => {
      const date = toDate(sg.created_at);
      const ds = date ? date.toLocaleDateString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
      const badge = sg.status === 'pending'
        ? '<span class="card-badge" style="background:rgba(255,107,122,0.15);color:var(--error);">⏳ En attente</span>'
        : '<span class="card-badge" style="background:rgba(61,220,151,0.15);color:var(--success);">✅ Traité</span>';
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `
        ${badge}
        <h3>${escapeHtml(sg.member_name || 'Membre')}</h3>
        <p><strong>Raison :</strong> ${escapeHtml(sg.raison || '')}</p>
        <span class="card-meta">Signalé par ${escapeHtml(sg.ecoutant_name || 'Écoutant')} • ${ds}</span>
        ${sg.status === 'pending' ? `
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn btn-primary btn-small" data-sig-action="ok" data-sig-id="${sg.id}">✅ Traité</button>
            <button class="btn btn-danger btn-small" data-sig-action="delete" data-sig-id="${sg.id}">🗑️ Supprimer</button>
          </div>` : ''}`;
      c.appendChild(card);
    });
    c.querySelectorAll('[data-sig-action]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.sigId, action = btn.dataset.sigAction;
        btn.disabled = true; btn.textContent = '⏳...';
        try {
          if (action === 'ok') {
            await supabase.from('signalements').update({
              status: 'handled', handled_at: new Date().toISOString(),
              handled_by: currentUser.id, handled_by_name: currentUserData?.display_name || 'Dev'
            }).eq('id', id);
            await logAction('signalement', `<strong>${escapeHtml(currentUserData?.display_name || 'Dev')}</strong> a marqué un signalement comme traité`, { signalementId: id });
          } else {
            await supabase.from('signalements').delete().eq('id', id);
            await logAction('signalement', `<strong>${escapeHtml(currentUserData?.display_name || 'Dev')}</strong> a supprimé un signalement`, { signalementId: id });
          }
          notify('Fait ✅', 'success');
          loadDevSignalements();
        } catch (e) { notify('Erreur : ' + e.message, 'error'); btn.disabled = false; }
      });
    });
  } catch (e) { c.innerHTML = '<p class="empty-state">⚠️ Impossible de charger les signalements.</p>'; }
}

const SIGNAL_CATEGORIES = [
  '🚨 Comportement d\'un écoutant', '💬 Contenu choquant dans un fil', '📢 Spam / publicité',
  '🎭 Faux profil / usurpation', '😰 Contenu inquiétant', '🔒 Problème de confidentialité', '❓ Autre'
];
function openSignalForm() {
  let categorie = '';
  const ov = openModal(`
    <div class="modal" style="max-width:520px;">
      <div class="modal-header"><div><div class="modal-title">🚨 Signaler</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Ton signalement sera traité en privé.</div></div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label>Titre du signalement</label><input type="text" id="sig-titre" maxlength="100" placeholder="Ex : Propos inquiétants dans un fil"></div>
        <div class="field" style="margin-top:14px;"><label>Catégorie</label><div class="signal-cats">${SIGNAL_CATEGORIES.map(c => `<button type="button" class="signal-cat" data-cat="${c}">${c}</button>`).join('')}</div></div>
        <div class="field" style="margin-top:14px;"><label>Description</label><textarea id="sig-desc" maxlength="1000" style="min-height:120px;" placeholder="Explique ce qui s'est passé..."></textarea></div>
        <p class="auth-error" id="sig-error" style="margin-top:10px;"></p>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="sig-send">📩 Envoyer</button></div>
    </div>`);
  ov.querySelectorAll('.signal-cat').forEach(btn => btn.addEventListener('click', () => {
    ov.querySelectorAll('.signal-cat').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); categorie = btn.dataset.cat;
  }));
  ov.querySelector('#sig-send').addEventListener('click', async () => {
    const err = ov.querySelector('#sig-error');
    const titre = ov.querySelector('#sig-titre').value.trim(), desc = ov.querySelector('#sig-desc').value.trim();
    err.textContent = '';
    if (!titre) { err.textContent = '⚠️ Ajoute un titre.'; return; }
    if (!categorie) { err.textContent = '⚠️ Choisis une catégorie.'; return; }
    if (!desc) { err.textContent = '⚠️ Ajoute une description.'; return; }
    const btn = ov.querySelector('#sig-send'); btn.disabled = true; btn.textContent = '⏳ Envoi...';
    try {
      const { error } = await supabase.from('signalements').insert({
        titre, categorie, raison: desc,
        member_id: currentUser.id, member_name: currentUserData?.display_name || 'Utilisateur',
        ecoutant_id: currentUser.id, ecoutant_name: currentUserData?.display_name || 'Utilisateur', status: 'pending'
      });
      if (error) throw error;
      await logAction('signalement', `<strong>${escapeHtml(currentUserData?.display_name || 'Utilisateur')}</strong> a créé un signalement : <strong>${escapeHtml(titre)}</strong>`, { categorie });
      ov.remove(); notify('Signalement envoyé ✅', 'success');
    } catch (e) { err.textContent = '❌ ' + e.message; btn.disabled = false; btn.textContent = '📩 Envoyer'; }
  });
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('#btn-signaler-membre, #btn-signaler-eco, #btn-signaler-admin');
  if (!btn) return;
  e.preventDefault();
  openSignalForm();
});

function initDevTools() {
  const ver = $('dev-version-text');
  if (ver) ver.textContent = 'v1.1.0 — Bêta 2 (Supabase)';
  const fb = $('dev-firebase-status');
  if (fb) {
    if (supabase && currentUser) fb.textContent = '✅ Connecté (' + (currentUser.email || 'inconnu') + ')';
    else fb.textContent = '❌ Non connecté';
  }
  const clearBtn = $('dev-clear-cache');
  if (clearBtn && !clearBtn.dataset.bound) {
    clearBtn.dataset.bound = '1';
    clearBtn.addEventListener('click', () => {
      if (!confirm('Vider le cache local (thème, préférences) ?')) return;
      try { localStorage.removeItem('iphax_theme'); notify('Cache vidé ✅', 'success'); setTimeout(() => location.reload(), 800); }
      catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }
  const reloadBtn = $('dev-reload');
  if (reloadBtn && !reloadBtn.dataset.bound) {
    reloadBtn.dataset.bound = '1';
    reloadBtn.addEventListener('click', () => { if (!confirm('Recharger l\'application ?')) return; location.reload(); });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTH STATE (SUPABASE)
// ═══════════════════════════════════════════════════════════════════════════
supabase.auth.onAuthStateChange(async (event, session) => {
  authReady = true;
  if (session && session.user) {
    currentUser = session.user;
    try {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      if (profile) {
        currentUserData = profile;
        if (profile.theme) applyTheme(profile.theme);

        const bulle = sessionStorage.getItem('iphax_bulle_choisie');
        if (bulle) {
          sessionStorage.removeItem('iphax_bulle_choisie');
          const role = profile.role || 'membre';
          if (!roleCompatibleAvecBulle(role, bulle)) {
            await supabase.auth.signOut();
            showScreen('screen-auth');
            setTimeout(() => showError('login-error', `🚫 Mauvais espace. Utilise « ${LABELS_ESPACES[bulleDepuisRole(role)]} ».`), 300);
            return;
          }
          routeUser(profile);
        }
      }
    } catch (e) {}
  } else {
    currentUser = null; currentUserData = null;
    [
      memberChatUnsub, ecoChatUnsub,
      unsubEcoAttente, unsubEcoMes, unsubEcoResolues,
      unsubAdminNews, unsubEcoNews, unsubAdminDemandes,
      unsubFilPosts, unsubFilsList, unsubDemandesPerso, unsubDevLogs
    ].forEach(u => { if (typeof u === 'function') { try { u(); } catch (e) {} } });
    memberChatUnsub = null; ecoChatUnsub = null;
    unsubEcoAttente = null; unsubEcoMes = null; unsubEcoResolues = null;
    unsubAdminNews = null; unsubEcoNews = null; unsubAdminDemandes = null;
    unsubFilPosts = null; unsubFilsList = null; unsubDemandesPerso = null;
    unsubDevLogs = null; memberConvId = null; ecoConvId = null;
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// PANEL ÉCOUTANT — RENDU & ÉVÉNEMENTS
// ═══════════════════════════════════════════════════════════════════════════
function renderEcoPanel(conv) {
  const body = $('chat-eco-panel-body'); if (!body) return;
  if (!conv) { body.innerHTML = '<p class="empty-state">Aucune conversation.</p>'; return; }

  const dateDebut = toDate(conv.created_at);
  const dateDebutStr = dateDebut ? dateDebut.toLocaleDateString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—';
  const derniereActivite = toDate(conv.last_message_at);
  let tempsEcoule = '—';
  if (derniereActivite) {
    const diff = Math.floor((Date.now() - derniereActivite.getTime()) / 1000);
    if (diff < 60) tempsEcoule = 'à l\'instant';
    else if (diff < 3600) tempsEcoule = `il y a ${Math.floor(diff/60)} min`;
    else if (diff < 86400) tempsEcoule = `il y a ${Math.floor(diff/3600)} h`;
    else tempsEcoule = `il y a ${Math.floor(diff/86400)} j`;
  }
  const statusLabel = conv.status === 'waiting' ? '⏳ En attente' : conv.status === 'claimed' ? '💚 En cours' : conv.status === 'resolved' ? '✅ Résolue' : conv.status === 'abandoned' ? '🚪 Abandonnée' : conv.status || '—';
  const typeLabel = conv.type === 'referent' ? '👤 Référent' : '💬 Éphémère';

  body.innerHTML = `
    <div class="panel-block panel-infos">
      <div class="panel-block-title">📋 Infos conversation</div>
      <div class="panel-info-row"><span class="panel-info-label">Statut</span><span class="panel-info-value">${statusLabel}</span></div>
      <div class="panel-info-row"><span class="panel-info-label">Type</span><span class="panel-info-value">${typeLabel}</span></div>
      <div class="panel-info-row"><span class="panel-info-label">Début</span><span class="panel-info-value">${dateDebutStr}</span></div>
      <div class="panel-info-row"><span class="panel-info-label">Dernier msg</span><span class="panel-info-value">${tempsEcoule}</span></div>
    </div>
    <div class="panel-block panel-actions">
      <button class="panel-btn panel-btn-danger" id="panel-quit"><span class="panel-btn-icon">🚪</span><span>Quitter la conversation</span></button>
      <button class="panel-btn" id="panel-transfer"><span class="panel-btn-icon">🔄</span><span>Transférer à un écoutant</span></button>
      <button class="panel-btn panel-btn-success" id="panel-resolve"><span class="panel-btn-icon">✅</span><span>Marquer résolu</span></button>
    </div>
    <div class="panel-block">
      <div class="panel-block-title">🏷️ Marqueurs</div>
      <div class="panel-toggles">
        <button class="panel-toggle ${conv.marked ? 'active' : ''}" id="panel-marked"><span>⭐</span> Important</button>
        <button class="panel-toggle ${conv.pinned ? 'active' : ''}" id="panel-pinned"><span>📌</span> Épingler</button>
      </div>
    </div>
    <div class="panel-block">
      <div class="panel-block-title">🎯 Urgence perso</div>
      <div class="panel-urgence">${[1,2,3,4,5].map(n => `<button class="panel-urgence-btn ${conv.urgence_eco === n ? 'active' : ''}" data-urg="${n}">${n}</button>`).join('')}</div>
      <p class="panel-hint">Ton évaluation personnelle</p>
    </div>
    <div class="panel-block panel-notes">
      <div class="panel-block-title">📝 Notes internes</div>
      <textarea id="panel-notes-textarea" placeholder="Note ce que tu veux ici (visible par toi uniquement)…">${escapeHtml(conv.notes_internes || '')}</textarea>
      <button class="panel-btn panel-btn-primary" id="panel-notes-save">💾 Enregistrer les notes</button>
    </div>
    <div class="panel-block">
      <button class="panel-btn panel-btn-danger" id="panel-signaler"><span class="panel-btn-icon">🚨</span><span>Signaler</span></button>
    </div>
  `;
  bindEcoPanelEvents(conv);
}

function bindEcoPanelEvents(conv) {
  if (!conv) return;

  const btnMarked = $('panel-marked');
  if (btnMarked) {
    btnMarked.addEventListener('click', async () => {
      const newVal = !conv.marked;
      try {
        const { error } = await supabase.from('conversations').update({ marked: newVal }).eq('id', conv.id);
        if (error) throw error;
        conv.marked = newVal; btnMarked.classList.toggle('active', newVal);
        const c = ecoMesCache.find(x => x.id === conv.id); if (c) c.marked = newVal;
        renderMesConvs();
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }

  const btnPinned = $('panel-pinned');
  if (btnPinned) {
    btnPinned.addEventListener('click', async () => {
      const newVal = !conv.pinned;
      try {
        const { error } = await supabase.from('conversations').update({ pinned: newVal }).eq('id', conv.id);
        if (error) throw error;
        conv.pinned = newVal; btnPinned.classList.toggle('active', newVal);
        const c = ecoMesCache.find(x => x.id === conv.id); if (c) c.pinned = newVal;
        renderMesConvs();
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }

  document.querySelectorAll('.panel-urgence-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const v = parseInt(btn.dataset.urg, 10);
      const newVal = (conv.urgence_eco === v) ? null : v;
      try {
        const { error } = await supabase.from('conversation_internal_notes').upsert({
          conv_id: conv.id, urgence_eco: newVal, updated_at: new Date().toISOString()
        }, { onConflict: 'conv_id' });
        if (error) throw error;
        conv.urgence_eco = newVal;
        document.querySelectorAll('.panel-urgence-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.urg, 10) === newVal));
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  });

  const btnNotesSave = $('panel-notes-save');
  if (btnNotesSave) {
    btnNotesSave.addEventListener('click', async () => {
      const ta = $('panel-notes-textarea'); if (!ta) return;
      const t = ta.value.trim();
      try {
        const { error } = await supabase.from('conversation_internal_notes').upsert({
          conv_id: conv.id, notes_internes: t || null, updated_at: new Date().toISOString()
        }, { onConflict: 'conv_id' });
        if (error) throw error;
        conv.notes_internes = t || null;
        notify('Notes enregistrées ✅', 'success');
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }

  const btnResolve = $('panel-resolve');
  if (btnResolve) {
    btnResolve.addEventListener('click', async () => {
      if (!confirm('Marquer cette conversation comme résolue ?')) return;
      try {
        const { error } = await supabase.from('conversations').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', conv.id);
        if (error) throw error;
        await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a marqué une conversation comme résolue`);
        notify('Conversation résolue ✅', 'success');
        if (ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; }
        ecoConvId = null; openPage('app-ecoutant', 'conversations'); setActiveNav('app-ecoutant', 'conversations');
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }

  const btnQuit = $('panel-quit');
  if (btnQuit) {
    btnQuit.addEventListener('click', async () => {
      if (!confirm('Quitter cette conversation ? Elle repassera en attente pour un autre écoutant.')) return;
      try {
        const { error } = await supabase.from('conversations').update({ status: 'waiting', claimed_by: null, claimed_by_name: null, claimed_at: null }).eq('id', conv.id);
        if (error) throw error;
        await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a quitté une conversation`);
        notify('Conversation remise en attente ✅', 'success');
        if (ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; }
        ecoConvId = null; openPage('app-ecoutant', 'conversations'); setActiveNav('app-ecoutant', 'conversations');
      } catch (e) { notify('Erreur : ' + e.message, 'error'); }
    });
  }

  $('panel-signaler')?.addEventListener('click', () => openSignalerModal(conv));
  $('panel-transfer')?.addEventListener('click', () => openTransferModal(conv));
}

async function openTransferModal(conv) {
  let ecoutants = [];
  try {
    const { data } = await supabase.from('users_public').select('*').in('role', ['ecoutant','responsable','chef_service']).neq('id', currentUser.id).limit(200);
    ecoutants = data || [];
  } catch (e) { notify('Impossible de charger les écoutants.', 'error'); return; }

  if (ecoutants.length === 0) { notify('Aucun autre écoutant disponible.', 'warning'); return; }
  let selectedId = null;

  const ov = openModal(`
    <div class="modal" style="max-width:520px;">
      <div class="modal-header"><div><div class="modal-title">🔄 Transférer la conversation</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Choisis l'écoutant qui reprendra.</div></div><button class="modal-close">×</button></div>
      <div class="modal-body">
        <div class="field"><label>Écoutant</label><div class="transfer-list">${ecoutants.map(e => `<button type="button" class="transfer-item" data-uid="${e.id}"><span class="transfer-avatar">${e.avatar || '🧑‍⚕️'}</span><span class="transfer-name">${escapeHtml(e.display_name || 'Écoutant')}<br><small>@${escapeHtml(e.username || '')}</small></span></button>`).join('')}</div></div>
        <div class="field" style="margin-top:14px;"><label>Note pour l'autre écoutant (facultatif)</label><textarea id="transfer-note" maxlength="300" style="min-height:80px;" placeholder="Ex : je dois partir, je te laisse la suite…"></textarea></div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost modal-close">Annuler</button><button class="btn btn-primary" id="transfer-confirm" disabled>🔄 Transférer</button></div>
    </div>`);

  ov.querySelectorAll('.transfer-item').forEach(item => item.addEventListener('click', () => {
    ov.querySelectorAll('.transfer-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active'); selectedId = item.dataset.uid;
    ov.querySelector('#transfer-confirm').disabled = false;
  }));

  ov.querySelector('#transfer-confirm').addEventListener('click', async () => {
    if (!selectedId) return;
    const newEco = ecoutants.find(e => e.id === selectedId);
    const note = ov.querySelector('#transfer-note').value.trim();
    const btn = ov.querySelector('#transfer-confirm');
    btn.disabled = true; btn.textContent = '⏳ Transfert…';
    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from('conversations').update({
        claimed_by: newEco.id, claimed_by_name: newEco.display_name || 'Écoutant', claimed_at: now,
        transferred_from: currentUser.id, transferred_from_name: currentUserData?.display_name || 'Écoutant', transferred_at: now
      }).eq('id', conv.id);
      if (error) throw error;
      if (note) {
        await supabase.from('conversation_internal_notes').upsert({
          conv_id: conv.id, transfer_note: note, updated_at: now
        }, { onConflict: 'conv_id' });
      }
      await logAction('conversation', `<strong>${escapeHtml(currentUserData?.display_name || 'Écoutant')}</strong> a transféré une conversation à <strong>${escapeHtml(newEco.display_name || 'Écoutant')}</strong>`);
      ov.remove(); notify(`Transférée à ${newEco.display_name || 'Écoutant'} ✅`, 'success');
      if (ecoChatUnsub) { ecoChatUnsub(); ecoChatUnsub = null; }
      ecoConvId = null; openPage('app-ecoutant', 'conversations'); setActiveNav('app-ecoutant', 'conversations');
    } catch (e) { notify('Erreur : ' + e.message, 'error'); btn.disabled = false; btn.textContent = '🔄 Transférer'; }
  });
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

async function activerNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    alert("Les notifications ne sont pas supportées sur ce navigateur."); return;
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { alert("Vous avez refusé les notifications."); return; }
    const publicVapidKey = 'BHF5GyZeVDOMQO4a_-jFfrYAR-LbeIZhLXiXVm6duOeeJ_zQKHg3xHZq1m6VC-TRl1-Bs_Lc2QPTG3cW-mudGMY';
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicVapidKey)
    });
    await fetch('/api/save-subscription', {
      method: 'POST', body: JSON.stringify(subscription), headers: { 'Content-Type': 'application/json' }
    });
    alert("Notifications activées !");
  } catch (error) { console.error("Erreur :", error); }
}

// ═══════════════════════════════════════════════════════════════════════════
// INIT GLOBAL
// ═══════════════════════════════════════════════════════════════════════════
setupFilsButtons();
console.log('✅ main.js chargé et prêt (Supabase + Bot + Évolutions)');