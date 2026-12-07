'use strict';

const app = document.querySelector('#app');
const toastContainer = document.querySelector('#toast-container');

let member = null;
let currentPage = 'dashboard';
let currentRulesTab = 'basico';
let currentShopTab = 'store';
let shopSearchQuery = '';
let shopCategoryFilter = 'Todas';
let adminSearchQuery = '';
let membersCache = [];
let cardsCache = [];
let selectedCardId = null;
let mobileSidebarOpen = false;
let chatMobileView = 'list';

// Detecção do ambiente (Web/PWA vs App Nativo Capacitor)
const isCapacitor =
    window.Capacitor !== undefined ||
    window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && !window.location.port);
const customServerUrl =
    localStorage.getItem('shinobi_server_url') ||
    (isCapacitor ? 'http://192.168.1.171:3000' : '');
const SERVER_BASE = customServerUrl.replace(/\/+$/, '');
const API = `${SERVER_BASE}/api`;

/* ============================================================
   HELPERS, ICONS & MODALS
   ============================================================ */

function assetUrl(path) {
    if (!path) return '';
    const clean = String(path).replace(/^\/+/, '');
    return `${SERVER_BASE}/${clean}`;
}

async function api(endpoint, options = {}) {
    const response = await fetch(`${API}${endpoint}`, {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
        ...options
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || data.message || 'Ocorreu um erro.');
    }

    return data;
}

async function uploadForm(endpoint, method, formData) {
    const response = await fetch(`${API}${endpoint}`, {
        method,
        credentials: 'include',
        body: formData
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || data.message || 'Falha no envio.');
    }

    return data;
}

function toast(message, type = 'success') {
    if (!toastContainer) return;

    const element = document.createElement('div');
    element.className = `toast toast-${type}`;
    element.textContent = message;
    toastContainer.appendChild(element);

    setTimeout(() => element.remove(), 3500);
}

function escapeHTML(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll(String.fromCharCode(34), '&quot;')
        .replaceAll(String.fromCharCode(39), '&#039;');
}

function formatYen(value) {
    return `${Number(value || 0).toLocaleString('pt-PT')} ¥`;
}

function roleLabel(role) {
    return ({
        owner: 'Proprietário',
        hacker: 'Hacker',
        clan_admin: 'Administrador de clã',
        member: 'Membro'
    }[role] || 'Membro');
}

function clanName(value) {
    if (typeof value === 'object' && value !== null) {
        return value.name || value.clan_name || 'Sem clã';
    }
    return value || 'Sem clã';
}

function avatarHtml(avatarPath, fallbackName, alt = '') {
    if (avatarPath) {
        return `<img src="${escapeHTML(assetUrl(avatarPath))}" alt="${escapeHTML(alt)}">`;
    }
    return escapeHTML((fallbackName || '?').charAt(0).toUpperCase());
}

function sharinganSvg(spinClass = 'sharingan-spin-slow') {
    return `
        <svg class="sharingan-svg ${spinClass}" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <circle cx="60" cy="60" r="54" stroke="#e11d48" stroke-width="2.5" stroke-opacity="0.9"/>
            <circle cx="60" cy="60" r="45" fill="rgba(225,29,72,0.10)" stroke="#e11d48" stroke-width="1" stroke-opacity="0.4"/>
            <circle cx="60" cy="60" r="30" stroke="#e11d48" stroke-width="1.5" stroke-opacity="0.65"/>
            <circle cx="60" cy="60" r="10" fill="#ff2e55"/>
            <g fill="#ff2e55">
                <circle cx="60" cy="30" r="5.2"/>
                <circle cx="86" cy="75" r="5.2"/>
                <circle cx="34" cy="75" r="5.2"/>
            </g>
        </svg>
    `;
}

const ICONS = {
    dashboard: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/>',
    shop: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    inventory: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 14h6"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    feed: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/>',
    ranking: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    profile: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    clans: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    admin: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    comment: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5"/><circle cx="12" cy="16.5" r=".5" fill="currentColor"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
};

