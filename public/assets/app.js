const STORAGE_THEME_KEY = 'aff_nav_theme';
const STORAGE_FAVS_KEY = 'aff_nav_favorites';
const STORAGE_NOTICE_DISMISSED = 'aff_nav_notice_closed';

const state = {
  data: {
    updatedAt: '',
    settings: {},
    categories: [],
    sites: [],
    faqs: []
  },
  activeCategory: 'all',
  search: '',
  pricing: 'all',
  noKycOnly: false,
  onlyFavs: false,
  sort: 'featured',
  view: 'grid',
  favorites: new Set()
};

const els = {
  siteName: document.getElementById('siteName'),
  updatedPill: document.getElementById('updatedPill'),
  searchInput: document.getElementById('searchInput'),
  favFilterBtn: document.getElementById('favFilterBtn'),
  favCount: document.getElementById('favCount'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIcon: document.getElementById('themeIcon'),
  categoryTabs: document.getElementById('categoryTabs'),
  pricingFilterGroup: document.getElementById('pricingFilterGroup'),
  noKycCheckbox: document.getElementById('noKycCheckbox'),
  sortSelect: document.getElementById('sortSelect'),
  gridViewBtn: document.getElementById('gridViewBtn'),
  listViewBtn: document.getElementById('listViewBtn'),
  siteCounter: document.getElementById('siteCounter'),
  noticeBanner: document.getElementById('noticeBanner'),
  noticeText: document.getElementById('noticeText'),
  noticeCloseBtn: document.getElementById('noticeCloseBtn'),
  activeCategoryTitle: document.getElementById('activeCategoryTitle'),
  activeCategoryDesc: document.getElementById('activeCategoryDesc'),
  sitesContainer: document.getElementById('sitesContainer'),
  emptyState: document.getElementById('emptyState'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyDesc: document.getElementById('emptyDesc'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  compareSection: document.getElementById('compareSection'),
  compareTableBody: document.getElementById('compareTableBody'),
  faqSection: document.getElementById('faqSection'),
  faqList: document.getElementById('faqList'),
  footerDisclaimer: document.getElementById('footerDisclaimer'),
  footerUpdated: document.getElementById('footerUpdated'),
  toastRegion: document.getElementById('toastRegion')
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  els.toastRegion.appendChild(item);
  setTimeout(() => {
    item.remove();
  }, 2400);
}

function loadTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  const preferred = saved === 'light' || saved === 'dark'
    ? saved
    : (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  applyTheme(preferred);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  els.themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
  localStorage.setItem(STORAGE_THEME_KEY, theme);
}

function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_FAVS_KEY) || '[]');
    if (Array.isArray(raw)) {
      state.favorites = new Set(raw.map(String));
    }
  } catch {
    state.favorites = new Set();
  }
  els.favCount.textContent = String(state.favorites.size);
}

function saveFavorites() {
  localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...state.favorites]));
  els.favCount.textContent = String(state.favorites.size);
}

function getCategoryMap() {
  return new Map(state.data.categories.map((c) => [c.id, c]));
}

