// Auto_Browser Application Logic
document.addEventListener('DOMContentLoaded', async () => {
  function applyShellTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  }

  if (window.api && typeof window.api.getSettings === 'function') {
    window.api.getSettings().then((s) => {
      applyShellTheme(s?.theme || 'light');
    }).catch(() => {});
  }
  if (window.api && typeof window.api.onSettingsUpdated === 'function') {
    window.api.onSettingsUpdated((s) => {
      applyShellTheme(s?.theme || 'light');
    });
  }

  // Elements: Multi-Tab Strip
  const tabList = document.getElementById('tab-list');
  const btnNewTab = document.getElementById('btn-new-tab');
  let currentActiveTabId = null;

  // Elements: Navigation
  const btnBack = document.getElementById('btn-back');
  const btnForward = document.getElementById('btn-forward');
  const btnReload = document.getElementById('btn-reload');
  const btnHome = document.getElementById('btn-home');
  const urlInput = document.getElementById('url-input');
  const btnGo = document.getElementById('btn-go');
  const sslBadge = document.getElementById('ssl-badge');
  const btnDevtools = document.getElementById('btn-devtools');
  const btnOpenExternal = document.getElementById('btn-open-external');

  // Layout Controls
  const workspace = document.getElementById('workspace');
  const browserMount = document.getElementById('browser-mount');
  const splitter = document.getElementById('splitter');
  const btnLayoutSplitH = document.getElementById('btn-layout-split-h');
  const btnLayoutSplitV = document.getElementById('btn-layout-split-v');
  const btnLayoutBrowser = document.getElementById('btn-layout-browser');
  const btnLayoutInspector = document.getElementById('btn-layout-inspector');

  // Recorder Elements
  const btnRecordToggle = document.getElementById('btn-record-toggle');
  const recBtnText = document.getElementById('rec-btn-text');
  const btnPauseToggle = document.getElementById('btn-pause-toggle');
  const pauseBtnText = document.getElementById('pause-btn-text');
  const activeSessionIdElem = document.getElementById('active-session-id');
  const recordingTimerElem = document.getElementById('recording-timer');
  const btnSaveSession = document.getElementById('btn-save-session');
  const btnClear = document.getElementById('btn-clear');
  const btnSessionsDrawer = document.getElementById('btn-sessions-drawer');
  const btnExportHar = document.getElementById('btn-export-har');
  const btnSettings = document.getElementById('btn-settings');

  // Metrics
  const metricRequests = document.getElementById('metric-requests');
  const metricActions = document.getElementById('metric-actions');
  const metricErrors = document.getElementById('metric-errors');
  const metricBytes = document.getElementById('metric-bytes');

  // Inspector & Filter Elements
  const filterInput = document.getElementById('filter-input');
  const btnClearFilter = document.getElementById('btn-clear-filter');
  const pillFilters = document.querySelectorAll('.pill-filter');
  const chkPreserveLog = document.getElementById('chk-preserve-log');
  const requestsTable = document.getElementById('requests-table');
  const requestsTbody = document.getElementById('requests-tbody');
  const tableEmptyState = document.getElementById('table-empty-state');
  const tableContainer = document.getElementById('table-container');
  const actionsContainer = document.getElementById('actions-container');
  const actionsTbody = document.getElementById('actions-tbody');
  const actionsEmptyState = document.getElementById('actions-empty-state');
  const actionsTabCount = document.getElementById('actions-tab-count');

  // Detail Panel Elements
  const detailPanel = document.getElementById('detail-panel');
  const detailMethod = document.getElementById('detail-method');
  const detailStatus = document.getElementById('detail-status');
  const detailUrl = document.getElementById('detail-url');
  const btnCopyUrl = document.getElementById('btn-copy-url');
  const btnCloseDetail = document.getElementById('btn-close-detail');
  const detailTabs = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  // Modals
  const modalSessions = document.getElementById('modal-sessions');
  const btnCloseSessions = document.getElementById('btn-close-sessions');
  const btnDismissSessions = document.getElementById('btn-dismiss-sessions');
  const sessionsList = document.getElementById('sessions-list');
  const btnOpenRecordingsDir = document.getElementById('btn-open-recordings-dir');

  // Auth & Token elements
  const tabAuthBadge = document.getElementById('tab-auth-badge');
  const authTokensCount = document.getElementById('auth-tokens-count');
  const authTokensList = document.getElementById('auth-tokens-list');
  const tokenStatusBadge = document.getElementById('token-status-badge');

  // Chrome 3-Dots Menu Elements
  const btnChromeMenu = document.getElementById('btn-chrome-menu');
  const chromeDropdownMenu = document.getElementById('chrome-dropdown-menu');
  const menuToggleInspector = document.getElementById('menu-toggle-inspector');
  const menuInspectorBadge = document.getElementById('menu-inspector-badge');

  let isNativeMenuOpen = false;
  let lastNativeMenuCloseTime = 0;

  if (window.api && typeof window.api.onMenuState === 'function') {
    window.api.onMenuState((state) => {
      if (state === 'opened') {
        isNativeMenuOpen = true;
        btnChromeMenu?.classList.add('active');
      } else if (state === 'closed') {
        isNativeMenuOpen = false;
        lastNativeMenuCloseTime = Date.now();
        btnChromeMenu?.classList.remove('active');
      }
    });
  }

  function toggleChromeMenu() {
    if (!chromeDropdownMenu) return;
    const isHidden = chromeDropdownMenu.classList.contains('hidden');
    if (isHidden) {
      chromeDropdownMenu.classList.remove('hidden');
      btnChromeMenu?.classList.add('active');
    } else {
      closeChromeMenu();
    }
  }

  function closeChromeMenu() {
    if (!chromeDropdownMenu) return;
    chromeDropdownMenu.classList.add('hidden');
    btnChromeMenu?.classList.remove('active');
  }

  if (btnChromeMenu) {
    btnChromeMenu.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      const now = Date.now();

      // If the menu is currently open or was just closed by this click, close/dismiss it!
      if (isNativeMenuOpen || (now - lastNativeMenuCloseTime < 350)) {
        isNativeMenuOpen = false;
        if (window.api && typeof window.api.closeMenu === 'function') {
          window.api.closeMenu();
        }
        closeChromeMenu();
        return;
      }

      if (window.api && typeof window.api.showMenu === 'function') {
        const navBar = document.getElementById('browser-nav-bar');
        const navRect = navBar ? navBar.getBoundingClientRect() : btnChromeMenu.getBoundingClientRect();
        window.api.showMenu({
          x: Math.round(window.innerWidth),
          y: Math.round(navRect.bottom),
          isInspectorVisible: currentLayout !== 'browser',
          isRecording: recorderStatus === 'recording' || recorderStatus === 'paused',
          isPaused: recorderStatus === 'paused',
          sessionId: activeSessionId || 'No active session',
          timer: recordingTimerElem?.textContent || '00:00:00',
          requests: metricRequests?.textContent || '0',
          actions: metricActions?.textContent || '0',
          errors: metricErrors?.textContent || '0',
          bytes: metricBytes?.textContent || '0 KB'
        });
      } else {
        toggleChromeMenu();
      }
    });
  }

  // Handle native menu actions dispatched from Electron main process
  if (window.api && typeof window.api.onMenuAction === 'function') {
    window.api.onMenuAction((action) => {
      switch (action) {
        case 'toggleInspector':
          setLayout(currentLayout === 'browser' ? 'split-h' : 'browser');
          break;
        case 'pickElement':
          btnPickElement?.click();
          break;
        case 'toggleControls':
          btnToggleInteraction?.click();
          break;
        case 'openDevTools':
          window.api.openDevTools();
          break;
        case 'togglePause':
          btnPauseToggle?.click();
          break;
        case 'newSession':
          btnSaveSession?.click();
          break;
        case 'openSessions':
          btnSessionsDrawer?.click();
          break;
        case 'exportHar':
          btnExportHar?.click();
          break;
        case 'clearLog':
          btnClear?.click();
          break;
        case 'openSettings':
          window.api?.openSettingsTab?.();
          break;
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (chromeDropdownMenu && !chromeDropdownMenu.contains(e.target) && e.target !== btnChromeMenu) {
      closeChromeMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeChromeMenu();
    }
    // Ctrl+T: New Tab
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
      e.preventDefault();
      if (window.api && window.api.createTab) {
        window.api.createTab('auto://home');
      }
    }
    // Ctrl+W: Close Current Tab
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
      if (!isAnyModalOpen()) {
        e.preventDefault();
        if (currentActiveTabId && window.api && window.api.closeTab) {
          window.api.closeTab(currentActiveTabId);
        }
      }
    }
  });

  if (menuToggleInspector) {
    menuToggleInspector.addEventListener('click', () => {
      if (currentLayout === 'browser') {
        setLayout('split-h');
      } else {
        setLayout('browser');
      }
      closeChromeMenu();
    });
  }

  chromeDropdownMenu?.querySelectorAll('.menu-item').forEach((item) => {
    item.addEventListener('click', () => {
      closeChromeMenu();
    });
  });

  // State
  let currentLayout = 'browser'; // Start in clean full-screen browser mode by default
  let splitRatio = 0.5; // percentage
  let isDraggingSplitter = false;
  let recorderStatus = 'idle'; // 'idle' | 'recording' | 'paused'
  let activeSessionId = 'session_001';
  let timerInterval = null;
  let timerSeconds = 0;
  let currentFilterType = 'all';
  let currentSearchQuery = '';
  let selectedRequestId = null;
  const records = new Map(); // requestId -> record
  const recordedActions = [];

  // Initialize workspace layout
  workspace.className = 'layout-browser';

  // =========================================================================
  // Multi-Tab Strip Management
  // =========================================================================
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function renderTabs(data) {
    if (!tabList || !data || !Array.isArray(data.tabs)) return;
    currentActiveTabId = data.activeTabId || null;
    tabList.innerHTML = '';

    data.tabs.forEach((tab) => {
      const tabEl = document.createElement('div');
      tabEl.className = `tab-item ${tab.isActive ? 'active' : ''}`;
      tabEl.dataset.tabId = tab.id;

      const isSettingsTab = tab.url === 'horizon://settings';
      const isHowItWorksTab = tab.url === 'horizon://how-it-works';
      const gearSvg = '<svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>';
      const guideSvg = '<svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>';
      const globeSvg = '<svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>';

      const iconHtml = tab.isLoading
        ? '<div class="tab-spinner"></div>'
        : (isSettingsTab ? gearSvg : (isHowItWorksTab ? guideSvg : globeSvg));

      const displayTitle = tab.title || (tab.url === 'auto://home' ? 'Home' : (isSettingsTab ? 'Settings' : (isHowItWorksTab ? 'How Horizon Works' : tab.url))) || 'New Tab';

      tabEl.innerHTML = `
        <span class="tab-favicon">${iconHtml}</span>
        <span class="tab-title" title="${escapeHtml(displayTitle)}">${escapeHtml(displayTitle)}</span>
        <button class="tab-close-btn" title="Close Tab (Ctrl+W)">&times;</button>
      `;

      tabEl.addEventListener('click', (e) => {
        if (e.target.closest('.tab-close-btn')) return;
        if (window.api && window.api.switchTab) {
          window.api.switchTab(tab.id);
        }
      });

      const closeBtn = tabEl.querySelector('.tab-close-btn');
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.api && window.api.closeTab) {
          window.api.closeTab(tab.id);
        }
      });

      tabList.appendChild(tabEl);
    });
  }

  if (btnNewTab) {
    btnNewTab.addEventListener('click', () => {
      if (window.api && window.api.createTab) {
        window.api.createTab('auto://home');
      }
    });
  }

  const tabStripBar = document.getElementById('tab-strip-bar');
  if (tabStripBar) {
    tabStripBar.addEventListener('dblclick', (e) => {
      if (e.target === tabStripBar || e.target === tabList) {
        if (window.api && window.api.createTab) {
          window.api.createTab('auto://home');
        }
      }
    });
  }

  if (window.api && window.api.onTabsUpdated) {
    window.api.onTabsUpdated((data) => {
      renderTabs(data);
    });
  }

  if (window.api && window.api.tabs && window.api.tabs.getAll) {
    window.api.tabs.getAll().then(renderTabs);
  }

  // =========================================================================
  // Bounds Synchronization with WebContentsView
  // =========================================================================
  function isAnyModalOpen() {
    return !modalSessions.classList.contains('hidden');
  }

  function syncBrowserBounds() {
    if (currentLayout === 'inspector' || isAnyModalOpen()) {
      window.api.updateBounds({ x: 0, y: 0, width: 0, height: 0, hidden: true });
      return;
    }

    const rect = browserMount.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      window.api.updateBounds({ x: 0, y: 0, width: 0, height: 0, hidden: true });
      return;
    }

    window.api.updateBounds({
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      hidden: false
    });
  }

  window.addEventListener('resize', () => {
    syncBrowserBounds();
  });

  // Call sync on a small timeout to let CSS layout stabilize
  setTimeout(syncBrowserBounds, 100);
  setInterval(syncBrowserBounds, 1000);

  // =========================================================================
  // Layout Controls
  // =========================================================================
  function setLayout(mode) {
    currentLayout = mode;
    workspace.className = `layout-${mode}`;

    btnLayoutSplitH?.classList.toggle('active', mode === 'split-h');
    btnLayoutSplitV?.classList.toggle('active', mode === 'split-v');
    btnLayoutBrowser?.classList.toggle('active', mode === 'browser');
    btnLayoutInspector?.classList.toggle('active', mode === 'inspector');

    if (mode === 'split-h') {
      browserMount.style.height = `${splitRatio * 100}%`;
      browserMount.style.width = '100%';
    } else if (mode === 'split-v') {
      browserMount.style.width = `${splitRatio * 100}%`;
      browserMount.style.height = '100%';
    } else if (mode === 'browser') {
      browserMount.style.width = '100%';
      browserMount.style.height = '100%';
    }

    if (menuInspectorBadge) {
      menuInspectorBadge.textContent = mode === 'browser' ? 'Off' : 'On';
    }

    setTimeout(syncBrowserBounds, 50);
  }

  btnLayoutSplitH?.addEventListener('click', () => setLayout('split-h'));
  btnLayoutSplitV?.addEventListener('click', () => setLayout('split-v'));
  btnLayoutBrowser?.addEventListener('click', () => setLayout('browser'));
  btnLayoutInspector?.addEventListener('click', () => setLayout('inspector'));

  // Splitter Dragging
  splitter.addEventListener('mousedown', (e) => {
    isDraggingSplitter = true;
    splitter.classList.add('dragging');
    document.body.style.userSelect = 'none';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingSplitter) return;
    const wsRect = workspace.getBoundingClientRect();

    if (currentLayout === 'split-h') {
      const offset = e.clientY - wsRect.top;
      const ratio = Math.max(0.15, Math.min(0.85, offset / wsRect.height));
      splitRatio = ratio;
      browserMount.style.height = `${ratio * 100}%`;
    } else if (currentLayout === 'split-v') {
      const offset = e.clientX - wsRect.left;
      const ratio = Math.max(0.15, Math.min(0.85, offset / wsRect.width));
      splitRatio = ratio;
      browserMount.style.width = `${ratio * 100}%`;
    }
    syncBrowserBounds();
  });

  window.addEventListener('mouseup', () => {
    if (isDraggingSplitter) {
      isDraggingSplitter = false;
      splitter.classList.remove('dragging');
      document.body.style.userSelect = '';
      syncBrowserBounds();
    }
  });

  // =========================================================================
  // Browser Navigation
  // =========================================================================
  let isEditingUrl = false;
  let lastStateTabId = null;

  function doNavigate() {
    const val = urlInput.value.trim();
    if (val) {
      isEditingUrl = false;
      urlInput.blur();
      window.api.navigate(val);
    }
  }

  btnGo.addEventListener('click', doNavigate);
  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doNavigate();
    if (e.key === 'Escape') {
      isEditingUrl = false;
      urlInput.blur();
    }
  });
  urlInput.addEventListener('input', () => {
    isEditingUrl = true;
  });

  // Auto-select whole URL/text on click when input wasn't actively focused
  let wasUrlFocused = false;
  let urlDownX = 0;
  let urlDownY = 0;
  urlInput.addEventListener('mousedown', (e) => {
    wasUrlFocused = (document.activeElement === urlInput);
    urlDownX = e.clientX;
    urlDownY = e.clientY;
  });
  urlInput.addEventListener('focus', () => {
    if (urlInput.value) {
      urlInput.select();
    }
  });
  urlInput.addEventListener('mouseup', (e) => {
    if (!wasUrlFocused && urlInput.value && Math.abs(e.clientX - urlDownX) < 5 && Math.abs(e.clientY - urlDownY) < 5) {
      e.preventDefault();
      urlInput.select();
    }
    wasUrlFocused = true;
  });
  urlInput.addEventListener('blur', () => {
    isEditingUrl = false;
    wasUrlFocused = false;
  });
  window.addEventListener('blur', () => {
    isEditingUrl = false;
    if (document.activeElement === urlInput) {
      urlInput.blur();
    }
  });
  if (window.api.onViewFocused) {
    window.api.onViewFocused(() => {
      isEditingUrl = false;
      if (document.activeElement === urlInput) {
        urlInput.blur();
      }
    });
  }

  btnBack.addEventListener('click', () => window.api.goBack());
  btnForward.addEventListener('click', () => window.api.goForward());
  btnReload.addEventListener('click', () => window.api.reload());
  btnHome.addEventListener('click', async () => {
    const settings = await window.api.getSettings();
    if (settings.startupMode === 'custom' && settings.homeUrl && settings.homeUrl !== 'auto://home') {
      window.api.navigate(settings.homeUrl);
    } else {
      urlInput.value = '';
      window.api.navigate('auto://home');
    }
  });
  btnDevtools.addEventListener('click', () => window.api.openDevTools());
  btnOpenExternal?.addEventListener('click', () => {
    if (window.api && window.api.openExternal) {
      window.api.openExternal();
    }
  });

  // Listen to browser state updates from main process
  window.api.onBrowserState((state) => {
    const isHome = state.url && (state.url.includes('home.html') || state.url === 'auto://home');
    const isSettings = state.url && (state.url.includes('settings.html') || state.url === 'horizon://settings');
    const isHowItWorks = state.url && (state.url.includes('how-it-works.html') || state.url === 'horizon://how-it-works');
    const tabChanged = state.tabId && state.tabId !== lastStateTabId;
    if (tabChanged) {
      lastStateTabId = state.tabId;
      isEditingUrl = false;
    }

    if (tabChanged || !isEditingUrl || document.activeElement !== urlInput) {
      const nextVal = isHome
        ? ''
        : (isSettings ? 'horizon://settings' : (isHowItWorks ? 'horizon://how-it-works' : (state.url || '')));
      if (urlInput.value !== nextVal) {
        urlInput.value = nextVal;
        if (document.activeElement === urlInput && !isEditingUrl && nextVal) {
          urlInput.select();
        }
      }
    }
    btnBack.disabled = !state.canGoBack;
    btnForward.disabled = !state.canGoForward;

    if (isHome) {
      sslBadge.className = 'ssl-indicator secure';
      sslBadge.title = 'Horizon Internal Home';
    } else if (isSettings) {
      sslBadge.className = 'ssl-indicator secure';
      sslBadge.title = 'Horizon Settings';
    } else if (isHowItWorks) {
      sslBadge.className = 'ssl-indicator secure';
      sslBadge.title = 'Horizon Guide';
    } else if (state.url && state.url.startsWith('https://')) {
      sslBadge.className = 'ssl-indicator secure';
      sslBadge.title = 'Secure HTTPS Connection';
    } else {
      sslBadge.className = 'ssl-indicator';
      sslBadge.title = 'Insecure or Local Connection';
    }
  });

  // =========================================================================
  // Recorder Controller Logic
  // =========================================================================
  function updateTimerDisplay() {
    const h = String(Math.floor(timerSeconds / 3600)).padStart(2, '0');
    const m = String(Math.floor((timerSeconds % 3600) / 60)).padStart(2, '0');
    const s = String(timerSeconds % 60).padStart(2, '0');
    const formatted = `${h}:${m}:${s}`;
    if (recordingTimerElem) recordingTimerElem.textContent = formatted;
    if (recorderStatus === 'recording' && recBtnText) {
      recBtnText.textContent = `Stop (${m}:${s})`;
    }
  }

  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (recorderStatus === 'recording') {
        timerSeconds++;
        updateTimerDisplay();
      }
    }, 1000);
  }

  function setRecorderUIState(status, session = null) {
    recorderStatus = status;

    if (session) {
      activeSessionId = session.id;
      if (activeSessionIdElem) activeSessionIdElem.textContent = session.id;
    } else if (status === 'idle') {
      activeSessionId = null;
      if (activeSessionIdElem) activeSessionIdElem.textContent = 'None';
    }

    if (status === 'recording') {
      btnRecordToggle.className = 'rec-btn-compact recording';
      recBtnText.textContent = 'Stop';
      if (btnPauseToggle) btnPauseToggle.disabled = false;
      if (pauseBtnText) pauseBtnText.textContent = 'Pause Recording';
      startTimer();
    } else if (status === 'paused') {
      btnRecordToggle.className = 'rec-btn-compact recording';
      recBtnText.textContent = 'Paused';
      if (btnPauseToggle) btnPauseToggle.disabled = false;
      if (pauseBtnText) pauseBtnText.textContent = 'Resume Recording';
    } else {
      btnRecordToggle.className = 'rec-btn-compact idle';
      recBtnText.textContent = 'Record';
      if (btnPauseToggle) btnPauseToggle.disabled = true;
      if (pauseBtnText) pauseBtnText.textContent = 'Pause Recording';
      if (timerInterval) clearInterval(timerInterval);
    }
  }

  btnRecordToggle.addEventListener('click', async () => {
    if (recorderStatus === 'recording' || recorderStatus === 'paused') {
      const res = await window.api.stopRecording();
      setRecorderUIState(res.status, res.session);
    } else {
      const res = await window.api.startRecording();
      timerSeconds = 0;
      updateTimerDisplay();
      setRecorderUIState(res.status, res.session);
    }
  });

  btnPauseToggle.addEventListener('click', async () => {
    if (recorderStatus === 'recording') {
      const res = await window.api.pauseRecording();
      setRecorderUIState(res.status);
    } else if (recorderStatus === 'paused') {
      const res = await window.api.resumeRecording();
      setRecorderUIState(res.status);
    }
  });

  btnSaveSession.addEventListener('click', async () => {
    const res = await window.api.startRecording();
    timerSeconds = 0;
    updateTimerDisplay();
    setRecorderUIState(res.status, res.session);
  });

  btnClear.addEventListener('click', async () => {
    await window.api.clearCurrentRecords();
    records.clear();
    recordedActions.length = 0;
    requestsTbody.innerHTML = '';
    tableEmptyState.style.display = 'flex';
    if (actionsTbody) actionsTbody.innerHTML = '';
    if (actionsEmptyState) actionsEmptyState.style.display = 'flex';
    selectedRequestId = null;
    detailPanel.classList.add('hidden');
    metricRequests.textContent = '0';
    if (metricActions) metricActions.textContent = '0';
    if (actionsTabCount) actionsTabCount.textContent = '0';
    metricErrors.textContent = '0';
    metricBytes.textContent = '0 KB';
  });

  btnExportHar.addEventListener('click', async () => {
    const path = await window.api.exportHAR(activeSessionId);
    if (path) {
      alert(`HAR file exported successfully to:\n${path}`);
    }
  });

  // Initial status check
  const initStatus = await window.api.getStatus();
  setRecorderUIState(initStatus.status, initStatus.currentSession);

  // =========================================================================
  // Network Event Handling & Table Rendering
  // =========================================================================
  function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function formatDuration(ms) {
    if (!ms && ms !== 0) return '-';
    if (ms < 1000) return `${Math.round(ms)} ms`;
    return `${(ms / 1000).toFixed(2)} s`;
  }

  function getStatusClass(status) {
    if (!status || status === 0) return 'pending';
    if (status >= 200 && status < 300) return 's2xx';
    if (status >= 300 && status < 400) return 's3xx';
    if (status >= 400 && status < 500) return 's4xx';
    return 's5xx';
  }

  function extractNameAndDomain(fullUrl) {
    try {
      const u = new URL(fullUrl);
      const pathname = u.pathname;
      const filename = pathname.split('/').filter(Boolean).pop() || (pathname === '/' ? '/' : pathname);
      const query = u.search ? u.search.slice(0, 30) + (u.search.length > 30 ? '...' : '') : '';
      return {
        name: filename + query,
        domain: u.host,
        fullPath: pathname + u.search
      };
    } catch {
      return {
        name: fullUrl.slice(0, 40),
        domain: 'unknown',
        fullPath: fullUrl
      };
    }
  }

  function updateMetrics(stats) {
    if (!stats) return;
    metricRequests.textContent = stats.totalRequests || 0;
    if (metricActions) metricActions.textContent = stats.totalActions || recordedActions.length || 0;
    if (actionsTabCount) actionsTabCount.textContent = stats.totalActions || recordedActions.length || 0;
    metricErrors.textContent = stats.failedRequests || 0;
    metricBytes.textContent = formatBytes(stats.totalBytes || 0);
  }

  function formatActionDetail(act) {
    if (!act) return '-';
    if (act.action === 'keydown') {
      const m = act.meta || {};
      const mods = [m.ctrlKey && 'Ctrl', m.altKey && 'Alt', m.shiftKey && 'Shift', m.metaKey && 'Meta'].filter(Boolean);
      return mods.length ? `${mods.join('+')}+${m.key || ''}` : `[${m.key || ''}]`;
    }
    if (act.action === 'scroll') {
      return `scrollX=${act.meta?.scrollX || 0}, scrollY=${act.meta?.scrollY || 0}`;
    }
    if (act.action === 'file_select') {
      const names = (act.meta?.files || []).map(f => f.name).join(', ');
      return names || 'file(s)';
    }
    if (act.action === 'check' || act.action === 'radio') {
      return `${act.target?.checked ? 'checked' : 'unchecked'}${act.target?.value ? ' (' + act.target.value + ')' : ''}`;
    }
    const t = act.target || {};
    if (t.selectedText) return t.selectedText;
    if (t.value !== null && t.value !== undefined && t.value !== '') {
      return t.isPassword ? '••••••••' : String(t.value);
    }
    if (t.text) return t.text;
    return '-';
  }

  function renderActionRow(act, stepNum) {
    if (!actionsTbody || !act) return;
    const tr = document.createElement('tr');
    const sel = act.target?.selector || act.target?.cssPath || (act.action === 'navigate' ? '(page navigation)' : '-');
    const val = formatActionDetail(act);
    const timeStr = act.wallTime ? new Date(act.wallTime).toLocaleTimeString() : '-';

    tr.dataset.action = act.action || '';
    tr.dataset.selector = sel;
    tr.dataset.value = val;
    tr.dataset.url = act.url || '';

    tr.innerHTML = `
      <td class="col-step">${stepNum}</td>
      <td class="col-act-time">${escapeHtml(timeStr)}</td>
      <td class="col-act-type"><span class="action-type-badge ${escapeHtml(act.action || '')}">${escapeHtml(act.action || '')}</span></td>
      <td class="col-act-selector" title="${escapeHtml(sel)}">${escapeHtml(sel)}</td>
      <td class="col-act-value" title="${escapeHtml(val)}">${escapeHtml(val)}</td>
      <td class="col-act-url" title="${escapeHtml(act.url || '')}">${escapeHtml(act.url || '')}</td>
    `;

    tr.addEventListener('click', () => {
      if (sel && sel !== '-' && sel !== '(page navigation)') {
        const selInput = document.getElementById('interaction-selector-input');
        if (selInput) {
          selInput.value = sel;
          selInput.dispatchEvent(new Event('input'));
        }
        if (typeof enableActionButtons === 'function') enableActionButtons(true);
      }
    });

    actionsTbody.appendChild(tr);
    if (actionsEmptyState) actionsEmptyState.style.display = 'none';
    applyFilterToActionRow(tr);
  }

  function applyFilterToActionRow(tr) {
    const query = currentSearchQuery.toLowerCase();
    if (!query) {
      tr.style.display = '';
      return;
    }
    const haystack = [tr.dataset.action, tr.dataset.selector, tr.dataset.value, tr.dataset.url].join(' ').toLowerCase();
    tr.style.display = haystack.includes(query) ? '' : 'none';
  }

  function renderRow(record) {
    const req = record.request;
    const res = record.response;
    const { name, domain } = extractNameAndDomain(req?.url || '');
    const status = res ? res.status : (record.failed ? 'Fail' : '...');
    const statusCls = getStatusClass(res ? res.status : 0);
    const method = req?.method || 'GET';
    const type = req?.resourceType || res?.resourceType || 'Other';
    const size = record.encodedDataLength ? formatBytes(record.encodedDataLength) : (record.status ? '-' : '...');
    const time = formatDuration(record.durationMs);

    let tr = document.getElementById(`req-row-${record.requestId}`);
    const isNew = !tr;

    if (isNew) {
      tr = document.createElement('tr');
      tr.id = `req-row-${record.requestId}`;
      tr.dataset.requestId = record.requestId;
      tr.dataset.type = type;
      tr.dataset.url = req?.url || '';
      tr.dataset.method = method;

      tr.addEventListener('click', () => {
        selectRequest(record.requestId);
      });
    }

    tr.innerHTML = `
      <td class="col-status"><span class="status-pill ${statusCls}">${status}</span></td>
      <td class="col-method"><span class="method-tag ${method}">${method}</span></td>
      <td class="col-name" title="${req?.url || ''}">${name}</td>
      <td class="col-domain" title="${domain}">${domain}</td>
      <td class="col-type">${type}</td>
      <td class="col-size">${size}</td>
      <td class="col-time">${time}</td>
      <td class="col-waterfall">
        <div class="waterfall-track">
          <div class="waterfall-bar" style="width: ${Math.min(100, Math.max(10, (record.durationMs || 50) / 10))}%"></div>
        </div>
      </td>
    `;

    if (isNew) {
      requestsTbody.appendChild(tr);
      tableEmptyState.style.display = 'none';
    }

    applyFilterToRow(tr);

    if (selectedRequestId === record.requestId) {
      tr.classList.add('selected');
      updateDetailPane(record);
    }
  }

  window.api.onNetworkEvent((event) => {
    const { type, data, stats } = event;
    updateMetrics(stats);

    if (type === 'request') {
      const record = {
        requestId: data.requestId,
        request: data,
        response: null,
        status: null,
        durationMs: null,
        startTime: Date.now()
      };
      records.set(data.requestId, record);
      renderRow(record);
    } else if (type === 'response') {
      const record = records.get(data.requestId) || { requestId: data.requestId, request: null };
      record.response = data;
      record.status = data.status;
      records.set(data.requestId, record);
      renderRow(record);
    } else if (type === 'finished' || type === 'failed') {
      const record = records.get(data.requestId) || data;
      Object.assign(record, data);
      records.set(data.requestId, record);
      renderRow(record);
    }
  });

  if (window.api && window.api.onActionRecorded) {
    window.api.onActionRecorded((event) => {
      const { data, stats } = event || {};
      if (!data) return;
      recordedActions.push(data);
      renderActionRow(data, recordedActions.length);
      updateMetrics(stats);
    });
  }

  // =========================================================================
  // Filtering & Searching
  // =========================================================================
  function applyFilterToRow(tr) {
    const type = tr.dataset.type || '';
    const url = (tr.dataset.url || '').toLowerCase();
    const method = (tr.dataset.method || '').toLowerCase();
    const query = currentSearchQuery.toLowerCase();

    let matchesType = false;
    if (currentFilterType === 'all') {
      matchesType = true;
    } else if (currentFilterType === 'error') {
      const statusPill = tr.querySelector('.status-pill');
      const isError = statusPill && (statusPill.classList.contains('s4xx') || statusPill.classList.contains('s5xx') || statusPill.textContent === 'Fail');
      matchesType = isError;
    } else {
      matchesType = type.toLowerCase().includes(currentFilterType.toLowerCase());
    }

    const matchesSearch = !query || url.includes(query) || method.includes(query);

    if (matchesType && matchesSearch) {
      tr.style.display = '';
    } else {
      tr.style.display = 'none';
    }
  }

  function applyAllFilters() {
    if (currentFilterType === 'actions') {
      if (tableContainer) tableContainer.classList.add('hidden');
      if (detailPanel) detailPanel.classList.add('hidden');
      if (actionsContainer) actionsContainer.classList.remove('hidden');
      if (actionsTbody) {
        actionsTbody.querySelectorAll('tr').forEach(applyFilterToActionRow);
      }
    } else {
      if (actionsContainer) actionsContainer.classList.add('hidden');
      if (tableContainer) tableContainer.classList.remove('hidden');
      const rows = requestsTbody.querySelectorAll('tr');
      rows.forEach(applyFilterToRow);
    }
  }

  filterInput.addEventListener('input', (e) => {
    currentSearchQuery = e.target.value.trim();
    btnClearFilter.classList.toggle('hidden', !currentSearchQuery);
    applyAllFilters();
  });

  btnClearFilter.addEventListener('click', () => {
    filterInput.value = '';
    currentSearchQuery = '';
    btnClearFilter.classList.add('hidden');
    applyAllFilters();
  });

  pillFilters.forEach(pill => {
    pill.addEventListener('click', () => {
      pillFilters.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilterType = pill.dataset.filter;
      applyAllFilters();
    });
  });

  // =========================================================================
  // Request Detail Inspector Panel
  // =========================================================================
  function selectRequest(requestId) {
    selectedRequestId = requestId;
    const allRows = requestsTbody.querySelectorAll('tr');
    allRows.forEach(r => r.classList.remove('selected'));

    const tr = document.getElementById(`req-row-${requestId}`);
    if (tr) tr.classList.add('selected');

    const record = records.get(requestId);
    if (!record) return;

    detailPanel.classList.remove('hidden');
    updateDetailPane(record);
  }

  btnCloseDetail.addEventListener('click', () => {
    detailPanel.classList.add('hidden');
    selectedRequestId = null;
    const allRows = requestsTbody.querySelectorAll('tr');
    allRows.forEach(r => r.classList.remove('selected'));
  });

  btnCopyUrl.addEventListener('click', () => {
    const url = detailUrl.textContent;
    if (url) {
      navigator.clipboard.writeText(url);
      btnCopyUrl.title = 'Copied!';
      setTimeout(() => btnCopyUrl.title = 'Copy URL', 1500);
    }
  });

  // Detail Tabs
  detailTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      detailTabs.forEach(t => t.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPane = document.getElementById(`tab-pane-${tab.dataset.tab}`);
      if (targetPane) targetPane.classList.add('active');
    });
  });

  function decodeClientJwt(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.trim().split('.');
    if (parts.length !== 3) return null;
    try {
      let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const json = atob(b64);
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function extractTokensFromRecord(record) {
    if (record.tokens && record.tokens.length) {
      return record.tokens;
    }
    const found = [];
    const reqHeaders = record.request?.headers || {};
    const resHeaders = record.response?.headers || {};

    // Check Authorization & Request Headers
    for (const [k, v] of Object.entries(reqHeaders)) {
      if (!v || v === '[REDACTED]') continue;
      const kl = k.toLowerCase();
      if (kl === 'authorization') {
        const isBearer = String(v).toLowerCase().startsWith('bearer ');
        const tokenVal = isBearer ? String(v).slice(7).trim() : String(v).trim();
        const jwt = decodeClientJwt(tokenVal);
        found.push({
          type: isBearer ? (jwt ? 'Bearer JWT' : 'Bearer Token') : 'Authorization Header',
          source: 'request_header',
          name: k,
          token: tokenVal,
          value: v,
          jwtPayload: jwt
        });
      } else if (/auth|token|jwt|api[-_]?key|secret|session/i.test(kl)) {
        const jwt = decodeClientJwt(String(v).trim());
        found.push({
          type: jwt ? 'JWT Token' : (/key/i.test(kl) ? 'API Key' : 'Auth Header'),
          source: 'request_header',
          name: k,
          token: String(v).trim(),
          value: v,
          jwtPayload: jwt
        });
      } else if (kl === 'cookie') {
        const cStrings = String(v).split(';');
        for (const c of cStrings) {
          const parts = c.trim().split('=');
          if (parts.length >= 2) {
            const cn = parts[0].trim();
            const cv = parts.slice(1).join('=').trim();
            if (/token|auth|jwt|session|sid|access/i.test(cn) || cv.startsWith('ey')) {
              const jwt = decodeClientJwt(cv);
              found.push({
                type: jwt ? 'JWT Cookie' : 'Auth Cookie',
                source: 'request_cookie',
                name: cn,
                token: cv,
                value: c.trim(),
                jwtPayload: jwt
              });
            }
          }
        }
      }
    }

    // Check Set-Cookie
    for (const [k, v] of Object.entries(resHeaders)) {
      if (!v || v === '[REDACTED]') continue;
      if (k.toLowerCase() === 'set-cookie') {
        const lines = String(v).split('\n');
        for (const line of lines) {
          const first = line.split(';')[0];
          const parts = first.split('=');
          if (parts.length >= 2) {
            const cn = parts[0].trim();
            const cv = parts.slice(1).join('=').trim();
            if (/token|auth|jwt|session|sid|access/i.test(cn) || cv.startsWith('ey')) {
              const jwt = decodeClientJwt(cv);
              found.push({
                type: jwt ? 'JWT Cookie' : 'Set-Cookie Token',
                source: 'response_cookie',
                name: cn,
                token: cv,
                value: line.trim(),
                jwtPayload: jwt
              });
            }
          }
        }
      }
    }

    // Check Response Body if JSON
    if (record.responseBody && typeof record.responseBody === 'string') {
      try {
        const parsed = JSON.parse(record.responseBody);
        const scan = (obj, prefix = '') => {
          if (!obj || typeof obj !== 'object') return;
          for (const [k, val] of Object.entries(obj)) {
            const path = prefix ? `${prefix}.${k}` : k;
            if (typeof val === 'string' && val.length > 5) {
              if (/token|jwt|access_token|accessToken|id_token|refresh_token|refreshToken|apiKey|api_key|authToken/i.test(k) || val.startsWith('eyJ')) {
                const jwt = decodeClientJwt(val);
                found.push({
                  type: jwt ? 'JWT Token' : 'Response Body Token',
                  source: 'response_body',
                  name: path,
                  token: val,
                  value: val,
                  jwtPayload: jwt
                });
              }
            } else if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
              scan(val, path);
            }
          }
        };
        scan(parsed);
      } catch { }
    }

    return found;
  }

  function updateDetailPane(record) {
    const req = record.request;
    const res = record.response;

    // Header Summary
    detailMethod.textContent = req?.method || 'GET';
    detailMethod.className = `method-badge ${req?.method || 'GET'}`;
    const statusText = res ? `${res.status} ${res.statusText || 'OK'}` : (record.failed ? 'Failed' : 'Pending');
    detailStatus.textContent = statusText;
    detailStatus.className = `status-badge ${getStatusClass(res?.status)}`;
    detailUrl.textContent = req?.url || '';

    // --- Tab 1: Headers ---
    const generalList = document.getElementById('general-headers-list');
    let generalHtml = `
      <div class="kv-key">Request URL:</div><div class="kv-val">${req?.url || '-'}</div>
      <div class="kv-key">Request Method:</div><div class="kv-val">${req?.method || '-'}</div>
      <div class="kv-key">Status Code:</div><div class="kv-val">${statusText}</div>
      <div class="kv-key">Remote Address:</div><div class="kv-val">${res?.remoteIPAddress ? `${res.remoteIPAddress}:${res.remotePort}` : '-'}</div>
      <div class="kv-key">Resource Type:</div><div class="kv-val">${req?.resourceType || '-'}</div>
    `;
    generalList.innerHTML = generalHtml;

    // Response Headers
    const resHeadersList = document.getElementById('response-headers-list');
    const resHeadersCount = document.getElementById('res-headers-count');
    const resHeaders = res?.headers || {};
    const resHeaderKeys = Object.keys(resHeaders);
    resHeadersCount.textContent = resHeaderKeys.length;

    let resHeadersHtml = '';
    for (const [k, v] of Object.entries(resHeaders)) {
      const isRedacted = v === '[REDACTED]';
      resHeadersHtml += `
        <div class="kv-key">${k}:</div>
        <div class="kv-val ${isRedacted ? 'redacted' : ''}">${v}</div>
      `;
    }
    resHeadersList.innerHTML = resHeadersHtml || '<div class="kv-key">No headers</div><div>-</div>';

    // Request Headers
    const reqHeadersList = document.getElementById('request-headers-list');
    const reqHeadersCount = document.getElementById('req-headers-count');
    const redactedBadge = document.getElementById('redacted-badge');
    const reqHeaders = req?.headers || {};
    const reqHeaderKeys = Object.keys(reqHeaders);
    reqHeadersCount.textContent = reqHeaderKeys.length;

    let hasRedacted = false;
    let reqHeadersHtml = '';
    for (const [k, v] of Object.entries(reqHeaders)) {
      const isRedacted = v === '[REDACTED]';
      if (isRedacted) hasRedacted = true;
      reqHeadersHtml += `
        <div class="kv-key">${k}:</div>
        <div class="kv-val ${isRedacted ? 'redacted' : ''}">${v}</div>
      `;
    }
    reqHeadersList.innerHTML = reqHeadersHtml || '<div class="kv-key">No headers</div><div>-</div>';
    redactedBadge.classList.toggle('hidden', !hasRedacted);

    // --- Tab: Auth & Tokens ---
    const detectedTokens = extractTokensFromRecord(record);
    authTokensCount.textContent = detectedTokens.length;
    if (detectedTokens.length > 0) {
      tabAuthBadge.textContent = detectedTokens.length;
      tabAuthBadge.classList.remove('hidden');

      authTokensList.innerHTML = detectedTokens.map((t, idx) => `
        <div class="auth-token-card">
          <div class="auth-token-card-header">
            <div class="token-tags">
              <span class="token-type-tag">${t.type}</span>
              <span class="token-source-tag">${t.source}</span>
              <span class="token-name-label">${t.name}</span>
            </div>
            <button class="btn-copy-token" data-token="${encodeURIComponent(t.token)}" title="Copy full token">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              Copy
            </button>
          </div>
          <div class="token-raw-value">${t.token}</div>
          ${t.jwtPayload ? `
            <div class="jwt-claims-box">
              <div class="jwt-claims-title">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                Decoded JWT Claims
              </div>
              <div class="jwt-claims-grid">
                ${Object.entries(t.jwtPayload).map(([k, v]) => `
                  <div class="jwt-claim-k">${k}:</div>
                  <div class="jwt-claim-v">${typeof v === 'object' ? JSON.stringify(v) : v}</div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `).join('');

      authTokensList.querySelectorAll('.btn-copy-token').forEach(btn => {
        btn.addEventListener('click', () => {
          const raw = decodeURIComponent(btn.dataset.token);
          navigator.clipboard.writeText(raw);
          const orig = btn.innerHTML;
          btn.textContent = 'Copied!';
          setTimeout(() => btn.innerHTML = orig, 1200);
        });
      });
    } else {
      tabAuthBadge.classList.add('hidden');
      authTokensList.innerHTML = '<div class="empty-hint">No authorization tokens detected for this request/response.</div>';
    }

    if (hasRedacted) {
      tokenStatusBadge.textContent = 'Redactions Active';
      tokenStatusBadge.style.color = 'var(--accent-amber)';
      tokenStatusBadge.style.borderColor = 'rgba(245, 158, 11, 0.3)';
    } else {
      tokenStatusBadge.textContent = 'Unredacted (Full Capture)';
      tokenStatusBadge.style.color = 'var(--accent-emerald)';
      tokenStatusBadge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    }

    // --- Tab 2: Payload ---
    const queryParamsList = document.getElementById('query-params-list');
    const queryParamsCount = document.getElementById('query-params-count');
    try {
      const u = new URL(req?.url || '');
      const searchParams = Array.from(u.searchParams.entries());
      queryParamsCount.textContent = searchParams.length;
      if (searchParams.length > 0) {
        queryParamsList.innerHTML = searchParams.map(([k, v]) => `
          <div class="kv-key">${k}:</div>
          <div class="kv-val">${decodeURIComponent(v)}</div>
        `).join('');
      } else {
        queryParamsList.innerHTML = '<div class="kv-key">No query parameters</div><div></div>';
      }
    } catch {
      queryParamsList.innerHTML = '<div class="kv-key">Invalid URL</div><div></div>';
    }

    const postBodyViewer = document.getElementById('post-body-viewer');
    if (req?.postData) {
      try {
        const parsed = JSON.parse(req.postData);
        postBodyViewer.textContent = JSON.stringify(parsed, null, 2);
      } catch {
        postBodyViewer.textContent = req.postData;
      }
    } else {
      postBodyViewer.textContent = 'No post data payload for this request';
    }

    // --- Tab 3: Response Body ---
    const responseTypeInfo = document.getElementById('response-type-info');
    const responseViewer = document.getElementById('response-viewer');
    const responseImageContainer = document.getElementById('response-image-container');
    const responseImagePreview = document.getElementById('response-image-preview');

    const mime = res?.mimeType || 'unknown';
    responseTypeInfo.textContent = mime;

    if (mime.startsWith('image/') && record.responseBody) {
      responseImageContainer.classList.remove('hidden');
      responseViewer.classList.add('hidden');
      responseImagePreview.src = `data:${mime};base64,${record.responseBody}`;
    } else {
      responseImageContainer.classList.add('hidden');
      responseViewer.classList.remove('hidden');
      if (record.responseBody) {
        if (mime.includes('json')) {
          try {
            responseViewer.textContent = JSON.stringify(JSON.parse(record.responseBody), null, 2);
          } catch {
            responseViewer.textContent = record.responseBody;
          }
        } else {
          responseViewer.textContent = record.responseBody.slice(0, 50000);
        }
      } else {
        responseViewer.textContent = record.failed ? `Request Failed: ${record.errorText || 'Unknown error'}` : 'No response body recorded or captured.';
      }
    }

    // --- Tab 4: Timing ---
    const timingBreakdownList = document.getElementById('timing-breakdown-list');
    const timing = res?.timing;
    if (timing) {
      const dns = Math.max(0, (timing.dnsEnd || 0) - (timing.dnsStart || 0));
      const connect = Math.max(0, (timing.connectEnd || 0) - (timing.connectStart || 0));
      const ssl = Math.max(0, (timing.sslEnd || 0) - (timing.sslStart || 0));
      const send = Math.max(0, (timing.sendEnd || 0) - (timing.sendStart || 0));
      const ttfb = Math.max(0, (timing.receiveHeadersEnd || 0) - (timing.sendEnd || 0));
      const total = dns + connect + ssl + send + ttfb;

      timingBreakdownList.innerHTML = `
        <div class="timing-row">
          <span class="timing-phase">DNS Lookup</span>
          <div class="timing-bar-container"><div class="timing-bar-fill" style="width: ${total ? (dns / total) * 100 : 0}%; background: #38bdf8;"></div></div>
          <span class="timing-dur">${Math.round(dns)} ms</span>
        </div>
        <div class="timing-row">
          <span class="timing-phase">Initial Connection</span>
          <div class="timing-bar-container"><div class="timing-bar-fill" style="width: ${total ? (connect / total) * 100 : 0}%; background: #818cf8;"></div></div>
          <span class="timing-dur">${Math.round(connect)} ms</span>
        </div>
        <div class="timing-row">
          <span class="timing-phase">SSL Handshake</span>
          <div class="timing-bar-container"><div class="timing-bar-fill" style="width: ${total ? (ssl / total) * 100 : 0}%; background: #a78bfa;"></div></div>
          <span class="timing-dur">${Math.round(ssl)} ms</span>
        </div>
        <div class="timing-row">
          <span class="timing-phase">Waiting for server (TTFB)</span>
          <div class="timing-bar-container"><div class="timing-bar-fill" style="width: ${total ? (ttfb / total) * 100 : 0}%; background: #10b981;"></div></div>
          <span class="timing-dur">${Math.round(ttfb)} ms</span>
        </div>
      `;
    } else {
      timingBreakdownList.innerHTML = `<div class="timing-row"><span class="timing-phase">Total Duration</span><span class="timing-dur">${formatDuration(record.durationMs)}</span></div>`;
    }

    // --- Tab 5: Cookies ---
    const reqCookiesList = document.getElementById('request-cookies-list');
    const resCookiesList = document.getElementById('response-cookies-list');
    const cookieHeader = reqHeaders['cookie'] || reqHeaders['Cookie'];
    if (cookieHeader && cookieHeader !== '[REDACTED]') {
      const cookies = cookieHeader.split(';').map(c => c.trim().split('='));
      reqCookiesList.innerHTML = cookies.map(([k, v]) => `
        <div class="kv-key">${k}:</div><div class="kv-val">${v || ''}</div>
      `).join('');
    } else {
      reqCookiesList.innerHTML = `<div class="kv-key">${cookieHeader === '[REDACTED]' ? 'Cookie [REDACTED]' : 'No request cookies'}</div><div></div>`;
    }

    const setCookieHeader = resHeaders['set-cookie'] || resHeaders['Set-Cookie'];
    if (setCookieHeader) {
      resCookiesList.innerHTML = `<div class="kv-key">Set-Cookie:</div><div class="kv-val">${setCookieHeader}</div>`;
    } else {
      resCookiesList.innerHTML = '<div class="kv-key">No set-cookie headers</div><div></div>';
    }

    // --- Tab 6: Raw JSONL Record ---
    const rawJsonViewer = document.getElementById('raw-json-viewer');
    rawJsonViewer.textContent = JSON.stringify(record, null, 2);
  }

  // Response Actions
  document.getElementById('btn-copy-response').addEventListener('click', () => {
    const text = document.getElementById('response-viewer').textContent;
    navigator.clipboard.writeText(text);
  });

  document.getElementById('btn-format-json').addEventListener('click', () => {
    const viewer = document.getElementById('response-viewer');
    try {
      const parsed = JSON.parse(viewer.textContent);
      viewer.textContent = JSON.stringify(parsed, null, 2);
    } catch { }
  });

  document.getElementById('btn-copy-payload').addEventListener('click', () => {
    const text = document.getElementById('post-body-viewer').textContent;
    navigator.clipboard.writeText(text);
  });

  document.getElementById('btn-copy-raw').addEventListener('click', () => {
    const text = document.getElementById('raw-json-viewer').textContent;
    navigator.clipboard.writeText(text);
  });

  // =========================================================================
  // Past Saved Sessions Modal
  // =========================================================================
  async function refreshSessionsList() {
    const sessions = await window.api.listSessions();

    if (!sessions || sessions.length === 0) {
      sessionsList.innerHTML = '<p class="modal-desc">No saved sessions yet. Start browsing with recorder active to automatically create sessions.</p>';
      return;
    }

    sessionsList.innerHTML = sessions.map(s => `
      <div class="session-item-card" id="card-${s.id}">
        <div class="session-item-info">
          <h4>${s.id}</h4>
          <div class="session-item-meta">
            ${s.requestCount || 0} requests &bull; ${s.actionCount || 0} actions &bull; ${formatBytes(s.totalBytes || 0)} &bull; ${s.startTime ? new Date(s.startTime).toLocaleString() : 'N/A'}
          </div>
        </div>
        <div class="session-item-actions">
          <button class="subtle-btn btn-load-session" data-id="${s.id}">Load</button>
          <button class="subtle-btn btn-export-session" data-id="${s.id}">HAR</button>
          <button class="btn-danger btn-delete-session" data-id="${s.id}" title="Delete session from disk">Delete</button>
        </div>
      </div>
    `).join('');

    sessionsList.querySelectorAll('.btn-load-session').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const loaded = await window.api.loadSession(id);
        if (loaded && loaded.records) {
          records.clear();
          recordedActions.length = 0;
          requestsTbody.innerHTML = '';
          if (actionsTbody) actionsTbody.innerHTML = '';
          if (actionsEmptyState) actionsEmptyState.style.display = 'flex';
          activeSessionId = id;
          activeSessionIdElem.textContent = id;

          for (const rec of loaded.records) {
            records.set(rec.requestId, rec);
            renderRow(rec);
          }
          if (Array.isArray(loaded.actions)) {
            for (const act of loaded.actions) {
              recordedActions.push(act);
              renderActionRow(act, recordedActions.length);
            }
          }
          if (metricActions) metricActions.textContent = recordedActions.length;
          if (actionsTabCount) actionsTabCount.textContent = recordedActions.length;
          if (loaded.meta) {
            metricRequests.textContent = loaded.meta.requestCount || 0;
            metricErrors.textContent = loaded.meta.failedRequests || 0;
            metricBytes.textContent = formatBytes(loaded.meta.totalBytes || 0);
          }
          modalSessions.classList.add('hidden');
          syncBrowserBounds();
        }
      });
    });

    sessionsList.querySelectorAll('.btn-export-session').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.api.exportHAR(btn.dataset.id);
      });
    });

    sessionsList.querySelectorAll('.btn-delete-session').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        if (confirm(`Are you sure you want to delete session "${id}" from disk?`)) {
          const success = await window.api.deleteSession(id);
          if (success) {
            await refreshSessionsList();
          }
        }
      });
    });
  }

  btnSessionsDrawer.addEventListener('click', async () => {
    modalSessions.classList.remove('hidden');
    syncBrowserBounds();
    await refreshSessionsList();
  });

  const btnClearAllSessions = document.getElementById('btn-clear-all-sessions');
  if (btnClearAllSessions) {
    btnClearAllSessions.addEventListener('click', async () => {
      if (confirm('Are you sure you want to permanently delete ALL recorded sessions from disk?')) {
        await window.api.clearAllRecordings();
        await refreshSessionsList();
      }
    });
  }

  btnCloseSessions.addEventListener('click', () => {
    modalSessions.classList.add('hidden');
    syncBrowserBounds();
  });
  btnDismissSessions.addEventListener('click', () => {
    modalSessions.classList.add('hidden');
    syncBrowserBounds();
  });
  modalSessions.addEventListener('click', (e) => {
    if (e.target === modalSessions) {
      modalSessions.classList.add('hidden');
      syncBrowserBounds();
    }
  });

  btnOpenRecordingsDir.addEventListener('click', () => {
    window.api.openSessionFolder();
  });

  // =========================================================================
  // Settings Tab Trigger
  // =========================================================================
  btnSettings?.addEventListener('click', () => {
    window.api?.openSettingsTab?.();
  });

  // =========================================================================
  // Element Picker & Button Control Feature
  // =========================================================================
  const btnPickElement = document.getElementById('btn-pick-element');
  const btnToggleInteraction = document.getElementById('btn-toggle-interaction');
  const interactionPanel = document.getElementById('interaction-panel');
  const btnCloseInteraction = document.getElementById('btn-close-interaction');

  const noElementHint = document.getElementById('no-element-hint');
  const elementInfoDisplay = document.getElementById('element-info-display');
  const elementTagDisplay = document.getElementById('element-tag-display');
  const elementCssSelector = document.getElementById('element-css-selector');
  const elementXpath = document.getElementById('element-xpath');
  const btnCopyCssSel = document.getElementById('btn-copy-css-sel');
  const btnCopyXpath = document.getElementById('btn-copy-xpath');

  const interactionSelectorInput = document.getElementById('interaction-selector-input');
  const btnInspectSelector = document.getElementById('btn-inspect-selector');

  const btnActionClick = document.getElementById('btn-action-click');
  const btnActionDblclick = document.getElementById('btn-action-dblclick');
  const btnActionRightclick = document.getElementById('btn-action-rightclick');
  const btnActionHover = document.getElementById('btn-action-hover');
  const btnActionScroll = document.getElementById('btn-action-scroll');
  const btnActionGetinfo = document.getElementById('btn-action-getinfo');

  const interactionTypeInput = document.getElementById('interaction-type-input');
  const btnActionType = document.getElementById('btn-action-type');
  const interactionKeySelect = document.getElementById('interaction-key-select');
  const btnActionPresskey = document.getElementById('btn-action-presskey');
  const interactionLogEntries = document.getElementById('interaction-log-entries');

  let isPickerActive = false;
  let currentElement = null;
  let currentSelector = '';

  function toggleInteractionPanel(force) {
    const isVisible = force !== undefined ? force : !interactionPanel.classList.contains('visible');
    interactionPanel.classList.toggle('visible', isVisible);
    btnToggleInteraction.classList.toggle('active', isVisible);
    setTimeout(syncBrowserBounds, 50);
  }

  function setPickerState(active) {
    isPickerActive = active;
    btnPickElement.classList.toggle('active', active);
    const span = btnPickElement.querySelector('span');
    if (span) span.textContent = active ? 'Picking...' : 'Pick';
  }

  async function startElementPicker() {
    if (!window.api || !window.api.interaction) return;
    setPickerState(true);
    toggleInteractionPanel(true);
    await window.api.interaction.startPicker();
  }

  async function stopElementPicker() {
    if (!window.api || !window.api.interaction) return;
    setPickerState(false);
    await window.api.interaction.stopPicker();
  }

  function updateElementDisplay(info) {
    if (!info) {
      noElementHint.classList.remove('hidden');
      elementInfoDisplay.classList.add('hidden');
      enableActionButtons(false);
      currentElement = null;
      currentSelector = '';
      return;
    }

    currentElement = info;
    currentSelector = info.selector || '';

    noElementHint.classList.add('hidden');
    elementInfoDisplay.classList.remove('hidden');

    const tagName = info.tagName || 'element';
    const tagId = info.id ? `#${info.id}` : '';
    const tagClass = info.className ? `.${info.className.trim().split(/\s+/).join('.')}` : '';
    const textPreview = info.textContent ? info.textContent.substring(0, 60) : '';

    elementTagDisplay.innerHTML = `
      <span class="tag-name">&lt;${tagName}</span>
      ${tagId ? `<span class="tag-id">${tagId}</span>` : ''}
      ${tagClass ? `<span class="tag-class">${tagClass}</span>` : ''}
      <span class="tag-name">&gt;</span>
      ${textPreview ? `<span class="tag-text">"${escapeHtml(textPreview)}"</span>` : ''}
    `;

    elementCssSelector.textContent = info.selector || '—';
    elementCssSelector.title = info.selector || '';
    elementXpath.textContent = info.xpath || '—';
    elementXpath.title = info.xpath || '';
    interactionSelectorInput.value = info.selector || '';

    enableActionButtons(true);
  }

  function enableActionButtons(enabled) {
    btnActionClick.disabled = !enabled;
    btnActionDblclick.disabled = !enabled;
    btnActionRightclick.disabled = !enabled;
    btnActionHover.disabled = !enabled;
    btnActionScroll.disabled = !enabled;
    btnActionGetinfo.disabled = !enabled;
    btnActionType.disabled = !enabled;
  }

  function addLogEntry(action, target, success, details) {
    const emptyHint = interactionLogEntries.querySelector('.log-empty');
    if (emptyHint) emptyHint.remove();

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

    const entry = document.createElement('div');
    entry.className = `log-entry ${success ? 'success' : 'error'}`;
    entry.innerHTML = `
      <span class="log-time">${timeStr}</span>
      <span class="log-action">${escapeHtml(action)}</span>
      <span class="log-target" title="${escapeHtml(target || '')}">${escapeHtml(target || '')}</span>
    `;

    interactionLogEntries.insertBefore(entry, interactionLogEntries.firstChild);
    while (interactionLogEntries.children.length > 50) {
      interactionLogEntries.removeChild(interactionLogEntries.lastChild);
    }
  }

  // Toggle Picker Button
  btnPickElement.addEventListener('click', async () => {
    if (isPickerActive) {
      await stopElementPicker();
    } else {
      await startElementPicker();
    }
  });

  // Toggle Panel Button
  btnToggleInteraction.addEventListener('click', () => {
    toggleInteractionPanel();
  });

  // Close Panel Button
  btnCloseInteraction.addEventListener('click', () => {
    toggleInteractionPanel(false);
  });

  // Copy CSS Selector
  btnCopyCssSel.addEventListener('click', () => {
    if (currentSelector) {
      navigator.clipboard.writeText(currentSelector);
      btnCopyCssSel.style.color = '#10b981';
      setTimeout(() => btnCopyCssSel.style.color = '', 1000);
    }
  });

  // Copy XPath
  btnCopyXpath.addEventListener('click', () => {
    if (currentElement && currentElement.xpath) {
      navigator.clipboard.writeText(currentElement.xpath);
      btnCopyXpath.style.color = '#10b981';
      setTimeout(() => btnCopyXpath.style.color = '', 1000);
    }
  });

  // Inspect manual selector
  async function inspectManualSelector() {
    const sel = interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnInspectSelector.disabled = true;
    const res = await window.api.interaction.getElementInfo(sel);
    btnInspectSelector.disabled = false;

    if (res && res.success && res.exists) {
      updateElementDisplay(res);
      addLogEntry('Found', sel, true);
    } else {
      addLogEntry('Not Found', sel, false);
      alert(`Element not found for selector: ${sel}`);
    }
  }

  btnInspectSelector.addEventListener('click', inspectManualSelector);
  interactionSelectorInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') inspectManualSelector();
  });

  // Action: Click Button
  btnActionClick.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnActionClick.disabled = true;
    const res = await window.api.interaction.click({ selector: sel });
    btnActionClick.disabled = false;

    addLogEntry('Click', sel, res && res.success, res && res.error);
  });

  // Action: Double-Click Button
  btnActionDblclick.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnActionDblclick.disabled = true;
    const res = await window.api.interaction.dblclick({ selector: sel });
    btnActionDblclick.disabled = false;

    addLogEntry('Dbl-Click', sel, res && res.success, res && res.error);
  });

  // Action: Right-Click Button
  btnActionRightclick.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnActionRightclick.disabled = true;
    const res = await window.api.interaction.rightclick({ selector: sel });
    btnActionRightclick.disabled = false;

    addLogEntry('Right-Click', sel, res && res.success, res && res.error);
  });

  // Action: Hover
  btnActionHover.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnActionHover.disabled = true;
    const res = await window.api.interaction.hover({ selector: sel });
    btnActionHover.disabled = false;

    addLogEntry('Hover', sel, res && res.success, res && res.error);
  });

  // Action: Scroll To
  btnActionScroll.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    btnActionScroll.disabled = true;
    const res = await window.api.interaction.scroll({ selector: sel, deltaY: 200 });
    btnActionScroll.disabled = false;

    addLogEntry('Scroll', sel, res && res.success, res && res.error);
  });

  // Action: Get Details
  btnActionGetinfo.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    if (!sel || !window.api || !window.api.interaction) return;

    const res = await window.api.interaction.getElementInfo(sel);
    if (res && res.success) {
      updateElementDisplay(res);
      addLogEntry('Info', sel, true);
    } else {
      addLogEntry('Info Fail', sel, false);
    }
  });

  // Action: Type Text
  btnActionType.addEventListener('click', async () => {
    const sel = currentSelector || interactionSelectorInput.value.trim();
    const text = interactionTypeInput.value;
    if (!sel || !text || !window.api || !window.api.interaction) return;

    btnActionType.disabled = true;
    const res = await window.api.interaction.type({ selector: sel, text });
    btnActionType.disabled = false;

    addLogEntry(`Type "${text.substring(0, 15)}"`, sel, res && res.success, res && res.error);
  });

  interactionTypeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      btnActionType.click();
    }
  });

  // Action: Press Key
  btnActionPresskey.addEventListener('click', async () => {
    const key = interactionKeySelect.value;
    if (!key || !window.api || !window.api.interaction) return;

    const res = await window.api.interaction.pressKey(key);
    addLogEntry(`Key [${key}]`, '', res && res.success, res && res.error);
  });

  // Listen for Element Picked event from browserView
  if (window.api && window.api.interaction) {
    window.api.interaction.onElementSelected((info) => {
      setPickerState(false);
      updateElementDisplay(info);
      addLogEntry('Picked', info.selector || info.tagName, true);
    });

    window.api.interaction.onPickerCancelled(() => {
      setPickerState(false);
      addLogEntry('Cancel Pick', '', true);
    });

    window.api.interaction.onPhoneCaptured((data) => {
      toggleInteractionPanel(true);
      addLogEntry('📞 Phone No', data.phone, true);
    });
  }

  // Keyboard shortcut: Ctrl+Shift+C to toggle element picker
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      btnPickElement.click();
    }
  });
});