function icon(name, size = 18, filled = false) {
    const body = ICONS[name] || ICONS.dashboard;
    return `<svg class="icon-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function passwordInputHtml(name, attrs = '') {
    return `
        <span data-eye-wrap>
            <input name="${escapeHTML(name)}" type="password" ${attrs}>
            <button type="button" data-eye-btn aria-label="Alternar visibilidade da senha">VER</button>
        </span>
    `;
}

function getModalRoot() {
    let root = document.querySelector('#modal-root');
    if (!root) {
        root = document.createElement('div');
        root.id = 'modal-root';
        document.body.appendChild(root);
    }
    return root;
}

function closeModal() {
    const root = document.querySelector('#modal-root');
    if (root) root.innerHTML = '';
}

function openModal({ eyebrow = '', title = '', bodyHtml = '', wide = false, onClose = null }) {
    const root = getModalRoot();
    root.innerHTML = `
        <div class="shinobi-modal-backdrop" id="shinobi-modal-backdrop">
            <div class="shinobi-modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
                <div class="panel-heading" style="margin-bottom:14px;">
                    <div>
                        ${eyebrow ? `<p class="eyebrow">${escapeHTML(eyebrow)}</p>` : ''}
                        ${title ? `<h2>${escapeHTML(title)}</h2>` : ''}
                    </div>
                    <button type="button" class="icon-btn" id="shinobi-modal-close" aria-label="Fechar">${icon('close', 18)}</button>
                </div>
                <div id="shinobi-modal-body">${bodyHtml}</div>
            </div>
        </div>
    `;

    const dismiss = () => {
        closeModal();
        if (typeof onClose === 'function') onClose();
    };

    root.querySelector('#shinobi-modal-close')?.addEventListener('click', dismiss);
    root.querySelector('#shinobi-modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'shinobi-modal-backdrop') dismiss();
    });

    return root.querySelector('#shinobi-modal-body');
}

function openImageLightbox(src, alt = 'Imagem') {
    const root = getModalRoot();
    root.innerHTML = `
        <div class="shinobi-modal-backdrop" id="shinobi-lightbox-backdrop" style="cursor:zoom-out;">
            <img class="shinobi-lightbox-img" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}">
        </div>
    `;
    root.querySelector('#shinobi-lightbox-backdrop')?.addEventListener('click', closeModal);
}

function confirmDialog(title, message, confirmLabel = 'Confirmar') {
    return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
            if (settled) return;
            settled = true;
            closeModal();
            resolve(val);
        };

        const body = openModal({
            eyebrow: 'CONFIRMAÇÃO',
            title,
            bodyHtml: `
                <p class="muted" style="margin-bottom:20px;">${escapeHTML(message)}</p>
                <div class="form-actions">
                    <button type="button" class="secondary-button" id="confirm-cancel">Cancelar</button>
                    <button type="button" class="danger-button" id="confirm-ok">${escapeHTML(confirmLabel)}</button>
                </div>
            `,
            onClose: () => {
                if (!settled) {
                    settled = true;
                    resolve(false);
                }
            }
        });

        body.querySelector('#confirm-cancel')?.addEventListener('click', () => finish(false));
        body.querySelector('#confirm-ok')?.addEventListener('click', () => finish(true));
    });
}

function editPostDialog(initialContent) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
            if (settled) return;
            settled = true;
            closeModal();
            resolve(val);
        };

        const body = openModal({
            eyebrow: 'SHINOBI NETWORK',
            title: 'Editar publicação',
            bodyHtml: `
                <form id="edit-post-modal-form" class="form-stack" style="margin-top:8px;">
                    <textarea id="edit-post-textarea" class="shinobi-input" rows="5" maxlength="2000">${escapeHTML(initialContent)}</textarea>
                    <div class="form-actions">
                        <button type="button" class="secondary-button" id="edit-post-cancel">Cancelar</button>
                        <button type="submit" class="primary-button">Guardar alteração</button>
                    </div>
                </form>
            `,
            onClose: () => {
                if (!settled) {
                    settled = true;
                    resolve(null);
                }
            }
        });

        const textarea = body.querySelector('#edit-post-textarea');
        textarea?.focus();
        body.querySelector('#edit-post-cancel')?.addEventListener('click', () => finish(null));
        body.querySelector('#edit-post-modal-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            finish(textarea?.value ?? '');
        });
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const root = document.querySelector('#modal-root');
        if (root && root.innerHTML.trim() !== '') {
            root.querySelector('#shinobi-modal-close')?.click();
            root.querySelector('#shinobi-lightbox-backdrop')?.click();
        }
        if (mobileSidebarOpen) setMobileSidebar(false);
    }
});

/* ============================================================
   PERMISSIONS & RANKS
   ============================================================ */

const HIGH_TIER_RANKS = ['sannin', 'daimyo', 'kage', 'anciao', 'rikudou', 'deus shinobi', 'imperador shinobi', 'lenda shinobi'];
const ALL_RPG_RANKS = ['Gennin', 'Chunin', 'Jounin', 'Anbu', 'Akatsuki', 'Sannin', 'Daimyo', 'Kage', 'Anciao', 'Rikudou', 'Deus Shinobi', 'Imperador Shinobi', 'Lenda Shinobi'];

function hasNemFudendoPowerUI() {
    const nick = String(member?.nickname || '').trim().toLowerCase();
    const role = String(member?.site_role || '').trim().toLowerCase();
    const rnk = String(member?.rank || '').trim().toLowerCase();
    return ['madrack', 'levi'].includes(nick) || ['owner', 'hacker'].includes(role) || HIGH_TIER_RANKS.includes(rnk);
}

function canPromoteToHighRankUI() {
    return hasNemFudendoPowerUI();
}

function isFullAccess() {
    return ['owner', 'hacker'].includes(member?.site_role);
}

function isClanAdmin() {
    return member?.site_role === 'clan_admin' && Number(member?.is_clan_leader) === 1;
}

function canManageMembers() {
    return isFullAccess() || isClanAdmin();
}

function isSuperAdminClient() {
    const nick = String(member?.nickname || '').trim().toLowerCase();
    const role = String(member?.site_role || '').trim().toLowerCase();
    return ['madrack', 'levi'].includes(nick) || ['owner', 'hacker'].includes(role);
}

/* ============================================================
   AUTHENTICATION VIEWS
   ============================================================ */

function showLogin() {
    app.innerHTML = `
        <main class="auth-screen">
            <section class="auth-card">
                <div class="auth-symbol">${sharinganSvg('sharingan-spin')}</div>
                <p class="eyebrow">SHINOBI VERSE // SYSTEM</p>
                <h1>Acesso Ninja</h1>
                <p class="muted">Entra na tua conta para aceder à associação.</p>

                <form id="login-form" class="form-stack">
                    <label>
                        Nome de utilizador
                        <input name="username" autocomplete="username" placeholder="O teu utilizador" required>
                    </label>
                    <label>
                        Palavra-passe
                        ${passwordInputHtml('password', 'autocomplete="current-password" placeholder="A tua palavra-passe" required')}
                    </label>
                    <button class="primary-button" type="submit" id="login-submit-btn">ENTRAR NA REDE</button>
                </form>
                <p class="auth-footer">Acesso exclusivo aos membros autorizados da Associação Ninja.</p>
            </section>
        </main>
    `;

    document.querySelector('#login-form').addEventListener('submit', login);
}

async function login(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const btn = formEl.querySelector('#login-submit-btn');

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'A AUTENTICAR...';
    }

    try {
        const data = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                loginUsername: form.get('username'),
                password: form.get('password')
            })
        });

        member = data.member;
        if (chatSocket) {
            chatSocket.disconnect();
            chatSocket = null;
        }
        render();
    } catch (error) {
        toast(error.message, 'error');
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'ENTRAR NA REDE';
        }
    }
}

function showPasswordChange() {
    app.innerHTML = `
        <main class="auth-screen">
            <section class="auth-card">
                <div class="auth-symbol">${icon('lock', 34)}</div>
                <p class="eyebrow">SEGURANÇA DA CONTA</p>
                <h1>Altera a tua senha</h1>
                <p class="muted">
                    Antes de continuares, precisas de definir uma nova palavra-passe segura.
                </p>

                <form id="password-form" class="form-stack">
                    <label>
                        Palavra-passe atual
                        ${passwordInputHtml('currentPassword', 'autocomplete="current-password" required')}
                    </label>
                    <label>
                        Nova palavra-passe
                        ${passwordInputHtml('newPassword', 'autocomplete="new-password" minlength="8" required')}
                    </label>
                    <label>
                        Confirmar nova palavra-passe
                        ${passwordInputHtml('confirmPassword', 'autocomplete="new-password" minlength="8" required')}
                    </label>
                    <button class="primary-button" type="submit">ATUALIZAR SENHA</button>
                </form>
            </section>
        </main>
    `;

    document.querySelector('#password-form').addEventListener('submit', updatePassword);
}

async function updatePassword(event) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const currentPassword = form.get('currentPassword');
    const newPassword = form.get('newPassword');
    const confirmPassword = form.get('confirmPassword');

    if (newPassword !== confirmPassword) {
        return toast('As novas senhas não coincidem.', 'error');
    }

    try {
        const data = await api('/auth/password', {
            method: 'PUT',
            body: JSON.stringify({ currentPassword, newPassword })
        });

        member = data.member;
        toast('Palavra-passe atualizada com sucesso.');
        render();
    } catch (error) {
        toast(error.message, 'error');
    }
}

/* ============================================================
   APPLICATION SHELL & NAVIGATION
   ============================================================ */

function render() {
    if (!member) {
        showLogin();
        return;
    }

    if (Number(member.must_change_password) === 1) {
        showPasswordChange();
        return;
    }

    showLayout();
}

function setMobileSidebar(open) {
    mobileSidebarOpen = Boolean(open);
    document.querySelector('.sidebar')?.classList.toggle('open', mobileSidebarOpen);
    document.querySelector('.sidebar-backdrop')?.classList.toggle('open', mobileSidebarOpen);
}

function showLayout() {
    const mainNav = [
        ['dashboard', 'dashboard', 'Dashboard'],
        ['chat', 'chat', 'Chat'],
        ['shop', 'shop', 'Loja de Cards'],
        ['inventory', 'inventory', 'Inventário'],
        ['feed', 'feed', 'Shinobi Network']
    ];

    const worldNav = [
        ['ranking', 'ranking', 'Shinobi Ranking'],
        ['ninja-search', 'search', 'Procurar Ninjas'],
        ['clans', 'clans', 'Clãs'],
        ['how-to-play', 'book', 'Como Jogar']
    ];

    const accountNav = [
        ['profile', 'profile', 'Meu Perfil'],
        ['settings', 'settings', 'Configurações']
    ];

    if (canManageMembers()) {
        accountNav.push(['admin', 'admin', 'Administração']);
    }

    const renderNavList = (items) => items.map(([page, iconName, label]) => `
        <button class="nav-item ${currentPage === page ? 'active' : ''}" data-page="${page}">
            <span class="nav-item-icon">${icon(iconName, 17)}</span>
            <span>${label}</span>
        </button>
    `).join('');

    const dockItems = [
        ['dashboard', 'dashboard', 'Início'],
        ['chat', 'chat', 'Chat'],
        ['shop', 'shop', 'Loja'],
        ['feed', 'feed', 'Feed'],
        ['profile', 'profile', 'Perfil']
    ];

    app.innerHTML = `
        <div class="app-container">
            <div class="sidebar-backdrop" id="sidebar-backdrop"></div>

            <aside class="sidebar ${mobileSidebarOpen ? 'open' : ''}">
                <div class="brand">
                    <div class="brand-mark">${sharinganSvg('sharingan-spin-slow')}</div>
                    <div class="brand-text">
                        <strong>SHINOBI</strong>
                        <span>VERSE</span>
                    </div>
                    <button type="button" class="icon-btn sidebar-close-btn" id="sidebar-close-btn" aria-label="Fechar menu">
                        ${icon('close', 18)}
                    </button>
                </div>

                <div class="sidebar-caption">PRINCIPAL</div>
                <nav class="navigation">${renderNavList(mainNav)}</nav>

                <div class="sidebar-caption">MUNDO SHINOBI</div>
                <nav class="navigation">${renderNavList(worldNav)}</nav>

                <div class="sidebar-caption">CONTA & SISTEMA</div>
                <nav class="navigation">${renderNavList(accountNav)}</nav>

                <div class="sidebar-bottom">
                    <div class="sidebar-user">
                        <div class="avatar-small">
                            ${avatarHtml(member.avatar_path, member.nickname, `Foto de ${member.nickname}`)}
                        </div>
                        <div class="sidebar-user-info">
                            <strong>${escapeHTML(member.nickname)}</strong>
                            <span>${escapeHTML(member.rank || 'Gennin')} · ${escapeHTML(roleLabel(member.site_role))}</span>
                        </div>
                    </div>
                    <button id="logout-button" class="logout-button" type="button">
                        ${icon('logout', 16)}
                        <span>Terminar sessão</span>
                    </button>
                </div>
            </aside>

            <main class="main-content">
                <header class="topbar">
                    <div class="topbar-left">
                        <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Abrir menu">
                            ${icon('menu', 20)}
                        </button>
                        <div>
                            <p class="breadcrumb">SHINOBI VERSE / <span id="breadcrumb-page"></span></p>
                            <h2 id="page-heading">Dashboard</h2>
                        </div>
                    </div>
                    <div class="topbar-right">
                        <button type="button" class="topbar-yen-pill" id="topbar-wallet-btn" title="Ir para a Loja de Cards">
                            ${icon('coin', 14)}
                            <span>${escapeHTML(formatYen(member.yen))}</span>
                        </button>
                        <button type="button" class="topbar-user" id="topbar-profile-btn" title="Abrir Meu Perfil">
                            <span class="status-dot"></span>
                            <span>${escapeHTML(member.nickname)}</span>
                        </button>
                    </div>
                </header>

                <section id="page-content" class="page-content"></section>
            </main>

            <nav class="mobile-bottom-nav" aria-label="Navegação rápida">
                ${dockItems.map(([page, iconName, label]) => `
                    <button type="button" class="mobile-dock-btn ${currentPage === page ? 'active' : ''}" data-page="${page}">
                        ${icon(iconName, 19)}
                        <span>${label}</span>
                    </button>
                `).join('')}
            </nav>
        </div>
    `;

    document.querySelectorAll('[data-page]').forEach(button => {
        button.addEventListener('click', () => {
            setMobileSidebar(false);
            navigate(button.dataset.page);
        });
    });

    document.querySelector('#mobile-menu-btn')?.addEventListener('click', () => setMobileSidebar(true));
    document.querySelector('#sidebar-close-btn')?.addEventListener('click', () => setMobileSidebar(false));
    document.querySelector('#sidebar-backdrop')?.addEventListener('click', () => setMobileSidebar(false));
    document.querySelector('#topbar-wallet-btn')?.addEventListener('click', () => navigate('shop'));
    document.querySelector('#topbar-profile-btn')?.addEventListener('click', () => navigate('profile'));
    document.querySelector('#logout-button')?.addEventListener('click', logout);

    renderPage();
}

function navigate(page) {
    currentPage = page;
    selectedCardId = null;
    mobileSidebarOpen = false;
    if (page === 'inventory') {
        currentShopTab = 'inventory';
    } else if (page === 'shop') {
        currentShopTab = 'store';
    }
    showLayout();
    window.scrollTo({ top: 0, behavior: 'instant' });
}

function setPageHeading(title) {
    const bc = document.querySelector('#breadcrumb-page');
    const hd = document.querySelector('#page-heading');
    if (bc) bc.textContent = title.toUpperCase();
    if (hd) hd.textContent = title;
}

function renderPage() {
    const content = document.querySelector('#page-content');
    if (!content) return;

    if (currentPage === 'chat') {
        setPageHeading('Chat');
        renderChat(content);
    } else if (currentPage === 'shop') {
        currentShopTab = 'store';
        setPageHeading('Loja de Cards');
        renderCardShop(content);
    } else if (currentPage === 'inventory') {
        currentShopTab = 'inventory';
        setPageHeading('Inventário');
        renderCardShop(content);
    } else if (currentPage === 'how-to-play') {
        setPageHeading('Como Jogar');
        renderHowToPlay(content);
    } else if (currentPage === 'ninja-search') {
        setPageHeading('Procurar Ninjas');
        renderNinjaSearch(content);
    } else if (currentPage === 'feed') {
        setPageHeading('Shinobi Network');
        renderFeed(content);
    } else if (currentPage === 'ranking') {
        setPageHeading('Shinobi Ranking');
        renderRanking(content);
    } else if (currentPage === 'profile') {
        setPageHeading('Meu Perfil');
        renderProfile(content);
    } else if (currentPage === 'clans') {
        setPageHeading('Clãs');
        renderClans(content);
    } else if (currentPage === 'settings') {
        setPageHeading('Configurações');
        renderSettings(content);
    } else if (currentPage === 'admin' && canManageMembers()) {
        setPageHeading('Administração');
        renderAdmin(content);
    } else {
        currentPage = 'dashboard';
        setPageHeading('Dashboard');
        renderDashboard(content);
    }
}

/* ============================================================
   CARD SHOP & INVENTORY
   ============================================================ */

function stylizeGothicTitle(text) {
    const map = {
        a: '𝔞', b: '𝔟', c: '𝔠', d: '𝔡', e: '𝔢', f: '𝔣', g: '𝔤',
        h: '𝔥', i: '𝔦', j: '𝔧', k: '𝔨', l: '𝔩', m: '𝔪', n: '𝔫',
        o: '𝔬', p: '𝔭', q: '𝔮', r: '𝔯', s: '𝔰', t: '𝔱', u: '𝔲',
        v: '𝔳', w: '𝔴', x: '𝔵', y: '𝔶', z: '𝔷',
        A: '𝔄', B: '𝔅', C: 'ℭ', D: '𝔇', E: '𝔈', F: '𝔉', G: '𝔊',
        H: 'ℌ', I: 'ℑ', J: '𝔍', K: '𝔎', L: '𝔏', M: '𝔐', N: '𝔑',
        O: '𝔒', P: '𝔓', Q: '𝔔', R: 'ℜ', S: '𝔖', T: '𝔗', U: '𝔘',
        V: '𝔙', W: '𝔚', X: '𝔛', Y: '𝔜', Z: 'ℨ'
    };
    return String(text || '').split('').map(ch => map[ch] || ch).join('');
}

function formatCardTextForCopy(card) {
    const titleLine = `🔰💣 *${card.title}* 💣🔰`;
    const authorLine = card.author_tag ? `   ✧ ${stylizeGothicTitle(card.author_tag)} ✧` : '';
    const statsLines = [
        `⚡ *Categoria:* ${card.category || 'Bukijutsu'}`,
        `🔹 *Chakra:* ${card.chakra_cost || '0%'}`,
        `🔺 *Dano:* ${card.damage_power || '0%'}`
    ];
    const descLine = `📜 *Descrição:* ${card.description || ''}`;
    const effectLine = card.effect_text ? `🔥 *Efeito:* ${card.effect_text}` : '';

    return [
        titleLine,
        authorLine,
        '━━━━━━━━━━━━━━',
        ...statsLines,
        '━━━━━━━━━━━━━━',
        descLine,
        effectLine
    ].filter(Boolean).join('\n');
}

async function copyCardToClipboard(card) {
    const text = formatCardTextForCopy(card);
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const area = document.createElement('textarea');
            area.value = text;
            document.body.appendChild(area);
            area.select();
            document.execCommand('copy');
            area.remove();
        }
        toast('Card copiado com estilo!');
    } catch {
        toast('Não foi possível copiar o card.', 'error');
    }
}

async function renderCardShop(content) {
    const isAdmin = isFullAccess();
    const isInventory = currentShopTab === 'inventory';

    content.innerHTML = `
        <section class="rules-hero">
            <div class="panel-heading" style="margin-bottom:0;">
                <div>
                    <p class="eyebrow">${isInventory ? 'MOCHILA SHINOBI' : 'ARSENAL SHINOBI'} · CARTEIRA: ${escapeHTML(formatYen(member.yen))}</p>
                    <h1>${isInventory ? 'MEU <span>INVENTÁRIO</span>' : 'LOJA DE <span>CARDS</span>'}</h1>
                    <p class="muted">${isInventory
                        ? 'Os teus cards adquiridos. Abre os detalhes, troca a arte ou copia para combate.'
                        : 'Adquire técnicas e armas ninjas uma única vez e monta o teu arsenal.'
                    }</p>
                </div>
                ${isAdmin && !isInventory ? `<button class="primary-button" id="open-add-card">${icon('plus', 16)} Novo card</button>` : ''}
            </div>
        </section>

        <div class="shop-toolbar">
            <div class="rules-tabs" id="shop-tabs">
                <button class="rules-tab ${!isInventory ? 'active' : ''}" data-shop-tab="store">Loja</button>
                <button class="rules-tab ${isInventory ? 'active' : ''}" data-shop-tab="inventory">Inventário</button>
            </div>
            <div class="shop-search-wrap">
                <span class="search-icon-abs">${icon('search', 15)}</span>
                <input id="shop-search-input" type="search" placeholder="Filtrar cards..." value="${escapeHTML(shopSearchQuery)}">
            </div>
        </div>

        <div class="shop-filter-chips" id="shop-category-chips"></div>

        <section id="shop-grid" class="shop-grid">
            <p class="muted">A carregar cards...</p>
        </section>
    `;

    document.querySelectorAll('#shop-tabs .rules-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            currentShopTab = btn.dataset.shopTab;
            currentPage = currentShopTab === 'inventory' ? 'inventory' : 'shop';
            selectedCardId = null;
            renderCardShop(content);
        });
    });

    document.querySelector('#shop-search-input')?.addEventListener('input', (e) => {
        shopSearchQuery = e.target.value;
        drawShopGrid(content);
    });

    if (isAdmin && !isInventory) {
        document.querySelector('#open-add-card')?.addEventListener('click', () => openCardCreatorModal(content));
    }

    await loadShopCards(content);
}

function openCardCreatorModal(content) {
    const body = openModal({
        eyebrow: 'MODO ADM',
        title: 'Adicionar novo card',
        wide: true,
        bodyHtml: `
            <form id="create-card-form" class="form-grid">
                <label>
                    Nome do card
                    <input name="title" maxlength="60" placeholder="Ex: Papel Bomba" required>
                </label>

                <label>
                    Autor / Tag (opcional)
                    <input name="authorTag" maxlength="60" placeholder="Ex: Forja Ferrari">
                </label>

                <label>
                    Categoria
                    <input name="category" maxlength="40" value="Bukijutsu" required>
                </label>

                <label>
                    Preço em Yens
                    <input name="priceYen" type="number" min="0" step="1" value="150" required>
                </label>

                <label>
                    Custo de Chakra
                    <input name="chakraCost" maxlength="40" value="20% 🔹" required>
                </label>

                <label>
                    Dano / Potência
                    <input name="damagePower" maxlength="40" value="130% 🔺" required>
                </label>

                <label class="form-full">
                    Efeito extra (opcional)
                    <input name="effectText" maxlength="120" placeholder="Ex: -20% 💔 de queimadura por round">
                </label>

                <label class="form-full">
                    Descrição
                    <textarea name="description" maxlength="1500" rows="4" placeholder="Explica como a técnica funciona..." required></textarea>
                </label>

                <label class="form-full">
                    Imagem do card da galeria (JPG, PNG ou WEBP · máx. 3 MB)
                    <input name="image" type="file" accept="image/jpeg,image/png,image/webp">
                </label>

                <div class="form-full form-actions">
                    <button class="secondary-button" type="button" id="cancel-create-card">Cancelar</button>
                    <button class="primary-button" type="submit">SALVAR CARD</button>
                </div>
            </form>
        `
    });

    body.querySelector('#cancel-create-card')?.addEventListener('click', closeModal);
    body.querySelector('#create-card-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
            await uploadForm('/cards', 'POST', form);
            toast('Card adicionado à loja!');
            closeModal();
            await loadShopCards(content);
        } catch (error) {
            toast(error.message, 'error');
        }
    });
}

async function uploadCardImage(cardId, file, content) {
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);

    try {
        await uploadForm(`/cards/${cardId}/image`, 'PUT', formData);
        toast('Imagem do card atualizada!');
        await loadShopCards(content);
        if (selectedCardId && Number(selectedCardId) === Number(cardId)) {
            openCardDetailModal(cardId, content);
        }
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function loadShopCards(content) {
    const grid = document.querySelector('#shop-grid');
    if (!grid) return;

    try {
        const data = await api('/cards');
        cardsCache = data.cards || [];
        renderShopCategoryChips(content);
        drawShopGrid(content);
    } catch (error) {
        grid.innerHTML = `<p class="error-text">${escapeHTML(error.message)}</p>`;
    }
}

function renderShopCategoryChips(content) {
    const chipsContainer = document.querySelector('#shop-category-chips');
    if (!chipsContainer) return;

    const baseCards = currentShopTab === 'inventory'
        ? cardsCache.filter(c => Number(c.owned_quantity || 0) > 0)
        : cardsCache;

    const categories = ['Todas', ...new Set(baseCards.map(c => String(c.category || 'Bukijutsu').trim()).filter(Boolean))];
    if (!categories.includes(shopCategoryFilter)) {
        shopCategoryFilter = 'Todas';
    }

    chipsContainer.innerHTML = categories.map(cat => `
        <button type="button" class="filter-chip ${shopCategoryFilter === cat ? 'active' : ''}" data-cat="${escapeHTML(cat)}">
            ${escapeHTML(cat)}
        </button>
    `).join('');

    chipsContainer.querySelectorAll('[data-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
            shopCategoryFilter = btn.dataset.cat;
            renderShopCategoryChips(content);
            drawShopGrid(content);
        });
    });
}

function drawShopGrid(content) {
    const grid = document.querySelector('#shop-grid');
    if (!grid) return;

    const q = shopSearchQuery.trim().toLowerCase();
    const visibleCards = cardsCache.filter(c => {
        if (currentShopTab === 'inventory' && Number(c.owned_quantity || 0) <= 0) return false;
        if (shopCategoryFilter !== 'Todas' && String(c.category || 'Bukijutsu').trim() !== shopCategoryFilter) return false;
        if (q) {
            const hay = `${c.title || ''} ${c.category || ''} ${c.description || ''} ${c.author_tag || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    if (!visibleCards.length) {
        grid.innerHTML = currentShopTab === 'inventory'
            ? '<div class="section-panel"><p class="muted">Nenhum card encontrado no teu inventário. Explora a aba Loja para adquirir novos cards.</p></div>'
            : '<div class="section-panel"><p class="muted">Nenhum card corresponde aos filtros selecionados.</p></div>';
        return;
    }

    grid.innerHTML = visibleCards.map(card => {
        const owned = Number(card.owned_quantity || 0) > 0;
        return `
            <article class="shop-card">
                <div class="shop-card-thumb">
                    ${card.image_path
                        ? `<img src="${escapeHTML(assetUrl(card.image_path))}" alt="${escapeHTML(card.title)}" loading="lazy">`
                        : '<span class="shop-card-emblem">写</span>'
                    }
                    <div class="shop-card-badges">
                        <span class="pill-badge">${escapeHTML(card.category || 'Bukijutsu')}</span>
                        <span class="pill-badge ${owned ? 'emerald' : 'crimson'}">${owned ? 'Adquirido' : 'Disponível'}</span>
                    </div>
                </div>
                <div class="shop-card-body">
                    <h3>${escapeHTML(card.title)}</h3>
                    <div class="shop-card-stats">
                        <span class="pill-badge chakra">Chakra: ${escapeHTML(card.chakra_cost || '0%')}</span>
                        <span class="pill-badge crimson">Dano: ${escapeHTML(card.damage_power || '0%')}</span>
                    </div>
                    <div class="shop-card-meta">
                        <span class="shop-card-price">${formatYen(card.price_yen)}</span>
                        ${card.author_tag ? `<small class="muted">${escapeHTML(card.author_tag)}</small>` : ''}
                    </div>
                    <div class="shop-card-actions">
                        <button class="secondary-button" data-view-card="${Number(card.id)}" style="flex:1;">Ver detalhes</button>
                        <label class="secondary-button" style="cursor:pointer;" title="Trocar imagem">
                            ${icon('camera', 15)}
                            <span>Foto</span>
                            <input type="file" accept="image/jpeg,image/png,image/webp" data-card-photo="${Number(card.id)}" style="display:none;">
                        </label>
                        ${currentShopTab !== 'inventory' ? (
                            owned
                                ? `<button class="secondary-button" type="button" disabled>Comprado</button>`
                                : `<button class="primary-button" data-buy-card="${Number(card.id)}">Comprar</button>`
                        ) : ''}
                    </div>
                </div>
            </article>
        `;
    }).join('');

    grid.querySelectorAll('[data-view-card]').forEach(btn => {
        btn.addEventListener('click', () => {
            selectedCardId = Number(btn.dataset.viewCard);
            openCardDetailModal(selectedCardId, content);
        });
    });

    grid.querySelectorAll('[data-card-photo]').forEach(input => {
        input.addEventListener('change', async () => {
            const file = input.files?.[0];
            const id = Number(input.dataset.cardPhoto);
            if (file) {
                await uploadCardImage(id, file, content);
            }
            input.value = '';
        });
    });

    grid.querySelectorAll('[data-buy-card]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = Number(btn.dataset.buyCard);
            try {
                const res = await api(`/cards/${id}/buy`, { method: 'POST' });
                if (res.member) member = res.member;
                toast(res.message || 'Card comprado!');
                showLayout();
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    });
}