function getFilteredSites() {
  const q = state.search.trim().toLowerCase();
  const list = state.data.sites.filter((site) => {
    if (state.activeCategory !== 'all' && site.categoryId !== state.activeCategory) return false;
    if (state.pricing !== 'all' && site.pricingType !== state.pricing) return false;
    if (state.noKycOnly && site.requireKyc) return false;
    if (state.onlyFavs && !state.favorites.has(site.id)) return false;

    if (q) {
      const hay = [
        site.name,
        site.summary,
        site.welfare,
        site.quotaSummary,
        site.quotaNote,
        site.promoCode,
        ...(site.models || []),
        ...(site.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (state.sort === 'clicks') {
    list.sort((a, b) => (b.clicks - a.clicks) || (a.sortOrder - b.sortOrder));
  } else if (state.sort === 'newest') {
    list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || (a.sortOrder - b.sortOrder));
  } else {
    list.sort((a, b) => (Number(b.featured) - Number(a.featured)) || (a.sortOrder - b.sortOrder));
  }
  return list;
}

function renderCategories() {
  const counts = new Map();
  for (const s of state.data.sites) {
    counts.set(s.categoryId, (counts.get(s.categoryId) || 0) + 1);
  }

  const tabsHtml = [
    `<button type="button" class="cat-tab ${state.activeCategory === 'all' ? 'is-active' : ''}" role="tab" aria-selected="${state.activeCategory === 'all'}" data-category="all">
      <span>全部</span>
      <span class="cat-count tabular">${state.data.sites.length}</span>
    </button>`
  ];

  for (const cat of state.data.categories) {
    const isActive = state.activeCategory === cat.id;
    const count = counts.get(cat.id) || 0;
    tabsHtml.push(
      `<button type="button" class="cat-tab ${isActive ? 'is-active' : ''}" role="tab" aria-selected="${isActive}" data-category="${escapeHtml(cat.id)}">
        <span aria-hidden="true">${escapeHtml(cat.icon || '📁')}</span>
        <span>${escapeHtml(cat.name)}</span>
        <span class="cat-count tabular">${count}</span>
      </button>`
    );
  }
  els.categoryTabs.innerHTML = tabsHtml.join('');
}

function renderCategoryHeader(filteredCount) {
  if (state.activeCategory === 'all') {
    els.activeCategoryTitle.textContent = '全部收录站点';
    els.activeCategoryDesc.textContent = state.data.settings.siteSubtitle || '按分类与条件快速筛选可用资源';
  } else {
    const cat = getCategoryMap().get(state.activeCategory);
    els.activeCategoryTitle.textContent = cat ? `${cat.icon || ''} ${cat.name}`.trim() : '分类站点';
    els.activeCategoryDesc.textContent = cat?.description || '该分类下的精选站点列表';
  }
  els.siteCounter.textContent = `${filteredCount} / ${state.data.sites.length} 站`;
}

function renderSiteCard(site, catMap) {
  const isFaved = state.favorites.has(site.id);
  const cat = catMap.get(site.categoryId);
  const pricingClass = site.pricingType === 'paid' ? 'is-paid' : site.pricingType === 'freemium' ? 'is-freemium' : 'is-free';
  const statusHtml = site.status === 'testing'
    ? '<span class="status-pill is-testing">待实测</span>'
    : site.status === 'inactive'
      ? '<span class="status-pill is-inactive">可能失效</span>'
      : '';

  const tags = [...(site.models || []), ...(site.tags || [])];
  if (site.requireKyc) {
    tags.unshift('需要 KYC');
  }
  const uniqueTags = [...new Set(tags)].slice(0, 6);

  const tagsHtml = uniqueTags.length
    ? `<div class="tag-row">${uniqueTags.map((t) => `<span class="tag-item">${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  const promoHtml = site.promoCode
    ? `<div class="promo-row">
        <span>推广码：<code class="promo-code-text">${escapeHtml(site.promoCode)}</code></span>
        <button type="button" class="copy-btn" data-copy="${escapeHtml(site.promoCode)}">复制</button>
      </div>`
    : '';

  const rulesHtml = Array.isArray(site.rules) && site.rules.length
    ? `<details class="rules-details">
        <summary><span>${escapeHtml(site.rulesTitle || '规则与说明')}</span><span>展开查看</span></summary>
        <ul class="rules-list">${site.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
      </details>`
    : '';

  const goUrl = `/go/${encodeURIComponent(site.id)}`;

  if (state.view === 'list') {
    return `
      <article class="site-card ${site.featured ? 'is-featured' : ''}">
        <div class="card-list-col-left">
          <div class="card-head">
            <div class="card-identity">
              <div class="site-avatar" aria-hidden="true">${escapeHtml(site.avatar || site.name.slice(0, 1))}</div>
              <div class="card-title-wrap">
                <div class="card-title-row">
                  <h2 class="card-title">${escapeHtml(site.name)}</h2>
                  <span class="type-pill ${pricingClass}">${escapeHtml(site.badge || '免费公益')}</span>
                  ${statusHtml}
                </div>
                <div class="card-meta-line">
                  <span>${escapeHtml(cat?.name || '其他')}</span>
                  <span class="tabular">点击 ${Number(site.clicks) || 0}</span>
                </div>
              </div>
            </div>
            <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">
              ${isFaved ? '★' : '☆'}
            </button>
          </div>
          <p class="card-summary">${escapeHtml(site.summary)}</p>
        </div>

        <div class="card-list-col-mid">
          ${site.welfare ? `<div class="welfare-box"><span class="welfare-label">新用户福利</span>${escapeHtml(site.welfare)}</div>` : ''}
          ${tagsHtml}
          ${rulesHtml}
        </div>

        <div class="card-list-col-right">
          ${site.quotaSummary ? `<div class="quota-box"><div class="quota-main">${escapeHtml(site.quotaSummary)}</div>${site.quotaNote ? `<div class="quota-note">${escapeHtml(site.quotaNote)}</div>` : ''}</div>` : ''}
          ${promoHtml}
          <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(site.ctaText || '查看福利并注册')} ↗</a>
        </div>
      </article>
    `;
  }

  return `
    <article class="site-card ${site.featured ? 'is-featured' : ''}">
      <div class="card-head">
        <div class="card-identity">
          <div class="site-avatar" aria-hidden="true">${escapeHtml(site.avatar || site.name.slice(0, 1))}</div>
          <div class="card-title-wrap">
            <div class="card-title-row">
              <h2 class="card-title">${escapeHtml(site.name)}</h2>
              <span class="type-pill ${pricingClass}">${escapeHtml(site.badge || '免费公益')}</span>
              ${statusHtml}
            </div>
            <div class="card-meta-line">
              <span>${escapeHtml(cat?.name || '其他')}</span>
              <span class="tabular">点击 ${Number(site.clicks) || 0}</span>
            </div>
          </div>
        </div>
        <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">
          ${isFaved ? '★' : '☆'}
        </button>
      </div>

      <p class="card-summary">${escapeHtml(site.summary)}</p>

      ${site.welfare ? `<div class="welfare-box"><span class="welfare-label">新用户福利</span>${escapeHtml(site.welfare)}</div>` : ''}

      ${tagsHtml}

      <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(site.ctaText || '查看福利并注册')} ↗</a>

      ${promoHtml}
      ${rulesHtml}

      ${site.quotaSummary ? `<div class="quota-box"><div class="quota-main">${escapeHtml(site.quotaSummary)}</div>${site.quotaNote ? `<div class="quota-note">${escapeHtml(site.quotaNote)}</div>` : ''}</div>` : ''}
    </article>
  `;
}

function renderCompareTable(sites, catMap) {
  const show = state.data.settings.showCompareTable !== false && sites.length > 0;
  els.compareSection.hidden = !show;
  if (!show) return;

  els.compareTableBody.innerHTML = sites
    .map((site) => {
      const catName = catMap.get(site.categoryId)?.name || '其他';
      const gate = [
        site.promoCode ? `推广码: ${site.promoCode}` : '无需推广码',
        site.requireKyc ? '需 KYC' : '免 KYC'
      ].join(' · ');

      return `
        <tr>
          <th scope="row">${escapeHtml(site.name)}</th>
          <td data-label="分类 / 类型">${escapeHtml(catName)} · ${escapeHtml(site.badge || '免费公益')}</td>
          <td data-label="额度 / 签到">${escapeHtml(site.quotaSummary || site.summary || '--')}</td>
          <td data-label="推广码 / 门槛">${escapeHtml(gate)}</td>
          <td data-label="热度" class="tabular">${Number(site.clicks) || 0} 次</td>
          <td data-label="入口"><a class="table-link" href="/go/${encodeURIComponent(site.id)}" target="_blank" rel="noopener noreferrer">前往 ↗</a></td>
        </tr>
      `;
    })
    .join('');
}

function renderFaqs() {
  const faqs = state.data.faqs || [];
  const show = state.data.settings.showFaq !== false && faqs.length > 0;
  els.faqSection.hidden = !show;
  if (!show) return;

  els.faqList.innerHTML = faqs
    .map(
      (faq) => `
      <details class="faq-item">
        <summary>${escapeHtml(faq.question)}</summary>
        <div class="faq-answer">${escapeHtml(faq.answer)}</div>
      </details>
    `
    )
    .join('');
}

function renderAll() {
  const catMap = getCategoryMap();
  const filtered = getFilteredSites();

  renderCategories();
  renderCategoryHeader(filtered.length);

  els.sitesContainer.className = state.view === 'list' ? 'cards-grid is-list' : 'cards-grid';
  if (filtered.length === 0) {
    els.sitesContainer.innerHTML = '';
    els.emptyState.hidden = false;

    const activeCat = catMap.get(state.activeCategory);
    const hasFilter = state.search || state.pricing !== 'all' || state.noKycOnly || state.onlyFavs;
    if (activeCat && !hasFilter) {
      els.emptyTitle.textContent = `「${activeCat.name}」分类暂未添加站点`;
      els.emptyDesc.textContent = '该分类当前为空白预留状态，可随时在后台管理中新增对应 AFF 站点。';
      els.resetFiltersBtn.hidden = true;
    } else {
      els.emptyTitle.textContent = '没有找到匹配的站点';
      els.emptyDesc.textContent = '试试调整搜索关键词、取消勾选筛选条件或切换分类。';
      els.resetFiltersBtn.hidden = false;
    }
  } else {
    els.emptyState.hidden = true;
    els.sitesContainer.innerHTML = filtered.map((s) => renderSiteCard(s, catMap)).join('');
  }

  renderCompareTable(filtered, catMap);
  renderFaqs();
}

function applyGlobalSettings() {
  const { settings, updatedAt } = state.data;
  const siteName = settings.siteName || 'NieGe Meta AFF Navigation';
  document.title = siteName;
  els.siteName.textContent = siteName;
  els.updatedPill.textContent = `更新 ${updatedAt || '--'}`;
  els.footerUpdated.textContent = `数据更新时间：${updatedAt || '--'}`;
  els.footerDisclaimer.textContent = settings.footerDisclaimer || '';

  const dismissed = sessionStorage.getItem(STORAGE_NOTICE_DISMISSED) === '1';
  if (settings.showAnnouncement !== false && settings.announcement && !dismissed) {
    els.noticeText.textContent = settings.announcement;
    els.noticeBanner.hidden = false;
  } else {
    els.noticeBanner.hidden = true;
  }
}

async function init() {
  loadTheme();
  loadFavorites();

  try {
    const res = await fetch('/api/public');
    if (!res.ok) throw new Error('加载数据失败');
    const json = await res.json();
    state.data = {
      updatedAt: json.updatedAt || '',
      settings: json.settings || {},
      categories: json.categories || [],
      sites: json.sites || [],
      faqs: json.faqs || []
    };
    applyGlobalSettings();
    renderAll();
  } catch (err) {
    showToast(err.message || '加载导航数据失败');
  }
}

// 事件绑定
els.themeToggleBtn.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  renderAll();
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    els.searchInput.focus();
    els.searchInput.select();
  }
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (!btn) return;
  state.activeCategory = btn.dataset.category || 'all';
  renderAll();
});

els.pricingFilterGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  state.pricing = btn.dataset.pricing || 'all';
  for (const child of els.pricingFilterGroup.querySelectorAll('.seg-btn')) {
    child.classList.toggle('is-active', child === btn);
  }
  renderAll();
});

