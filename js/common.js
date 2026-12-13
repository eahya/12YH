/* ==========================================================================
   Bayanaat | بيانات — Shared i18n, Auth Guard, Navigation Shell & State Sync
   ========================================================================== */

(function (global) {
  const SESSION_KEY = 'bayanaat_session_user_id';
  const LANG_KEY = 'bayanaat_lang';

  const I18N = {
    ar: {
      brandName: 'بيانات | Bayanaat',
      navDashboard: 'لوحة التحكم',
      navUpload: 'رفع البيانات',
      navPreview: 'معاينة البيانات',
      navAnalysis: 'تحليل البيانات',
      navAI: 'مساعد الذكاء الاصطناعي',
      navReports: 'التقارير',
      navBilling: 'الباقات والدفع',
      navSettings: 'الإعدادات',
      signOut: 'تسجيل الخروج',
      langSwitch: 'English',
      activeDatasetLabel: 'المجموعة النشطة:',
      noActiveDataset: 'لا توجد مجموعة بيانات',
      loading: 'جاري التحميل...',
      planFree: 'المجانية (Free)',
      planPro: 'الاحترافية (Pro)',
      planEnterprise: 'المؤسسات (Enterprise)',
      statusActive: 'نشط',
      statusCanceled: 'ملغى',
      statusVerified: 'مؤكد',
      exportBackup: 'تصدير نسخة احتياطية (JSON)',
      savedDatasets: 'مجموعات البيانات المحفوظة',
      totalRows: 'إجمالي الصفوف',
      savedReports: 'التقارير المحفوظة',
      subscriptionStatus: 'حالة الاشتراك',
      emptyDatasets: 'لم تقم برفع أي ملفات بيانات بعد.',
      uploadNow: 'رفع ملف بيانات الآن',
      confirmDelete: 'هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذا الإجراء.',
      sessionExpired: 'انتهت الجلسة، يرجى تسجيل الدخول.'
    },
    en: {
      brandName: 'Bayanaat | بيانات',
      navDashboard: 'Dashboard',
      navUpload: 'Upload Data',
      navPreview: 'Data Preview',
      navAnalysis: 'Data Analysis',
      navAI: 'AI Assistant',
      navReports: 'Reports',
      navBilling: 'Billing & Plans',
      navSettings: 'Settings',
      signOut: 'Sign Out',
      langSwitch: 'العربية',
      activeDatasetLabel: 'Active Dataset:',
      noActiveDataset: 'No active dataset',
      loading: 'Loading...',
      planFree: 'Free Plan',
      planPro: 'Pro Plan',
      planEnterprise: 'Enterprise Plan',
      statusActive: 'Active',
      statusCanceled: 'Canceled',
      statusVerified: 'Verified',
      exportBackup: 'Export JSON Backup',
      savedDatasets: 'Saved Datasets',
      totalRows: 'Total Rows',
      savedReports: 'Saved Reports',
      subscriptionStatus: 'Subscription Status',
      emptyDatasets: 'No datasets uploaded yet.',
      uploadNow: 'Upload a Dataset Now',
      confirmDelete: 'Are you sure you want to delete this item? This cannot be undone.',
      sessionExpired: 'Session expired. Please sign in.'
    }
  };

  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'ar';
  }

  function setLang(lang) {
    const valid = lang === 'en' ? 'en' : 'ar';
    localStorage.setItem(LANG_KEY, valid);
    document.documentElement.lang = valid;
    document.documentElement.dir = valid === 'ar' ? 'rtl' : 'ltr';
    return valid;
  }

  function t(key, pageDict) {
    const lang = getLang();
    if (pageDict && pageDict[lang] && pageDict[lang][key] !== undefined) {
      return pageDict[lang][key];
    }
    return (I18N[lang] && I18N[lang][key]) || key;
  }

  function applyTranslations(pageDict) {
    const lang = setLang(getLang());
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key, pageDict);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key, pageDict));
    });
  }

  // ---------- Auth Session ----------
  function setSession(userId) {
    localStorage.setItem(SESSION_KEY, userId);
  }

  function getSessionUserId() {
    return localStorage.getItem(SESSION_KEY);
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  async function requireAuth() {
    const userId = getSessionUserId();
    if (!userId) {
      window.location.replace('login.html');
      return null;
    }
    try {
      const user = await BayanaatDB.getUserById(userId);
      if (!user) {
        clearSession();
        window.location.replace('login.html');
        return null;
      }
      if (user.language && !localStorage.getItem(LANG_KEY)) {
        setLang(user.language);
      }
      return user;
    } catch (err) {
      console.error(err);
      window.location.replace('login.html');
      return null;
    }
  }

  async function redirectIfAuthenticated() {
    const userId = getSessionUserId();
    if (!userId) return false;
    const user = await BayanaatDB.getUserById(userId);
    if (user) {
      window.location.replace('dashboard.html');
      return true;
    }
    clearSession();
    return false;
  }

  // ---------- Toast ----------
  function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  // ---------- Formatters ----------
  function formatNumber(num) {
    if (num === null || num === undefined || Number.isNaN(num)) return '-';
    return new Intl.NumberFormat(getLang() === 'ar' ? 'ar-EG' : 'en-US').format(num);
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
  }

  function formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleString(getLang() === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function downloadJSON(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ---------- Navigation Shell ----------
  async function initAppShell(activePage, pageTitleKey, pageDict, onLangChange) {
    setLang(getLang());
    const user = await requireAuth();
    if (!user) return null;

    const activeDataset = await BayanaatDB.getActiveDataset(user.id);
    const navItems = [
      { id: 'dashboard', href: 'dashboard.html', icon: '📊', labelKey: 'navDashboard' },
      { id: 'upload', href: 'upload.html', icon: '⬆️', labelKey: 'navUpload' },
      { id: 'preview', href: 'preview.html', icon: '🔍', labelKey: 'navPreview' },
      { id: 'analysis', href: 'analysis.html', icon: '📈', labelKey: 'navAnalysis' },
      { id: 'ai', href: 'ai.html', icon: '🤖', labelKey: 'navAI' },
      { id: 'reports', href: 'reports.html', icon: '📑', labelKey: 'navReports' },
      { id: 'billing', href: 'billing.html', icon: '💳', labelKey: 'navBilling' },
      { id: 'settings', href: 'settings.html', icon: '⚙️', labelKey: 'navSettings' }
    ];

    const sidebarEl = document.getElementById('app-sidebar');
    const topbarEl = document.getElementById('app-topbar');
    const overlayEl = document.getElementById('sidebar-overlay');

    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="sidebar-brand">
          <div class="brand-logo">
            <span class="brand-icon">ب</span>
            <span data-i18n="brandName">${t('brandName')}</span>
          </div>
        </div>
        <nav class="sidebar-nav">
          ${navItems.map((item) => `
            <a href="${item.href}" class="nav-link ${item.id === activePage ? 'active' : ''}">
              <span class="nav-icon">${item.icon}</span>
              <span data-i18n="${item.labelKey}">${t(item.labelKey)}</span>
            </a>
          `).join('')}
        </nav>
        <div class="sidebar-footer">
          <div style="font-weight:600;color:#fff;margin-bottom:4px;">${escapeHTML(user.name)}</div>
          <div style="font-size:0.78rem;margin-bottom:10px;opacity:0.85;">${escapeHTML(user.email)}</div>
          <button id="sidebar-signout-btn" class="btn btn-outline-danger btn-sm" style="width:100%;" data-i18n="signOut">${t('signOut')}</button>
        </div>
      `;
    }

    if (topbarEl) {
      const planBadgeText = user.plan === 'enterprise' ? t('planEnterprise') : user.plan === 'pro' ? t('planPro') : t('planFree');
      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button id="mobile-menu-btn" class="mobile-menu-btn" aria-label="Menu">☰</button>
          <h1 class="topbar-title" data-i18n="${pageTitleKey}">${t(pageTitleKey, pageDict)}</h1>
        </div>
        <div class="topbar-right">
          <span class="badge badge-primary" title="${t('activeDatasetLabel')}">
            <span data-i18n="activeDatasetLabel">${t('activeDatasetLabel')}</span>
            <strong id="topbar-active-ds">${activeDataset ? escapeHTML(activeDataset.name) : t('noActiveDataset')}</strong>
          </span>
          <span class="badge badge-success">${planBadgeText}</span>
          <button id="lang-toggle-btn" class="btn btn-secondary btn-sm">${t('langSwitch')}</button>
        </div>
      `;
    }

    // Bind events
    const menuBtn = document.getElementById('mobile-menu-btn');
    if (menuBtn && sidebarEl && overlayEl) {
      menuBtn.addEventListener('click', () => {
        sidebarEl.classList.toggle('open');
        overlayEl.classList.toggle('open');
      });
      overlayEl.addEventListener('click', () => {
        sidebarEl.classList.remove('open');
        overlayEl.classList.remove('open');
      });
    }

    const signOutBtn = document.getElementById('sidebar-signout-btn');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', () => {
        clearSession();
        window.location.replace('login.html');
      });
    }

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) {
      langBtn.addEventListener('click', async () => {
        const nextLang = getLang() === 'ar' ? 'en' : 'ar';
        setLang(nextLang);
        user.language = nextLang;
        await BayanaatDB.updateUser(user);
        if (typeof onLangChange === 'function') {
          onLangChange(nextLang);
        } else {
          window.location.reload();
        }
      });
    }

    applyTranslations(pageDict);
    return { user, activeDataset };
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  global.BayanaatApp = {
    getLang,
    setLang,
    t,
    applyTranslations,
    setSession,
    getSessionUserId,
    clearSession,
    requireAuth,
    redirectIfAuthenticated,
    showToast,
    formatNumber,
    formatBytes,
    formatDate,
    downloadJSON,
    initAppShell,
    escapeHTML
  };
})(window);