function openCardDetailModal(cardId, content) {
    const card = cardsCache.find(item => Number(item.id) === Number(cardId));
    if (!card) return;

    const owned = Number(card.owned_quantity || 0) > 0;
    const body = openModal({
        eyebrow: 'DETALHES DO CARD',
        title: card.title,
        wide: true,
        onClose: () => { selectedCardId = null; },
        bodyHtml: `
            ${card.author_tag ? `<p class="muted" style="margin-bottom:14px;">Criação: ✧ ${escapeHTML(stylizeGothicTitle(card.author_tag))} ✧</p>` : ''}

            ${card.image_path ? `
                <div style="margin-bottom:14px;border-radius:12px;overflow:hidden;border:1px solid var(--border);max-height:260px;background:#08090c;">
                    <img src="${escapeHTML(assetUrl(card.image_path))}" alt="${escapeHTML(card.title)}" style="width:100%;max-height:260px;object-fit:contain;">
                </div>
            ` : ''}

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
                <span class="pill-badge">${escapeHTML(card.category || 'Bukijutsu')}</span>
                <span class="pill-badge chakra">Chakra: ${escapeHTML(card.chakra_cost || '0%')}</span>
                <span class="pill-badge crimson">Dano: ${escapeHTML(card.damage_power || '0%')}</span>
                <span class="pill-badge gold">${formatYen(card.price_yen)}</span>
                ${owned ? '<span class="pill-badge emerald">No teu Inventário</span>' : ''}
            </div>

            <div class="card-detail-parts">
                <div class="card-part-box">
                    <strong>DESCRIÇÃO</strong>
                    <p>${escapeHTML(card.description || '')}</p>
                </div>

                ${card.effect_text ? `
                    <div class="card-part-box">
                        <strong>EFEITO ESPECIAL</strong>
                        <p>${escapeHTML(card.effect_text)}</p>
                    </div>
                ` : ''}
            </div>

            <div class="card-copy-footer">
                <label class="secondary-button" style="cursor:pointer;">
                    ${icon('camera', 15)}
                    <span>Trocar imagem</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" id="detail-card-photo" style="display:none;">
                </label>
                <button class="primary-button" type="button" id="copy-card-btn">
                    ${icon('copy', 15)}
                    <span>Copiar card</span>
                </button>
            </div>
        `
    });

    body.querySelector('#detail-card-photo')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (file) await uploadCardImage(card.id, file, content);
        e.target.value = '';
    });

    body.querySelector('#copy-card-btn')?.addEventListener('click', () => {
        copyCardToClipboard(card);
    });
}

/* ============================================================
   COMO JOGAR (REGRAS)
   ============================================================ */

function renderHowToPlay(content) {
    const ranks = [
        ['Lenda Shinobi', '1.500% ❤️ · 2.500% 🔹'],
        ['Imperador Shinobi', '1.400% ❤️ · 2.350% 🔹'],
        ['Deus Shinobi', '1.300% ❤️ · 2.200% 🔹'],
        ['Rikudou', '1.200% ❤️ · 2.200% 🔹'],
        ['Anciao', '1.100% ❤️ · 2.000% 🔹'],
        ['Kage', '1.000% ❤️ · 1.800% 🔹'],
        ['Daimyo', '900% ❤️ · 1.600% 🔹'],
        ['Sannin', '800% ❤️ · 1.400% 🔹'],
        ['Akatsuki', '600% ❤️ · 1.200% 🔹'],
        ['Anbu', '500% ❤️ · 1.000% 🔹'],
        ['Jounin', '400% ❤️ · 800% 🔹'],
        ['Chunin', '300% ❤️ · 600% 🔹'],
        ['Gennin', '200% ❤️ · 400% 🔹']
    ];

    const sections = {
        basico: `
            <div class="rules-grid">
                <article class="rules-card">
                    <h3>Início como Gennin</h3>
                    <ul>
                        <li>Todo mundo entra como <strong>Gennin</strong> e evolui com missões, eventos e exames.</li>
                        <li><strong>Vida (HP):</strong> Se zerar, você perde. Gennin começa com <strong>200% ❤️</strong>.</li>
                        <li><strong>Chakra:</strong> Energia para jutsus. Se acabar, sobra apenas Taijutsu básico. Gennin começa com <strong>400% 🔹</strong>.</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Dinâmica do Placar</h3>
                    <ul>
                        <li>Mostra nome, clã, vida e chakra dos dois lados.</li>
                        <li>Alternância padrão: um joga <strong>Falha</strong> e o outro <strong>Taijutsu</strong>, depois invertem.</li>
                        <li><strong>Dica:</strong> Não abra com ninjutsu ofensivo direto; comece com <strong>Falha</strong> para ler o ritmo e evitar reflexo/jutsu maior.</li>
                    </ul>
                    <div class="rules-example">Exemplo: Gloxinia usa Ninjutsu (50% dano / 50% chakra) vs Droly com Taijutsu.
Droly vai para 150% ❤️ e Gloxinia para 350% 🔹.</div>
                </article>
            </div>

            <section class="section-panel">
                <div class="panel-heading">
                    <div>
                        <p class="eyebrow">HIERARQUIA</p>
                        <h2>Patentes do RPG</h2>
                    </div>
                </div>
                <div class="ranks-grid">
                    ${ranks.map(([name, stats]) => `
                        <div class="rank-item">
                            <strong>${escapeHTML(name)}</strong>
                            <span>${escapeHTML(stats)}</span>
                        </div>
                    `).join('')}
                </div>
            </section>
        `,
        combate: `
            <div class="rules-grid">
                <article class="rules-card">
                    <h3>Falha</h3>
                    <ul>
                        <li>Só funciona se for jogada <strong>em primeiro</strong> no round.</li>
                        <li>Falha qualquer jutsu ou taijutsu — <strong>exceto Fuga e Camuflagem</strong>.</li>
                        <li>Se jogada primeiro, também falha <strong>ativação</strong>.</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Genjutsu (Básico e Espelho)</h3>
                    <ul>
                        <li><strong>Básico:</strong> Funciona como Falha, mas falha tudo <strong>menos Fuga</strong>.</li>
                        <li><strong>Espelho:</strong> Devolve ninjutsu à distância ou normal ao inimigo, exceto <em>Clone, Ataque/Defesa e Paralisia</em>.</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Taijutsus</h3>
                    <ul>
                        <li><strong>Básico à distância:</strong> Kunais/shurikens. Ambos levam dano se ambos usarem.</li>
                        <li><strong>Básico corpo a corpo:</strong> Ganha de à distância; se ambos usarem o mesmo básico, ambos sofrem dano.</li>
                        <li><strong>Especial (1x por partida):</strong> 130% supera 200% &gt; 150% &gt; 180%. 180% perde para todos exceto básico (ambos levam dano). Se empatar no especial, quem jogou primeiro vence.</li>
                        <li><strong>Lendário (400% / 450%):</strong> Supera especial e básico. <strong>Ninjutsu</strong> anula taijutsu.</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Clones e Ninjutsu</h3>
                    <ul>
                        <li><strong>Clone em ataque:</strong> Vira ninjutsu de ataque e é destruído ao fim do golpe.</li>
                        <li><strong>Clone em defesa:</strong> Protege até ser destruído; bom contra defesa simples.</li>
                        <li><strong>Paralisia vs Clone:</strong> Se o clone já estava ativo (<em>Clone ON</em>), segura o golpe. Se a paralisia veio antes, o clone sai <em>OFF</em>.</li>
                        <li><strong>Ninjutsu:</strong> Maior anula menor; iguais se anulam; atravessa taijutsu. <strong>Ataque/Defesa</strong> defende e ataca ao mesmo tempo.</li>
                    </ul>
                </article>
            </div>
        `,
        habilidades: `
            <div class="rules-grid">
                <article class="rules-card">
                    <h3>Paralisação</h3>
                    <ul>
                        <li><strong>Ninjutsu + Paralisia:</strong> Não se anulam; ambos podem acertar conforme a ordem e o HP.</li>
                        <li><strong>Ativação + Paralisia:</strong> Entra em countdown e só volta a contar no final do próximo turno após sair da paralisia.</li>
                        <li><strong>60% e 70%:</strong> Sofrem dano de taijutsu e ninjutsu maior; 70% vence no mesmo round, 60% ganha de genjutsu e queimadura.</li>
                        <li><strong>Queimadura vs Genjutsu:</strong> Quem joga primeiro vence o outro (genjutsu primeiro também supera 60% de dano).</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Fuga, HP, Imunidade e Desempate</h3>
                    <ul>
                        <li><strong>Fuga:</strong> Escapa de ninjutsu, falha e taijutsu (salvo rastreamento; fuga imune a rastreio escapa de tudo).</li>
                        <li><strong>Aumento de HP:</strong> Pode ultrapassar o HP base do nível (diferente de regeneração, que só recupera o perdido).</li>
                        <li><strong>Ativação / Imunidade:</strong> Até 6 ativações por round até usar ninjutsu, genjutsu, falha ou taijutsu. Falha não anula ativação já feita.</li>
                        <li><strong>Desempate:</strong> Se ambos zeram o HP, vence quem tiver mais chakra; empatou, olha o chakra do round anterior e depois o HP do round anterior.</li>
                    </ul>
                </article>
            </div>
        `,
        progressao: `
            <div class="rules-grid">
                <article class="rules-card">
                    <h3>Exames, Torneios e Eventos</h3>
                    <ul>
                        <li><strong>Exames de Graduação:</strong> Lutas para subir de patente usando cards de missão e evento.</li>
                        <li><strong>Torneios e Eventos:</strong> Acontecem na vila ou no clã (Arma, Yen, recrutamento e eventos de clã).</li>
                    </ul>
                </article>

                <article class="rules-card">
                    <h3>Como Recrutar</h3>
                    <ul>
                        <li>Após entrar no clã e fazer missões, surgem missões que pedem recrutamento.</li>
                        <li>Convide o amigo, explique o RPG e deixe <strong>ele</strong> escolher o clã e o nick.</li>
                        <li>Não force se ele recusar e fale com o Sensei do clã em caso de dúvida.</li>
                    </ul>
                </article>
            </div>
        `
    };

    content.innerHTML = `
        <section class="rules-hero">
            <p class="eyebrow">GUIA OFICIAL · LEVI</p>
            <h1>COMO <span>JOGAR</span></h1>
            <p class="muted">Regras resumidas do RPG da Associação Ninja, diretas ao ponto.</p>
        </section>

        <div class="rules-tabs" id="rules-tabs">
            <button class="rules-tab ${currentRulesTab === 'basico' ? 'active' : ''}" data-tab="basico">Básico &amp; Patentes</button>
            <button class="rules-tab ${currentRulesTab === 'combate' ? 'active' : ''}" data-tab="combate">Combate &amp; Lutas SC</button>
            <button class="rules-tab ${currentRulesTab === 'habilidades' ? 'active' : ''}" data-tab="habilidades">Paralisia &amp; Habilidades</button>
            <button class="rules-tab ${currentRulesTab === 'progressao' ? 'active' : ''}" data-tab="progressao">Exames &amp; Recruta</button>
        </div>

        <section id="rules-body">${sections[currentRulesTab] || sections.basico}</section>
    `;

    document.querySelectorAll('#rules-tabs .rules-tab').forEach(button => {
        button.addEventListener('click', () => {
            currentRulesTab = button.dataset.tab;
            renderHowToPlay(content);
        });
    });
}