els.noKycCheckbox.addEventListener('change', (e) => {
  state.noKycOnly = Boolean(e.target.checked);
  renderAll();
});

els.sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  renderAll();
});

els.favFilterBtn.addEventListener('click', () => {
  state.onlyFavs = !state.onlyFavs;
  els.favFilterBtn.setAttribute('aria-pressed', String(state.onlyFavs));
  renderAll();
});

function setView(view) {
  state.view = view;
  els.gridViewBtn.classList.toggle('is-active', view === 'grid');
  els.listViewBtn.classList.toggle('is-active', view === 'list');
  renderAll();
}

els.gridViewBtn.addEventListener('click', () => setView('grid'));
els.listViewBtn.addEventListener('click', () => setView('list'));

els.noticeCloseBtn.addEventListener('click', () => {
  els.noticeBanner.hidden = true;
  sessionStorage.setItem(STORAGE_NOTICE_DISMISSED, '1');
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.search = '';
  state.pricing = 'all';
  state.noKycOnly = false;
  state.onlyFavs = false;
  els.searchInput.value = '';
  els.noKycCheckbox.checked = false;
  els.favFilterBtn.setAttribute('aria-pressed', 'false');
  for (const child of els.pricingFilterGroup.querySelectorAll('.seg-btn')) {
    child.classList.toggle('is-active', child.dataset.pricing === 'all');
  }
  renderAll();
});

els.sitesContainer.addEventListener('click', async (e) => {
  const favBtn = e.target.closest('[data-fav]');
  if (favBtn) {
    const id = favBtn.dataset.fav;
    const site = state.data.sites.find((s) => s.id === id);
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast(`已取消收藏「${site?.name || id}」`);
    } else {
      state.favorites.add(id);
      showToast(`已收藏「${site?.name || id}」`);
    }
    saveFavorites();
    renderAll();
    return;
  }

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    const text = copyBtn.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制推广码：${text}`);
    } catch {
      showToast(`推广码：${text}`);
    }
  }
});

init();