/* ============================================================
   DASHBOARD
   ============================================================ */

function renderDashboard(content) {
    content.innerHTML = `
        <section class="welcome-section">
            <div class="welcome-copy">
                <p class="eyebrow">BEM-VINDO À ASSOCIAÇÃO NINJA</p>
                <h1>Olá, <span>${escapeHTML(member.nickname)}</span>.</h1>
                <p class="muted">O teu caminho ninja continua. Acompanha o teu clã, entra no chat em tempo real ou equipa novos cards.</p>
                <div class="hero-actions">
                    <button type="button" class="primary-button" id="dash-go-chat">${icon('chat', 16)} Abrir Chat</button>
                    <button type="button" class="secondary-button" id="dash-go-shop">${icon('shop', 16)} Loja de Cards</button>
                    <button type="button" class="secondary-button" id="dash-go-feed">${icon('feed', 16)} Shinobi Network</button>
                </div>
            </div>
            <div class="sharingan-decoration">${sharinganSvg('sharingan-spin-slow')}</div>
        </section>

        <section class="statistics">
            <article class="stat-card">
                <div class="stat-card-top">
                    <span class="stat-label">PATENTE</span>
                    <div class="stat-icon">${icon('ranking', 15)}</div>
                </div>
                <strong>${escapeHTML(member.rank || 'Gennin')}</strong>
                <span class="stat-note">Classificação ninja</span>
            </article>
            <article class="stat-card">
                <div class="stat-card-top">
                    <span class="stat-label">CLÃ</span>
                    <div class="stat-icon">${icon('clans', 15)}</div>
                </div>
                <strong>${escapeHTML(clanName(member.clan))}</strong>
                <span class="stat-note">A tua linhagem</span>
            </article>
            <article class="stat-card">
                <div class="stat-card-top">
                    <span class="stat-label">CARGO</span>
                    <div class="stat-icon">${icon('admin', 15)}</div>
                </div>
                <strong>${escapeHTML(member.title || 'Sem cargo')}</strong>
                <span class="stat-note">O teu título</span>
            </article>
            <article class="stat-card gold-accent">
                <div class="stat-card-top">
                    <span class="stat-label">CARTEIRA</span>
                    <div class="stat-icon">${icon('coin', 15)}</div>
                </div>
                <strong>${formatYen(member.yen)}</strong>
                <span class="stat-note">Yens disponíveis</span>
            </article>
        </section>

        <section class="dashboard-shortcuts">
            <button type="button" class="shortcut-card" data-shortcut="inventory">
                <div class="shortcut-icon">${icon('inventory', 20)}</div>
                <div>
                    <strong>Meu Inventário</strong>
                    <span>Cards e técnicas prontas</span>
                </div>
            </button>
            <button type="button" class="shortcut-card" data-shortcut="ranking">
                <div class="shortcut-icon">${icon('ranking', 20)}</div>
                <div>
                    <strong>Shinobi Ranking</strong>
                    <span>Classificação da associação</span>
                </div>
            </button>
            <button type="button" class="shortcut-card" data-shortcut="clans">
                <div class="shortcut-icon">${icon('clans', 20)}</div>
                <div>
                    <strong>Clãs Ninjas</strong>
                    <span>Entrar no chat do clã</span>
                </div>
            </button>
            <button type="button" class="shortcut-card" data-shortcut="how-to-play">
                <div class="shortcut-icon">${icon('book', 20)}</div>
                <div>
                    <strong>Como Jogar</strong>
                    <span>Regras e patentes RPG</span>
                </div>
            </button>
        </section>

        <section class="section-panel">
            <div class="panel-heading" style="margin-bottom:8px;">
                <div>
                    <p class="eyebrow">IDENTIDADE NINJA</p>
                    <h2>O teu caminho</h2>
                </div>
                <button class="secondary-button" id="go-profile">Ver ficha completa</button>
            </div>
            <p class="muted">
                Cumpre missões, participa nos eventos da vila e conquista o teu lugar entre as lendas do Shinobi Verse.
            </p>
        </section>
    `;

    document.querySelector('#dash-go-chat')?.addEventListener('click', () => navigate('chat'));
    document.querySelector('#dash-go-shop')?.addEventListener('click', () => navigate('shop'));
    document.querySelector('#dash-go-feed')?.addEventListener('click', () => navigate('feed'));
    document.querySelector('#go-profile')?.addEventListener('click', () => navigate('profile'));
    content.querySelectorAll('[data-shortcut]').forEach(btn => {
        btn.addEventListener('click', () => navigate(btn.dataset.shortcut));
    });
}

/* ============================================================
   NINJA SEARCH & PUBLIC PROFILE
   ============================================================ */

function renderNinjaSearch(content, initialQuery = '') {
    content.innerHTML = `
        <section class="section-panel ninja-search-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">REGISTO SHINOBI</p>
                    <h2>Procurar ninjas</h2>
                    <p class="muted">Encontra qualquer ninja da associação pelo seu nickname.</p>
                </div>
            </div>

            <label class="ninja-search-box">
                <span>${icon('search', 18)}</span>
                <input
                    id="ninja-search-input"
                    type="search"
                    maxlength="40"
                    autocomplete="off"
                    placeholder="Escreve o nickname..."
                    value="${escapeHTML(initialQuery)}"
                >
            </label>

            <p class="muted ninja-search-hint">
                Escreve pelo menos 2 caracteres para pesquisar.
            </p>

            <div id="ninja-search-results" class="ninja-search-results">
                ${initialQuery.length >= 2
                    ? '<p class="muted">A pesquisar ninjas...</p>'
                    : '<p class="muted">Os resultados aparecerão aqui.</p>'
                }
            </div>
        </section>
    `;

    const input = document.querySelector('#ninja-search-input');
    const results = document.querySelector('#ninja-search-results');

    let requestNumber = 0;

    async function search(query) {
        const currentRequest = ++requestNumber;
        const term = query.trim();

        if (term.length < 2) {
            results.innerHTML = '<p class="muted">Escreve pelo menos 2 caracteres para pesquisar.</p>';
            return;
        }

        results.innerHTML = '<p class="muted">A procurar ninjas...</p>';

        try {
            const data = await api(`/members/search?q=${encodeURIComponent(term)}`);
            if (currentRequest !== requestNumber) return;

            const ninjas = data.members || [];
            if (!ninjas.length) {
                results.innerHTML = '<p class="muted">Nenhum ninja encontrado com esse nickname.</p>';
                return;
            }

            results.innerHTML = ninjas.map(ninja => `
                <button type="button" class="ninja-search-result" data-ninja-id="${Number(ninja.id)}">
                    <span class="ninja-search-avatar">
                        ${avatarHtml(ninja.avatar_path, ninja.nickname)}
                    </span>
                    <span class="ninja-search-info">
                        <strong>${escapeHTML(ninja.nickname)}</strong>
                        <small>${escapeHTML(clanName(ninja.clan))} · ${escapeHTML(ninja.rank || 'Gennin')}</small>
                    </span>
                    <span class="ninja-search-arrow">›</span>
                </button>
            `).join('');

            results.querySelectorAll('[data-ninja-id]').forEach(button => {
                button.addEventListener('click', () => {
                    const selected = ninjas.find(n => Number(n.id) === Number(button.dataset.ninjaId));
                    if (selected) renderPublicNinjaProfile(content, selected, term);
                });
            });
        } catch (error) {
            if (currentRequest !== requestNumber) return;
            results.innerHTML = `<p class="error-text">${escapeHTML(error.message)}</p>`;
        }
    }

    input.addEventListener('input', () => search(input.value));
    if (initialQuery.trim().length >= 2) search(initialQuery);
    input.focus();
}

function renderPublicNinjaProfile(content, ninja, previousQuery = '') {
    content.innerHTML = `
        <div>
            <button type="button" class="secondary-button" id="ninja-search-back">
                ${icon('back', 16)} Voltar à pesquisa
            </button>
        </div>

        <section class="section-panel editor-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">FICHA DO SHINOBI</p>
                    <h2>${escapeHTML(ninja.nickname)}</h2>
                    <p class="muted">Membro da associação ninja</p>
                </div>
                ${ninja.avatar_path
                    ? `<img class="profile-avatar" src="${escapeHTML(assetUrl(ninja.avatar_path))}" alt="Fotografia de ${escapeHTML(ninja.nickname)}">`
                    : '<div class="profile-emblem">写</div>'
                }
            </div>

            <div class="profile-grid">
                <div class="profile-field"><span>Patente</span><strong>${escapeHTML(ninja.rank || 'Gennin')}</strong></div>
                <div class="profile-field"><span>Clã</span><strong>${escapeHTML(clanName(ninja.clan))}</strong></div>
                <div class="profile-field"><span>Cargo</span><strong>${escapeHTML(ninja.title || 'Sem cargo')}</strong></div>
                <div class="profile-field"><span>Yens</span><strong>${formatYen(ninja.yen)}</strong></div>
            </div>
        </section>
    `;

    document.querySelector('#ninja-search-back')
        ?.addEventListener('click', () => renderNinjaSearch(content, previousQuery));
}

/* ============================================================
   PROFILE
   ============================================================ */

function renderProfile(content) {
    const fullAccess = isFullAccess();
    const clanAdmin = isClanAdmin();

    content.innerHTML = `
        <section class="section-panel editor-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">FICHA DO SHINOBI</p>
                    <h2>${escapeHTML(member.nickname)}</h2>
                    <p class="muted">${escapeHTML(roleLabel(member.site_role))}</p>
                </div>
                ${member.avatar_path
                    ? `<img class="profile-avatar" src="${escapeHTML(assetUrl(member.avatar_path))}" alt="Fotografia de perfil">`
                    : '<div class="profile-emblem">写</div>'
                }
            </div>

            <div class="profile-grid">
                <div class="profile-field"><span>Patente</span><strong>${escapeHTML(member.rank || 'Gennin')}</strong></div>
                <div class="profile-field"><span>Clã</span><strong>${escapeHTML(clanName(member.clan))}</strong></div>
                <div class="profile-field"><span>Cargo</span><strong>${escapeHTML(member.title || 'Sem cargo')}</strong></div>
                <div class="profile-field"><span>Yens</span><strong>${formatYen(member.yen)}</strong></div>
            </div>
        </section>

        <section class="section-panel" id="profile-ranking">
            <p class="muted">A carregar as tuas posições no ranking...</p>
        </section>

        <section class="section-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">IDENTIDADE VISUAL</p>
                    <h2>Fotografia de perfil</h2>
                    <p class="muted">Escolhe a imagem que representa o teu personagem.</p>
                </div>
            </div>

            <form id="avatar-form" class="avatar-upload-form">
                <div class="avatar-preview-area">
                    <img id="avatar-preview"
                        src="${member.avatar_path ? escapeHTML(assetUrl(member.avatar_path)) : ''}"
                        alt="Pré-visualização"
                        class="${member.avatar_path ? '' : 'hidden'}">
                    <div id="avatar-placeholder" class="${member.avatar_path ? 'hidden' : ''}">写</div>
                </div>

                <div class="avatar-upload-controls">
                    <label class="file-picker">
                        <input id="avatar-file" type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required>
                        <span>${icon('camera', 15)} Escolher imagem</span>
                    </label>
                    <p class="muted">JPG, PNG ou WEBP · Máximo 2 MB</p>
                    <button class="primary-button" type="submit">GUARDAR FOTOGRAFIA</button>
                </div>
            </form>
        </section>

        <section class="section-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">PERSONALIZAÇÃO</p>
                    <h2>Editar perfil</h2>
                </div>
            </div>

            <form id="profile-form" class="form-grid">
                <label class="form-full">
                    Nome de exibição
                    <input name="nickname" maxlength="40" value="${escapeHTML(member.nickname || '')}" required>
                </label>

                ${fullAccess || clanAdmin ? `
                    <label>
                        Patente
                        <select name="rank">
                            ${ALL_RPG_RANKS.filter(r => canPromoteToHighRankUI() || !HIGH_TIER_RANKS.includes(r.toLowerCase())).map(rank => `
                                <option value="${rank}" ${member.rank === rank ? 'selected' : ''}>${rank}</option>
                            `).join('')}
                        </select>
                    </label>
                    <label>
                        Cargo / Título
                        <input name="title" maxlength="60" value="${escapeHTML(member.title || '')}" placeholder="Sem cargo">
                    </label>
                    <label>
                        Yens
                        <input name="yen" type="number" min="0" step="1" value="${Number(member.yen || 0)}">
                    </label>
                    ${fullAccess ? `
                        <label>
                            Vitórias
                            <input name="wins" type="number" min="0" step="1" value="${Number(member.wins || 0)}">
                        </label>
                        <label>
                            Derrotas
                            <input name="losses" type="number" min="0" step="1" value="${Number(member.losses || 0)}">
                        </label>
                    ` : ''}
                ` : ''}

                ${fullAccess ? `
                    <label>
                        Clã
                        <select name="clanId">
                            <option value="">Sem clã</option>
                            ${[
                                [1, 'Uchiha'],
                                [2, 'Uzumaki'],
                                [3, 'Hyuga'],
                                [4, 'Senju']
                            ].map(([id, name]) => `
                                <option value="${id}" ${Number(member.clan_id) === id ? 'selected' : ''}>${name}</option>
                            `).join('')}
                        </select>
                    </label>
                ` : ''}

                <div class="form-full form-actions">
                    <button class="primary-button" type="submit">GUARDAR ALTERAÇÕES</button>
                </div>
            </form>
        </section>
    `;

    document.querySelector('#profile-form')?.addEventListener('submit', saveOwnProfile);
    document.querySelector('#avatar-form')?.addEventListener('submit', saveAvatar);
    document.querySelector('#avatar-file')?.addEventListener('change', previewAvatar);

    loadProfileRanking();
}

function previewAvatar(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
        toast('Escolhe uma imagem JPG, PNG ou WEBP.', 'error');
        event.target.value = '';
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        toast('A imagem não pode ultrapassar 2 MB.', 'error');
        event.target.value = '';
        return;
    }

    const preview = document.querySelector('#avatar-preview');
    const placeholder = document.querySelector('#avatar-placeholder');
    preview.src = URL.createObjectURL(file);
    preview.classList.remove('hidden');
    placeholder.classList.add('hidden');
}

async function saveAvatar(event) {
    event.preventDefault();
    const file = document.querySelector('#avatar-file')?.files?.[0];
    if (!file) return toast('Escolhe uma imagem primeiro.', 'error');

    const formData = new FormData();
    formData.append('avatar', file);

    try {
        const data = await uploadForm(`/members/${member.id}/avatar`, 'POST', formData);
        member = data.member;
        toast('Fotografia de perfil atualizada.');
        render();
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function saveOwnProfile(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = {
        nickname: form.get('nickname').trim()
    };

    if (isFullAccess() || isClanAdmin()) {
        fields.rank = form.get('rank');
        fields.title = form.get('title').trim();
        fields.yen = Number(form.get('yen'));
    }

    if (isFullAccess()) {
        fields.wins = Number(form.get('wins'));
        fields.losses = Number(form.get('losses'));
        fields.clanId = form.get('clanId') === '' ? null : Number(form.get('clanId'));
    }

    try {
        const data = await api(`/members/${member.id}`, {
            method: 'PUT',
            body: JSON.stringify(fields)
        });
        member = data.member || await refreshMember();
        toast('Perfil atualizado.');
        render();
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function refreshMember() {
    const data = await api('/auth/me');
    return data.member || data;
}

/* ============================================================
   RANKING
   ============================================================ */

async function renderRanking(content) {
    content.innerHTML = `
        <section class="ranking-intro">
            <p class="eyebrow">O LEGADO DOS SHINOBI</p>
            <h2>SHINOBI <span>RANKING</span></h2>
            <p class="muted">Os ninjas mais destacados da associação em cada categoria.</p>
        </section>

        <section class="section-panel">
            <div class="ranking-tabs" id="ranking-tabs" style="margin-bottom:20px;">
                <button class="ranking-tab active" data-ranking="yen">Yens</button>
                <button class="ranking-tab" data-ranking="wins">Vitórias</button>
                <button class="ranking-tab" data-ranking="losses">Derrotas</button>
                <button class="ranking-tab" data-ranking="ranks">Patentes</button>
            </div>
            <div id="ranking-content">
                <p class="muted">A carregar classificação...</p>
            </div>
        </section>
    `;

    try {
        const data = await api('/members/rankings');
        const rankings = data.rankings || {};
        const positions = data.myPositions || {};
        const rankingContent = document.querySelector('#ranking-content');
        const tabs = document.querySelector('#ranking-tabs');
        if (!rankingContent || !tabs) return;

        function formatValue(category, val) {
            if (category === 'yen') return formatYen(val);
            if (category === 'ranks') return escapeHTML(val);
            return `${Number(val)} ${category === 'wins' ? 'vitórias' : 'derrotas'}`;
        }

        function showRanking(category) {
            const entries = rankings[category] || [];
            const labels = {
                yen: 'Yens',
                wins: 'Vitórias',
                losses: 'Derrotas',
                ranks: 'Patentes'
            };

            tabs.querySelectorAll('.ranking-tab').forEach(button => {
                button.classList.toggle('active', button.dataset.ranking === category);
            });

            const myPosition = positions[category];
            const myEntry = entries.find(item => Number(item.id) === Number(member.id));

            const top3 = entries.slice(0, 3);
            const podiumHtml = top3.length ? `
                <div class="ranking-podium">
                    ${top3.map((item, idx) => `
                        <article class="podium-card podium-${idx + 1}">
                            <span class="podium-rank">#${item.position} LUGAR</span>
                            <div class="ranking-avatar">${avatarHtml(item.avatar_path, item.nickname)}</div>
                            <strong>${escapeHTML(item.nickname)}</strong>
                            <small>${escapeHTML(item.rank || 'Gennin')} · ${escapeHTML(clanName(item.clan))}</small>
                            <span class="podium-value">${formatValue(category, item.value)}</span>
                        </article>
                    `).join('')}
                </div>
            ` : '';

            const rows = entries.map(item => {
                const isMe = Number(item.id) === Number(member.id);
                return `
                    <article class="ranking-row ${isMe ? 'ranking-me' : ''} ${item.position <= 3 ? `ranking-top-${item.position}` : ''}">
                        <div class="ranking-position">${item.position}º</div>
                        <div class="ranking-avatar">${avatarHtml(item.avatar_path, item.nickname)}</div>
                        <div class="ranking-member-info">
                            <strong>${escapeHTML(item.nickname)} ${isMe ? '<span class="ranking-you">TU</span>' : ''}</strong>
                            <span>${escapeHTML(item.rank || 'Gennin')} · ${escapeHTML(clanName(item.clan))}</span>
                        </div>
                        <strong class="ranking-value">${formatValue(category, item.value)}</strong>
                    </article>
                `;
            }).join('');

            rankingContent.innerHTML = `
                <div class="ranking-category-heading">
                    <div>
                        <p class="eyebrow">CLASSIFICAÇÃO</p>
                        <h3>${labels[category]}</h3>
                    </div>
                    <span>${entries.length} ninjas</span>
                </div>
                <div class="ranking-my-position">
                    <span>A TUA POSIÇÃO</span>
                    <strong>${myPosition ? `${myPosition}º lugar` : 'Sem classificação'}</strong>
                    <small>${myEntry ? formatValue(category, myEntry.value) : 'Ainda sem dados'}</small>
                </div>
                ${podiumHtml}
                <div class="ranking-list">
                    ${rows || '<p class="muted">Ainda não existem membros nesta classificação.</p>'}
                </div>
            `;
        }

        tabs.querySelectorAll('.ranking-tab').forEach(button => {
            button.addEventListener('click', () => showRanking(button.dataset.ranking));
        });

        showRanking('yen');
    } catch (error) {
        const area = document.querySelector('#ranking-content');
        if (area) area.innerHTML = `<p class="error-text">${escapeHTML(error.message)}</p>`;
    }
}

async function loadProfileRanking() {
    const area = document.querySelector('#profile-ranking');
    if (!area) return;

    try {
        const data = await api('/members/rankings');
        const positions = data.myPositions || {};

        const cards = [
            ['Yens', positions.yen, formatYen(member.yen)],
            ['Vitórias', positions.wins, `${Number(member.wins || 0)} vitórias`],
            ['Derrotas', positions.losses, `${Number(member.losses || 0)} derrotas`],
            ['Patente', positions.ranks, escapeHTML(member.rank || 'Gennin')]
        ];

        area.innerHTML = `
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">A TUA JORNADA</p>
                    <h2>As minhas posições</h2>
                    <p class="muted">A tua posição atual em cada classificação.</p>
                </div>
            </div>
            <div class="profile-ranking-grid">
                ${cards.map(([label, position, value]) => `
                    <article class="profile-ranking-card">
                        <span>${label}</span>
                        <strong>${position ? `${position}º` : '—'}</strong>
                        <small>${value}</small>
                    </article>
                `).join('')}
            </div>
        `;
    } catch {
        area.innerHTML = `
            <p class="eyebrow">AS MINHAS POSIÇÕES</p>
            <p class="muted">Não foi possível carregar o ranking.</p>
        `;
    }
}

/* ============================================================
   SHINOBI NETWORK (FEED)
   ============================================================ */

async function renderFeed(content) {
    content.innerHTML = `
        <div class="feed-shell">
            <section class="feed-intro">
                <p class="eyebrow">A REDE DOS SHINOBI</p>
                <h1>SHINOBI <span>NETWORK</span></h1>
                <p class="muted">Partilha a tua jornada. A tua voz também faz parte da história.</p>
            </section>

            <section class="section-panel feed-composer">
                <div class="feed-composer-heading">
                    <div class="avatar-small">
                        ${avatarHtml(member.avatar_path, member.nickname)}
                    </div>
                    <div>
                        <strong>${escapeHTML(member.nickname)}</strong>
                        <span>O que se passa no mundo ninja?</span>
                    </div>
                </div>

                <form id="post-form">
                    <textarea id="post-content" name="content" maxlength="2000" placeholder="Escreve uma publicação..." rows="4"></textarea>

                    <div id="post-image-preview" class="post-image-preview hidden">
                        <img id="post-preview-img" alt="Pré-visualização da imagem">
                        <button type="button" id="remove-post-image" class="remove-image-button">Remover imagem</button>
                    </div>

                    <div class="feed-composer-actions">
                        <label class="file-picker">
                            <input id="post-image" type="file" accept="image/jpeg,image/png,image/webp">
                            <span>${icon('camera', 15)} Adicionar imagem</span>
                        </label>
                        <span class="feed-char-count" id="post-char-count">0/2000</span>
                        <button class="primary-button" type="submit">PUBLICAR</button>
                    </div>
                    <p class="feed-upload-note">JPG, PNG ou WEBP · Máximo 5 MB</p>
                </form>
            </section>

            <section id="feed-posts" class="feed-posts">
                <p class="muted">A carregar publicações...</p>
            </section>
        </div>
    `;

    const form = document.querySelector('#post-form');
    const text = document.querySelector('#post-content');
    const imageInput = document.querySelector('#post-image');

    text.addEventListener('input', () => {
        document.querySelector('#post-char-count').textContent = `${text.value.length}/2000`;
    });

    imageInput.addEventListener('change', previewPostImage);
    document.querySelector('#remove-post-image').addEventListener('click', clearPostImage);
    form.addEventListener('submit', createFeedPost);

    await loadFeedPosts();
}

function previewPostImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
        toast('Escolhe uma imagem JPG, PNG ou WEBP.', 'error');
        event.target.value = '';
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        toast('A imagem não pode ultrapassar 5 MB.', 'error');
        event.target.value = '';
        return;
    }

    document.querySelector('#post-preview-img').src = URL.createObjectURL(file);
    document.querySelector('#post-image-preview').classList.remove('hidden');
}

function clearPostImage() {
    document.querySelector('#post-image').value = '';
    document.querySelector('#post-preview-img').removeAttribute('src');
    document.querySelector('#post-image-preview').classList.add('hidden');
}

async function createFeedPost(event) {
    event.preventDefault();

    const text = document.querySelector('#post-content').value.trim();
    const image = document.querySelector('#post-image').files?.[0];
    if (!text && !image) {
        return toast('Escreve alguma coisa ou escolhe uma imagem.', 'error');
    }

    const formData = new FormData();
    formData.append('content', text);
    if (image) formData.append('image', image);

    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'A PUBLICAR...';

    try {
        await uploadForm('/feed', 'POST', formData);
        toast('Publicação enviada para a rede.');
        await loadFeedPosts();
        document.querySelector('#post-form')?.reset();
        document.querySelector('#post-char-count').textContent = '0/2000';
        clearPostImage();
    } catch (error) {
        toast(error.message, 'error');
    } finally {
        button.disabled = false;
        button.textContent = 'PUBLICAR';
    }
}

async function loadFeedPosts() {
    const container = document.querySelector('#feed-posts');
    if (!container) return;

    try {
        const data = await api('/feed');
        const posts = data.posts || [];

        if (!posts.length) {
            container.innerHTML = `
                <div class="feed-empty section-panel">
                    <div style="color:var(--crimson-bright);margin-bottom:10px;">${icon('feed', 34)}</div>
                    <h2>O feed está silencioso...</h2>
                    <p class="muted">Sê o primeiro ninja a publicar alguma coisa.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = posts.map(renderFeedPost).join('');
        attachFeedEvents(container);
    } catch (error) {
        container.innerHTML = `
            <div class="section-panel">
                <p class="error-text" style="margin-bottom:12px;">${escapeHTML(error.message)}</p>
                <button class="secondary-button" id="retry-feed">Tentar novamente</button>
            </div>
        `;
        document.querySelector('#retry-feed')?.addEventListener('click', loadFeedPosts);
    }
}

function renderFeedPost(post) {
    const ownPost = Number(post.member_id) === Number(member.id);
    const moderator = isFullAccess();
    const canManage = ownPost || moderator;
    const comments = post.comments || [];
    const liked = Boolean(Number(post.liked_by_me));

    return `
        <article class="feed-post section-panel" data-post-id="${Number(post.id)}">
            <header class="feed-post-header">
                <div class="feed-author">
                    <div class="feed-avatar">
                        ${avatarHtml(post.avatar_path, post.nickname)}
                    </div>
                    <div class="feed-author-info">
                        <strong>${escapeHTML(post.nickname)}</strong>
                        <span>${escapeHTML(post.rank || 'Gennin')} · ${escapeHTML(post.clan || 'Sem clã')}</span>
                        <time>${escapeHTML(post.created_at || '')}</time>
                    </div>
                </div>

                ${canManage ? `
                    <div class="feed-post-menu">
                        ${ownPost ? `<button class="feed-edit-button" data-action="edit-post" data-id="${Number(post.id)}">Editar</button>` : ''}
                        <button class="feed-delete-button" data-action="delete-post" data-id="${Number(post.id)}">Apagar</button>
                    </div>
                ` : ''}
            </header>

            ${post.content ? `<div class="feed-post-text">${escapeHTML(post.content).replace(/\n/g, '<br>')}</div>` : ''}

            ${post.image_path ? `
                <div class="feed-post-image" data-lightbox-src="${escapeHTML(assetUrl(post.image_path))}">
                    <img src="${escapeHTML(assetUrl(post.image_path))}" alt="Imagem publicada por ${escapeHTML(post.nickname)}" loading="lazy">
                </div>
            ` : ''}

            <div class="feed-post-stats">
                <span>${Number(post.likes_count || 0)} gostos</span>
                <span>${comments.length} comentários</span>
            </div>

            <div class="feed-post-actions">
                <button data-action="like" data-id="${Number(post.id)}" class="${liked ? 'liked' : ''}">
                    ${icon('heart', 16, liked)}
                    <span>${liked ? 'Gostaste' : 'Gostar'}</span>
                </button>
                <button data-action="focus-comment" data-id="${Number(post.id)}">
                    ${icon('comment', 16)}
                    <span>Comentar</span>
                </button>
            </div>

            <div class="feed-comments">
                ${comments.map(comment => {
                    const canDeleteComment = Number(comment.member_id) === Number(member.id) || moderator;
                    return `
                        <div class="feed-comment">
                            <div class="feed-comment-avatar">
                                ${avatarHtml(comment.avatar_path, comment.nickname)}
                            </div>
                            <div class="feed-comment-body">
                                <strong>${escapeHTML(comment.nickname)}</strong>
                                <p>${escapeHTML(comment.content)}</p>
                            </div>
                            ${canDeleteComment ? `
                                <button class="comment-delete-button"
                                    data-action="delete-comment"
                                    data-id="${Number(post.id)}"
                                    data-comment-id="${Number(comment.id)}"
                                    title="Apagar comentário">×</button>
                            ` : ''}
                        </div>
                    `;
                }).join('')}

                <form class="feed-comment-form" data-post-id="${Number(post.id)}">
                    <input name="content" maxlength="500" placeholder="Escreve um comentário..." required>
                    <button type="submit">Enviar</button>
                </form>
            </div>
        </article>
    `;
}

function attachFeedEvents(container) {
    container.querySelectorAll('[data-lightbox-src]').forEach(box => {
        box.addEventListener('click', () => {
            openImageLightbox(box.dataset.lightboxSrc, 'Imagem da publicação');
        });
    });

    container.querySelectorAll('[data-action]').forEach(button => {
        button.addEventListener('click', async () => {
            const action = button.dataset.action;
            const postId = Number(button.dataset.id);

            if (action === 'like') {
                try {
                    await api(`/feed/${postId}/like`, { method: 'POST' });
                    await loadFeedPosts();
                } catch (error) {
                    toast(error.message, 'error');
                }
            }

            if (action === 'focus-comment') {
                container.querySelector(`.feed-comment-form[data-post-id="${postId}"] input`)?.focus();
            }

            if (action === 'edit-post') {
                try {
                    const post = (await api('/feed')).posts.find(item => Number(item.id) === postId);
                    if (!post) return;
                    const updated = await editPostDialog(post.content || '');
                    if (updated === null) return;
                    await api(`/feed/${postId}`, {
                        method: 'PUT',
                        body: JSON.stringify({ content: updated })
                    });
                    toast('Publicação atualizada.');
                    await loadFeedPosts();
                } catch (error) {
                    toast(error.message, 'error');
                }
            }

            if (action === 'delete-post') {
                const ok = await confirmDialog('Apagar publicação', 'Tens a certeza de que queres apagar esta publicação?', 'Apagar');
                if (!ok) return;
                try {
                    await api(`/feed/${postId}`, { method: 'DELETE' });
                    toast('Publicação apagada.');
                    await loadFeedPosts();
                } catch (error) {
                    toast(error.message, 'error');
                }
            }

            if (action === 'delete-comment') {
                const commentId = Number(button.dataset.commentId);
                const ok = await confirmDialog('Apagar comentário', 'Queres mesmo apagar este comentário?', 'Apagar');
                if (!ok) return;
                try {
                    await api(`/feed/${postId}/comments/${commentId}`, { method: 'DELETE' });
                    toast('Comentário apagado.');
                    await loadFeedPosts();
                } catch (error) {
                    toast(error.message, 'error');
                }
            }
        });
    });

    container.querySelectorAll('.feed-comment-form').forEach(form => {
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const postId = Number(form.dataset.postId);
            const input = form.querySelector('input');
            const content = input.value.trim();
            if (!content) return;

            try {
                await api(`/feed/${postId}/comments`, {
                    method: 'POST',
                    body: JSON.stringify({ content })
                });
                await loadFeedPosts();
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    });
}

/* ============================================================
   CLANS
   ============================================================ */

function renderClans(content) {
    const clans = [
        ['Uchiha', 'O poder do Sharingan e a determinação de um clã lendário.', 'Takeomi', '写', '#e11d48'],
        ['Uzumaki', 'Uma linhagem conhecida pela vitalidade e força extraordinária.', 'Mikasa', '渦', '#f59e0b'],
        ['Hyuga', 'O Byakugan e a precisão de uma tradição ancestral.', 'Levi', '白', '#38bdf8'],
        ['Senju', 'Um dos grandes clãs fundadores, marcado pela força e vontade.', 'Dummy', '森', '#10b981']
    ];

    content.innerHTML = `
        <section class="welcome-section compact-welcome">
            <div class="welcome-copy">
                <p class="eyebrow">AS QUATRO GRANDES LINHAGENS</p>
                <h1>Escolhe a tua <span>história</span>.</h1>
                <p class="muted">Seleciona um clã para entrar direto no grupo oficial do clã no chat.</p>
            </div>
        </section>

        <section class="clan-grid">
            ${clans.map(([name, description, leader, kanji, accent]) => `
                <article class="clan-card" data-open-clan-chat="${escapeHTML(name)}" style="--clan-accent:${accent};">
                    <div class="clan-card-header">
                        <p class="eyebrow" style="color:${accent};">CLÃ NINJA</p>
                        <div class="clan-emblem-badge">${kanji}</div>
                    </div>
                    <h2>${name}</h2>
                    <p>${description}</p>
                    <div class="clan-card-footer">
                        <span class="clan-leader-tag">Líder: ${leader}</span>
                        <span class="clan-chat-cta">Abrir Chat →</span>
                    </div>
                </article>
            `).join('')}
        </section>
    `;

    content.querySelectorAll('[data-open-clan-chat]').forEach(card => {
        card.addEventListener('click', () => {
            openClanGroupChat(card.dataset.openClanChat);
        });
    });
}

/* ============================================================
   ADMINISTRATION
   ============================================================ */

async function renderAdmin(content) {
    content.innerHTML = `
        <section class="section-panel">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">CENTRO DE CONTROLO</p>
                    <h2>Gestão de membros</h2>
                    <p class="muted">Consulta e administra as contas da associação.</p>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                    <button class="primary-button" id="open-add-member">${icon('plus', 15)} Novo membro</button>
                    <button class="secondary-button" id="refresh-members">Atualizar</button>
                </div>
            </div>

            <div class="shop-search-wrap" style="max-width:340px;margin-bottom:16px;">
                <span class="search-icon-abs">${icon('search', 15)}</span>
                <input id="admin-member-search" type="search" placeholder="Filtrar por nome, clã ou patente..." value="${escapeHTML(adminSearchQuery)}">
            </div>

            <div id="members-list" class="members-list">
                <p class="muted">A carregar membros...</p>
            </div>
        </section>
    `;

    document.querySelector('#open-add-member')?.addEventListener('click', renderMemberCreator);
    document.querySelector('#refresh-members')?.addEventListener('click', loadMembers);
    document.querySelector('#admin-member-search')?.addEventListener('input', (e) => {
        adminSearchQuery = e.target.value;
        drawMembersList();
    });

    await loadMembers();
}

function renderMemberCreator() {
    const fullAccess = isFullAccess();

    const body = openModal({
        eyebrow: 'NOVO RECRUTA',
        title: 'Adicionar membro',
        wide: true,
        bodyHtml: `
            <p class="muted" style="margin-bottom:16px;">O membro entrará com senha inicial e troca obrigatória no primeiro acesso.</p>
            <form id="member-create-form" class="form-grid">
                <label>
                    Utilizador de login
                    <input name="loginUsername" pattern="[a-z0-9_]{3,30}" maxlength="30" placeholder="ex: shinobi_01" required>
                </label>

                <label>
                    Nome de exibição (Nick)
                    <input name="nickname" minlength="2" maxlength="40" placeholder="Ex: Kaito" required>
                </label>

                <label>
                    Senha inicial (mín. 8 caracteres)
                    ${passwordInputHtml('password', 'minlength="8" maxlength="128" placeholder="Senha inicial" required')}
                </label>

                <label>
                    Patente
                    <select name="rank">
                        ${ALL_RPG_RANKS.filter(r => canPromoteToHighRankUI() || !HIGH_TIER_RANKS.includes(r.toLowerCase())).map(rank => `
                            <option value="${rank}" ${rank === 'Gennin' ? 'selected' : ''}>${rank}</option>
                        `).join('')}
                    </select>
                </label>

                <label>
                    Cargo / Título
                    <input name="title" maxlength="60" placeholder="Sem cargo">
                </label>

                <label>
                    Yens iniciais
                    <input name="yen" type="number" min="0" step="1" value="20">
                </label>

                ${fullAccess ? `
                    <label>
                        Clã
                        <select name="clanId">
                            ${[
                                [1, 'Uchiha'],
                                [2, 'Uzumaki'],
                                [3, 'Hyuga'],
                                [4, 'Senju']
                            ].map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
                        </select>
                    </label>

                    <label>
                        Permissão no site
                        <select name="siteRole">
                            ${[
                                ['member', 'Membro'],
                                ['clan_admin', 'Administrador de clã'],
                                ['hacker', 'Hacker'],
                                ['owner', 'Proprietário']
                            ].map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
                        </select>
                    </label>

                    <label class="checkbox-field form-full">
                        <input name="isClanLeader" type="checkbox">
                        Líder do clã
                    </label>
                ` : ''}

                <div class="form-full form-actions">
                    <button class="secondary-button" type="button" id="cancel-create-member">Cancelar</button>
                    <button class="primary-button" type="submit">CRIAR MEMBRO</button>
                </div>
            </form>
        `
    });

    body.querySelector('#cancel-create-member')?.addEventListener('click', closeModal);
    body.querySelector('#member-create-form')?.addEventListener('submit', saveNewMember);
}

async function saveNewMember(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const titleRaw = String(form.get('title') || '').trim();
    const yenRaw = Number(form.get('yen'));

    const payload = {
        loginUsername: String(form.get('loginUsername') || '').trim().toLowerCase(),
        password: String(form.get('password') || ''),
        nickname: String(form.get('nickname') || '').trim(),
        rank: String(form.get('rank') || 'Gennin'),
        title: titleRaw || null,
        yen: Number.isFinite(yenRaw) ? yenRaw : 20
    };

    if (isFullAccess()) {
        payload.clanId = Number(form.get('clanId'));
        payload.siteRole = String(form.get('siteRole') || 'member');
        payload.isClanLeader = form.get('isClanLeader') === 'on';
    } else if (member?.clan_id) {
        payload.clanId = Number(member.clan_id);
    }

    try {
        await api('/members', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        toast('Membro criado com troca de senha obrigatória no login.');
        closeModal();
        await loadMembers();
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function loadMembers() {
    const list = document.querySelector('#members-list');
    if (!list) return;

    list.innerHTML = '<p class="muted">A carregar membros...</p>';

    try {
        const data = await api('/members');
        membersCache = Array.isArray(data) ? data : (data.members || []);
        drawMembersList();
    } catch (error) {
        list.innerHTML = `<p class="error-text">${escapeHTML(error.message)}</p>`;
    }
}

function drawMembersList() {
    const list = document.querySelector('#members-list');
    if (!list) return;

    const q = adminSearchQuery.trim().toLowerCase();
    const filtered = membersCache.filter(item => {
        if (!q) return true;
        const hay = `${item.nickname || ''} ${item.rank || ''} ${clanName(item.clan)} ${roleLabel(item.site_role)}`.toLowerCase();
        return hay.includes(q);
    });

    if (!filtered.length) {
        list.innerHTML = '<p class="muted">Nenhum membro encontrado.</p>';
        return;
    }

    list.innerHTML = filtered.map(item => `
        <article class="member-row">
            <div class="member-row-avatar">
                ${avatarHtml(item.avatar_path, item.nickname)}
            </div>
            <div class="member-row-info">
                <strong>${escapeHTML(item.nickname)}</strong>
                <span>${escapeHTML(item.rank || 'Gennin')} · ${escapeHTML(clanName(item.clan))}</span>
            </div>
            <div class="member-row-meta">
                <span>${escapeHTML(roleLabel(item.site_role))}</span>
                <strong>${formatYen(item.yen)}</strong>
            </div>
            <button class="secondary-button member-edit-button" data-member-id="${Number(item.id)}">Editar</button>
        </article>
    `).join('');

    list.querySelectorAll('[data-member-id]').forEach(button => {
        button.addEventListener('click', () => {
            const selected = membersCache.find(item => Number(item.id) === Number(button.dataset.memberId));
            if (selected) renderMemberEditor(selected);
        });
    });
}

function renderMemberEditor(target) {
    const fullAccess = isFullAccess();

    const body = openModal({
        eyebrow: 'EDIÇÃO DE CONTA',
        title: target.nickname,
        wide: true,
        bodyHtml: `
            <form id="member-edit-form" class="form-grid">
                <label class="form-full">
                    Nome de exibição
                    <input name="nickname" maxlength="40" value="${escapeHTML(target.nickname || '')}" required>
                </label>

                <label>
                    Patente
                    <select name="rank">
                        ${ALL_RPG_RANKS.filter(r => canPromoteToHighRankUI() || !HIGH_TIER_RANKS.includes(r.toLowerCase())).map(rank => `
                            <option value="${rank}" ${target.rank === rank ? 'selected' : ''}>${rank}</option>
                        `).join('')}
                    </select>
                </label>

                <label>
                    Cargo / Título
                    <input name="title" maxlength="60" value="${escapeHTML(target.title || '')}">
                </label>

                <label>
                    Yens
                    <input name="yen" type="number" min="0" step="1" value="${Number(target.yen || 0)}">
                </label>

                ${fullAccess ? `
                    <label>
                        Vitórias
                        <input name="wins" type="number" min="0" step="1" value="${Number(target.wins || 0)}">
                    </label>
                    <label>
                        Derrotas
                        <input name="losses" type="number" min="0" step="1" value="${Number(target.losses || 0)}">
                    </label>
                    <label>
                        Clã
                        <select name="clanId">
                            <option value="">Sem clã</option>
                            ${[
                                [1, 'Uchiha'],
                                [2, 'Uzumaki'],
                                [3, 'Hyuga'],
                                [4, 'Senju']
                            ].map(([id, name]) => `
                                <option value="${id}" ${Number(target.clan_id) === id ? 'selected' : ''}>${name}</option>
                            `).join('')}
                        </select>
                    </label>

                    <label>
                        Permissão no site
                        <select name="siteRole">
                            ${[
                                ['member', 'Membro'],
                                ['clan_admin', 'Administrador de clã'],
                                ['hacker', 'Hacker'],
                                ['owner', 'Proprietário']
                            ].map(([value, label]) => `
                                <option value="${value}" ${target.site_role === value ? 'selected' : ''}>${label}</option>
                            `).join('')}
                        </select>
                    </label>

                    <label class="checkbox-field form-full">
                        <input name="isClanLeader" type="checkbox" ${Number(target.is_clan_leader) === 1 ? 'checked' : ''}>
                        Líder do clã
                    </label>
                ` : ''}

                <div class="form-full form-actions">
                    <button class="secondary-button" type="button" id="cancel-edit-member">Cancelar</button>
                    <button class="primary-button" type="submit">GUARDAR MEMBRO</button>
                </div>
            </form>
        `
    });

    body.querySelector('#cancel-edit-member')?.addEventListener('click', closeModal);
    body.querySelector('#member-edit-form')?.addEventListener('submit', event => saveMemberEdit(event, target));
}

async function saveMemberEdit(event, target) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chosenRank = String(form.get('rank') || '').trim();
    if (HIGH_TIER_RANKS.includes(chosenRank.toLowerCase()) && !canPromoteToHighRankUI()) {
        return toast('Apenas Madrack e Levi podem promover para Sannin ou patentes superiores.', 'error');
    }

    const fields = {
        nickname: form.get('nickname').trim(),
        rank: chosenRank,
        title: form.get('title').trim(),
        yen: Number(form.get('yen'))
    };

    if (isFullAccess()) {
        fields.wins = Number(form.get('wins'));
        fields.losses = Number(form.get('losses'));
        fields.clanId = form.get('clanId') === '' ? null : Number(form.get('clanId'));
        fields.siteRole = form.get('siteRole');
        fields.isClanLeader = form.get('isClanLeader') === 'on';
    }

    try {
        await api(`/members/${target.id}`, {
            method: 'PUT',
            body: JSON.stringify(fields)
        });

        toast('Membro atualizado com sucesso.');
        closeModal();
        await loadMembers();

        if (Number(target.id) === Number(member.id)) {
            member = await refreshMember();
            showLayout();
        }
    } catch (error) {
        toast(error.message, 'error');
    }
}

/* ============================================================
   SESSION LOGOUT & INIT
   ============================================================ */

async function logout() {
    try {
        await api('/auth/logout', { method: 'POST' });
    } catch {
        // Sessão local terminada mesmo se falhar.
    }

    member = null;
    if (chatSocket) {
        chatSocket.disconnect();
        chatSocket = null;
    }
    currentPage = 'dashboard';
    showLogin();
}

async function initialize() {
    try {
        const data = await api('/auth/me');
        member = data.member || data;
        render();
    } catch {
        member = null;
        showLogin();
    }
}

initialize();

/* ============================================================
   REAL-TIME CHAT (SOCKET.IO)
   ============================================================ */

let chatSocket = null;
let chatMode = 'group';
let chatSearchQuery = '';
let activeGroupId = null;
let pendingClanName = null;
let activeDmUserId = null;
let chatGroups = [];
let chatDmUsers = [];
let chatAllMembers = [];
let chatGroupMembers = [];
let chatCanManage = false;
let chatIsSuperAdmin = false;
let chatMessages = [];

function formatChatTime(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
    } catch {}
    if (typeof dateStr === 'string' && dateStr.includes(' ')) {
        const parts = dateStr.split(' ');
        if (parts[1]) return parts[1].slice(0, 5);
    }
    return String(dateStr).slice(0, 16);
}

function selectPendingClanGroupIfReady() {
    if (!pendingClanName || !chatGroups.length) return false;
    const target = chatGroups.find(g => String(g.name || '').toLowerCase().includes(String(pendingClanName).toLowerCase()));
    if (target) {
        chatMode = 'group';
        activeGroupId = Number(target.id);
        pendingClanName = null;
        chatMobileView = 'room';
        return true;
    }
    return false;
}

function openClanGroupChat(clanNameText) {
    pendingClanName = clanNameText;
    chatMode = 'group';
    chatMobileView = 'room';
    currentPage = 'chat';
    showLayout();
    if (chatSocket && selectPendingClanGroupIfReady()) {
        joinCurrentChatRoom();
        drawChatLayout(document.querySelector('#page-content'));
    }
}

function ensureChatSocket(content) {
    if (typeof io !== 'function') return null;
    if (chatSocket) {
        selectPendingClanGroupIfReady();
        joinCurrentChatRoom();
        return chatSocket;
    }
    chatSocket = io(SERVER_BASE || undefined, {
        withCredentials: true,
        auth: {
            memberId: member?.id
        }
    });
    chatSocket.on('chat:init', data => {
        chatGroups = data.groups || [];
        chatDmUsers = data.dmUsers || [];
        chatAllMembers = data.allActiveMembers || [];
        chatIsSuperAdmin = Boolean(data.me && (['madrack', 'levi'].includes(String(data.me.nickname || '').toLowerCase()) || ['owner', 'hacker'].includes(String(data.me.site_role || '')))) || isSuperAdminClient();
        if (!selectPendingClanGroupIfReady() && !activeGroupId && chatGroups.length) {
            activeGroupId = Number(chatGroups[0].id);
        }
        if (!activeDmUserId && chatDmUsers.length) activeDmUserId = Number(chatDmUsers[0].id);
        joinCurrentChatRoom();
        drawChatLayout(content);
    });
    chatSocket.on('chat:groups_updated', data => {
        chatGroups = data.groups || [];
        if (activeGroupId && !chatGroups.some(g => Number(g.id) === Number(activeGroupId)) && !chatIsSuperAdmin) {
            activeGroupId = chatGroups.length ? Number(chatGroups[0].id) : null;
        }
        joinCurrentChatRoom();
        drawChatLayout(content);
    });
    chatSocket.on('chat:group_created_for_me', ({ groupId }) => {
        chatMode = 'group';
        activeGroupId = Number(groupId);
        chatMobileView = 'room';
        joinCurrentChatRoom();
        drawChatLayout(content);
        toast('Grupo criado e selecionado!');
    });
    chatSocket.on('chat:group_members_updated', ({ groupId, groupMembers }) => {
        if (Number(groupId) === Number(activeGroupId)) {
            chatGroupMembers = groupMembers || [];
            drawChatMembersBox(content);
        }
    });
    chatSocket.on('chat:kicked_from_group', ({ groupId }) => {
        if (Number(groupId) === Number(activeGroupId)) {
            toast('Você foi removido do grupo.', 'error');
            activeGroupId = chatGroups.length ? Number(chatGroups[0].id) : null;
            joinCurrentChatRoom();
            drawChatLayout(content);
        }
    });
    chatSocket.on('chat:history', payload => {
        if (payload.chatType === chatMode) {
            chatMessages = payload.messages || [];
            if (payload.chatType === 'group') {
                chatGroupMembers = payload.groupMembers || [];
                chatCanManage = Boolean(payload.canManage);
            } else {
                chatGroupMembers = [];
                chatCanManage = Boolean(payload.canManage);
            }
            drawChatMessages();
            drawChatMembersBox(content);
        }
    });
    chatSocket.on('chat:message', msg => {
        const matchesGroup = chatMode === 'group' && msg.chat_type === 'group' && Number(msg.group_id) === Number(activeGroupId);
        const matchesDm = chatMode === 'dm' && msg.chat_type === 'dm' &&
            ((Number(msg.sender_id) === Number(member.id) && Number(msg.receiver_id) === Number(activeDmUserId)) ||
             (Number(msg.sender_id) === Number(activeDmUserId) && Number(msg.receiver_id) === Number(member.id)));
        if (matchesGroup || matchesDm) {
            chatMessages.push(msg);
            drawChatMessages();
        }
    });
    chatSocket.on('chat:message_deleted', ({ messageId }) => {
        chatMessages = chatMessages.filter(m => Number(m.id) !== Number(messageId));
        drawChatMessages();
    });
    return chatSocket;
}

function joinCurrentChatRoom() {
    if (!chatSocket) return;
    if (chatMode === 'group' && activeGroupId) {
        chatSocket.emit('chat:join_group', { groupId: Number(activeGroupId) });
    } else if (chatMode === 'dm' && activeDmUserId) {
        chatSocket.emit('chat:join_dm', { targetMemberId: Number(activeDmUserId) });
    }
}

function canDeleteThisMessage(msg) {
    if (!msg || !member) return false;
    if (Number(msg.sender_id) === Number(member.id)) return true;
    if (chatCanManage || chatIsSuperAdmin || isSuperAdminClient()) return true;
    return false;
}

function drawChatMessages() {
    const box = document.querySelector('#chat-messages-box');
    if (!box) return;
    if (!chatMessages.length) {
        box.innerHTML = `
            <div style="margin:auto;text-align:center;padding:40px 20px;color:var(--muted);">
                <div style="color:var(--crimson-bright);margin-bottom:10px;">${icon('chat', 36)}</div>
                <strong style="color:#fff;font-size:15px;">Nenhuma mensagem por aqui</strong>
                <p class="muted" style="font-size:13px;margin-top:6px;">Inicia a comunicação enviando um sinal shinobi!</p>
            </div>
        `;
        return;
    }

    box.innerHTML = chatMessages.map(m => {
        const isMe = Number(m.sender_id) === Number(member?.id);
        const canDel = canDeleteThisMessage(m);
        const timeStr = formatChatTime(m.created_at);
        const initial = (m.sender_nickname || 'N')[0].toUpperCase();

        return `
            <div class="chat-bubble-row ${isMe ? 'outgoing' : 'incoming'}">
                ${!isMe ? `
                    <div class="chat-contact-avatar" style="width:32px;height:32px;font-size:12px;">
                        ${initial}
                    </div>
                ` : ''}
                <div class="chat-bubble-content">
                    <div class="chat-bubble">
                        <div class="chat-bubble-header">
                            <div>
                                <span class="chat-bubble-sender">${isMe ? 'Tu' : escapeHTML(m.sender_nickname || 'Ninja')}</span>
                                ${!isMe && m.sender_rank ? `<span class="chat-badge-rank" style="margin-left:6px;">${escapeHTML(m.sender_rank)}</span>` : ''}
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;">
                                <span class="chat-bubble-time">${escapeHTML(timeStr)}</span>
                                ${canDel ? `<button type="button" class="chat-bubble-del-btn" data-del-msg="${Number(m.id)}" title="Apagar mensagem">✕</button>` : ''}
                            </div>
                        </div>
                        <div style="word-break:break-word;">${escapeHTML(m.content || '')}</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    box.querySelectorAll('[data-del-msg]').forEach(btn => {
        btn.addEventListener('click', () => {
            const mid = Number(btn.dataset.delMsg);
            chatSocket?.emit('chat:delete_message', { messageId: mid });
        });
    });
    box.scrollTop = box.scrollHeight;
}

function drawChatMembersBox() {
    const panel = document.querySelector('#chat-members-panel');
    if (!panel) return;
    if (chatMode !== 'group' || !activeGroupId) {
        panel.innerHTML = '';
        return;
    }

    const outsideMembers = chatAllMembers.filter(m => !chatGroupMembers.some(gm => Number(gm.id) === Number(m.id)));
    const canManage = chatCanManage || chatIsSuperAdmin || isSuperAdminClient();

    panel.innerHTML = `
        <div class="chat-members-box">
            <div class="chat-members-header">
                <strong>Membros do grupo (${chatGroupMembers.length})</strong>
                ${canManage && outsideMembers.length ? `
                    <div style="display:flex;gap:6px;align-items:center;">
                        <select id="chat-add-member-select" class="shinobi-input" style="padding:5px 10px;font-size:12px;width:auto;">
                            ${outsideMembers.map(m => `<option value="${Number(m.id)}">${escapeHTML(m.nickname)} (${escapeHTML(m.rank || 'Gennin')})</option>`).join('')}
                        </select>
                        <button type="button" class="primary-button" id="chat-add-member-btn" style="padding:5px 11px;font-size:12px;">Adicionar</button>
                    </div>
                ` : ''}
            </div>
            <div class="chat-members-chips">
                ${chatGroupMembers.map(gm => {
                    const isAdm = gm.role === 'admin';
                    const canMod = canManage && Number(gm.id) !== Number(member.id);
                    return `
                        <div class="chat-member-chip ${isAdm ? 'is-adm' : ''}">
                            <span>${escapeHTML(gm.nickname)}</span>
                            <span class="pill-badge ${isAdm ? 'crimson' : ''}" style="padding:1px 6px;font-size:10px;">${isAdm ? 'ADM' : 'Membro'}</span>
                            ${canMod ? `
                                <button type="button" class="secondary-button" data-toggle-adm="${Number(gm.id)}" style="padding:2px 7px;font-size:11px;">${isAdm ? 'Tirar ADM' : 'Dar ADM'}</button>
                                <button type="button" class="danger-button" data-kick-member="${Number(gm.id)}" style="padding:2px 7px;font-size:11px;">Expulsar</button>
                            ` : ''}
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.querySelector('#chat-add-member-btn')?.addEventListener('click', () => {
        const sel = document.querySelector('#chat-add-member-select');
        const tid = Number(sel?.value || 0);
        if (tid) chatSocket?.emit('chat:add_member', { groupId: Number(activeGroupId), targetMemberId: tid });
    });
    panel.querySelectorAll('[data-toggle-adm]').forEach(btn => {
        btn.addEventListener('click', () => {
            chatSocket?.emit('chat:toggle_admin', { groupId: Number(activeGroupId), targetMemberId: Number(btn.dataset.toggleAdm) });
        });
    });
    panel.querySelectorAll('[data-kick-member]').forEach(btn => {
        btn.addEventListener('click', () => {
            chatSocket?.emit('chat:kick_member', { groupId: Number(activeGroupId), targetMemberId: Number(btn.dataset.kickMember) });
        });
    });
}

function buildChatContactItems() {
    const query = chatSearchQuery.toLowerCase().trim();
    const filteredGroups = chatGroups.filter(g => !query || String(g.name || '').toLowerCase().includes(query));
    const filteredDmUsers = chatDmUsers.filter(u => !query || String(u.nickname || '').toLowerCase().includes(query) || String(u.rank || '').toLowerCase().includes(query));

    if (chatMode === 'group') {
        return filteredGroups.map(g => {
            const active = Number(g.id) === Number(activeGroupId);
            const badge = g.clan_id ? 'CLÃ' : (g.my_role === 'admin' ? 'ADM' : '');
            return `
                <button type="button" class="chat-contact-item ${active ? 'active' : ''}" data-pick-group="${Number(g.id)}">
                    <div class="chat-contact-avatar">#</div>
                    <div class="chat-contact-info">
                        <div class="chat-contact-name">${escapeHTML(g.name)}</div>
                        <div class="chat-contact-meta">
                            <span>Canal</span>
                            ${badge ? `<span class="chat-badge-rank">${badge}</span>` : ''}
                        </div>
                    </div>
                </button>
            `;
        }).join('');
    }

    return filteredDmUsers.map(u => {
        const active = Number(u.id) === Number(activeDmUserId);
        return `
            <button type="button" class="chat-contact-item ${active ? 'active' : ''}" data-pick-dm="${Number(u.id)}">
                <div class="chat-contact-avatar">
                    ${avatarHtml(u.avatar_path, u.nickname, u.nickname)}
                </div>
                <div class="chat-contact-info">
                    <div class="chat-contact-name">${escapeHTML(u.nickname)}</div>
                    <div class="chat-contact-meta">
                        <span class="chat-status-dot"></span>
                        <span class="chat-badge-rank">${escapeHTML(u.rank || 'Gennin')}</span>
                    </div>
                </div>
            </button>
        `;
    }).join('');
}

function drawChatLayout(content) {
    if (!content) return;

    const listItems = buildChatContactItems();
    const activeGroup = chatGroups.find(g => Number(g.id) === Number(activeGroupId));
    const activeUser = chatDmUsers.find(u => Number(u.id) === Number(activeDmUserId));
    const selectableMembers = chatAllMembers.filter(m => Number(m.id) !== Number(member?.id));

    let headerTitle = 'Selecione uma sala';
    let headerSubtitle = 'Comunicação Shinobi em tempo real';
    let headerAvatar = '写';

    if (chatMode === 'group' && activeGroup) {
        headerTitle = `# ${escapeHTML(activeGroup.name)}`;
        headerSubtitle = `${activeGroup.clan_id ? 'Clã Shinobi' : 'Canal Geral'} · ${chatGroupMembers.length} ninjas no grupo`;
        headerAvatar = '#';
    } else if (chatMode === 'dm' && activeUser) {
        headerTitle = escapeHTML(activeUser.nickname);
        headerSubtitle = `<span class="chat-status-dot"></span> Patente: ${escapeHTML(activeUser.rank || 'Gennin')} · Shinobi Ativo`;
        headerAvatar = (activeUser.nickname || 'N')[0].toUpperCase();
    }

    content.innerHTML = `
        <section class="chat-panel-container" data-mobile-view="${chatMobileView}">
            <div class="chat-panel-header">
                <div>
                    <p class="eyebrow">REDE SHINOBI · TEMPO REAL</p>
                    <h2>Mensagens &amp; Canais</h2>
                </div>
                <div class="chat-tabs-nav">
                    <button type="button" class="chat-tab-btn ${chatMode === 'group' ? 'active' : ''}" id="chat-tab-group">
                        ${icon('clans', 14)} Grupos
                    </button>
                    <button type="button" class="chat-tab-btn ${chatMode === 'dm' ? 'active' : ''}" id="chat-tab-dm">
                        ${icon('profile', 14)} Privado (DM)
                    </button>
                </div>
            </div>

            <div class="chat-grid-wrapper">
                <aside class="chat-sidebar">
                    <div class="chat-search-box">
                        <span class="chat-search-icon">${icon('search', 14)}</span>
                        <input id="chat-search-input" class="chat-search-input" placeholder="${chatMode === 'group' ? 'Buscar canal...' : 'Buscar ninja...'}" value="${escapeHTML(chatSearchQuery)}">
                    </div>

                    ${chatMode === 'group' ? `
                        <div class="chat-create-group-box">
                            <details>
                                <summary>+ Criar novo grupo</summary>
                                <form id="create-group-form" style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
                                    <input name="groupName" class="shinobi-input" maxlength="50" placeholder="Nome do grupo..." required style="padding:8px 10px;font-size:12px;">
                                    ${selectableMembers.length ? `
                                        <div style="font-size:11px;color:var(--muted);">Adicionar membros:</div>
                                        <div style="max-height:95px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
                                            ${selectableMembers.map(m => `
                                                <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);cursor:pointer;">
                                                    <input type="checkbox" name="memberIds" value="${Number(m.id)}" style="accent-color:var(--crimson);">
                                                    <span>${escapeHTML(m.nickname)}</span>
                                                </label>
                                            `).join('')}
                                        </div>
                                    ` : ''}
                                    <button type="submit" class="primary-button" style="padding:7px 12px;font-size:12px;">Criar Sala</button>
                                </form>
                            </details>
                        </div>
                    ` : ''}

                    <div class="chat-contact-list">
                        ${listItems || '<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px;">Nenhum ninja encontrado.</div>'}
                    </div>
                </aside>

                <main class="chat-main-area">
                    <div class="chat-active-header">
                        <div class="chat-header-profile">
                            <button type="button" class="icon-btn chat-mobile-back" id="chat-mobile-back" aria-label="Voltar às conversas">
                                ${icon('back', 16)}
                            </button>
                            <div class="chat-header-avatar">
                                ${chatMode === 'dm' && activeUser?.avatar_path
                                    ? `<img src="${escapeHTML(assetUrl(activeUser.avatar_path))}" alt="Avatar">`
                                    : headerAvatar}
                            </div>
                            <div style="min-width:0;">
                                <div class="chat-header-title">${headerTitle}</div>
                                <div class="chat-header-subtitle">${headerSubtitle}</div>
                            </div>
                        </div>
                    </div>

                    <div id="chat-messages-box" class="chat-messages-container"></div>

                    <div class="chat-composer-wrapper">
                        <form id="chat-send-form" class="chat-composer-form">
                            <input id="chat-input" class="chat-composer-input" maxlength="1000" placeholder="Escreve uma mensagem shinobi..." autocomplete="off" required>
                            <button type="submit" class="chat-composer-send-btn" title="Enviar mensagem">
                                ${icon('send', 16)}
                            </button>
                        </form>
                    </div>

                    <div id="chat-members-panel"></div>
                </main>
            </div>
        </section>
    `;

    document.querySelector('#chat-mobile-back')?.addEventListener('click', () => {
        chatMobileView = 'list';
        document.querySelector('.chat-panel-container')?.setAttribute('data-mobile-view', 'list');
    });

    document.querySelector('#chat-tab-group')?.addEventListener('click', () => {
        chatMode = 'group';
        chatSearchQuery = '';
        chatMobileView = 'list';
        if (!activeGroupId && chatGroups.length) activeGroupId = Number(chatGroups[0].id);
        joinCurrentChatRoom();
        drawChatLayout(content);
    });

    document.querySelector('#chat-tab-dm')?.addEventListener('click', () => {
        chatMode = 'dm';
        chatSearchQuery = '';
        chatMobileView = 'list';
        if (!activeDmUserId && chatDmUsers.length) activeDmUserId = Number(chatDmUsers[0].id);
        joinCurrentChatRoom();
        drawChatLayout(content);
    });

    const searchInput = document.querySelector('#chat-search-input');
    searchInput?.addEventListener('input', (e) => {
        chatSearchQuery = e.target.value;
        const listEl = document.querySelector('.chat-contact-list');
        if (listEl) {
            listEl.innerHTML = buildChatContactItems() || '<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px;">Nenhum ninja encontrado.</div>';
            bindChatPickerEvents(content);
        }
    });

    bindChatPickerEvents(content);

    document.querySelector('#create-group-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const memberIds = fd.getAll('memberIds').map(Number);
        chatSocket?.emit('chat:create_group', { name: fd.get('groupName'), memberIds });
        e.currentTarget.reset();
    });

    document.querySelector('#chat-send-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const inp = document.querySelector('#chat-input');
        const val = (inp?.value || '').trim();
        if (!val) return;
        chatSocket?.emit('chat:send', {
            chatType: chatMode,
            groupId: Number(activeGroupId),
            targetMemberId: Number(activeDmUserId),
            content: val
        });
        inp.value = '';
    });

    drawChatMessages();
    drawChatMembersBox();
}

function bindChatPickerEvents(content) {
    document.querySelectorAll('[data-pick-group]').forEach(btn => {
        btn.addEventListener('click', () => {
            activeGroupId = Number(btn.dataset.pickGroup);
            chatMobileView = 'room';
            joinCurrentChatRoom();
            drawChatLayout(content);
        });
    });
    document.querySelectorAll('[data-pick-dm]').forEach(btn => {
        btn.addEventListener('click', () => {
            activeDmUserId = Number(btn.dataset.pickDm);
            chatMobileView = 'room';
            joinCurrentChatRoom();
            drawChatLayout(content);
        });
    });
}

function renderChat(content) {
    drawChatLayout(content);
    if (typeof io !== 'function') {
        const sc = document.createElement('script');
        sc.src = `${SERVER_BASE}/socket.io/socket.io.js`;
        sc.onload = () => ensureChatSocket(content);
        document.head.appendChild(sc);
    } else {
        ensureChatSocket(content);
    }
}

/* ============================================================
   SETTINGS
   ============================================================ */

function renderSettings(container) {
    const safeUser = escapeHTML(member?.username || member?.loginUsername || member?.nickname || '—');
    const safeNick = escapeHTML(member?.nickname || '—');
    const safeRole = escapeHTML(roleLabel(member?.site_role));
    const safeClan = escapeHTML(clanName(member?.clan || member?.clan_name));

    container.innerHTML = `
        <div class="settings-grid">
            <section class="card">
                <p class="eyebrow" style="margin-bottom:6px;">SEGURANÇA</p>
                <h3>Alterar palavra-passe</h3>
                <p class="muted">Atualiza a senha da tua conta shinobi (mínimo de 8 caracteres).</p>
                <form id="settings-password-form" class="form-stack">
                    <label>
                        Palavra-passe atual
                        ${passwordInputHtml('currentPassword', 'autocomplete="current-password" required')}
                    </label>
                    <label>
                        Nova palavra-passe
                        ${passwordInputHtml('newPassword', 'autocomplete="new-password" minlength="8" required')}
                    </label>
                    <label>
                        Confirmar nova palavra-passe
                        ${passwordInputHtml('confirmPassword', 'autocomplete="new-password" minlength="8" required')}
                    </label>
                    <button type="submit" class="btn-primary">Guardar nova senha</button>
                </form>
            </section>

            <section class="card">
                <p class="eyebrow" style="margin-bottom:6px;">SESSÃO ATIVA</p>
                <h3>Informações da conta</h3>
                <p class="muted">Resumo atual da tua sessão ativa no Shinobi Verse.</p>
                <div class="settings-info-list">
                    <div class="settings-info-row"><span>Utilizador</span><strong>${safeUser}</strong></div>
                    <div class="settings-info-row"><span>Nickname</span><strong>${safeNick}</strong></div>
                    <div class="settings-info-row"><span>Cargo</span><strong>${safeRole}</strong></div>
                    <div class="settings-info-row"><span>Clã</span><strong>${safeClan}</strong></div>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px;">
                    <button type="button" id="settings-go-profile" class="btn-secondary">Abrir Meu Perfil</button>
                    <button type="button" id="settings-logout-btn" class="danger-button">${icon('logout', 15)} Terminar sessão</button>
                </div>
            </section>
        </div>
    `;

    document.querySelector('#settings-password-form')?.addEventListener('submit', updatePassword);
    document.querySelector('#settings-go-profile')?.addEventListener('click', () => navigate('profile'));
    document.querySelector('#settings-logout-btn')?.addEventListener('click', logout);
}

// EYE_TOGGLE_START
document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-eye-btn]');
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const wrap = btn.closest('[data-eye-wrap]');
    const input = wrap ? wrap.querySelector('input') : null;
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'OCULTAR' : 'VER';
    btn.style.opacity = show ? '1' : '0.78';
});
// EYE_TOGGLE_END
