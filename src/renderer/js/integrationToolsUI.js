// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function () {
  'use strict';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function init({ appConfig, i18n, saveIntegrationConfig, showToast }) {
    const Helpers = window.IntegrationHelpers;
    if (!Helpers) return;

    const store = {
      apiSavedRequests: Array.isArray(appConfig.integrationTools?.apiSavedRequests)
        ? [...appConfig.integrationTools.apiSavedRequests]
        : [],
      apiHistory: Array.isArray(appConfig.integrationTools?.apiHistory)
        ? [...appConfig.integrationTools.apiHistory]
        : [],
      dbProfiles: Array.isArray(appConfig.integrationTools?.dbProfiles)
        ? [...appConfig.integrationTools.dbProfiles]
        : [],
      dbQueryHistory: Array.isArray(appConfig.integrationTools?.dbQueryHistory)
        ? [...appConfig.integrationTools.dbQueryHistory]
        : [],
      dbSafeMode: appConfig.integrationTools?.dbSafeMode !== false,
      dbMaxRows: Number(appConfig.integrationTools?.dbMaxRows) || 1000
    };

    function persistStore() {
      if (typeof saveIntegrationConfig === 'function') {
        saveIntegrationConfig({ ...store });
      }
    }

    function notify(msg, isError = false) {
      if (typeof showToast === 'function') {
        showToast(msg, isError);
      }
    }

    async function copyToClipboard(text, successMsg) {
      try {
        await navigator.clipboard.writeText(String(text ?? ''));
        if (successMsg) notify(successMsg);
      } catch (err) {
        notify(err.message || 'Erro ao copiar', true);
      }
    }

    // =========================================================================
    // 1. API TESTER CONTROLLER
    // =========================================================================
    const apiMethod = document.getElementById('apiMethod');
    const apiUrl = document.getElementById('apiUrl');
    const btnApiSend = document.getElementById('btnApiSend');
    const apiSavedSelect = document.getElementById('apiSavedSelect');
    const btnApiNewReq = document.getElementById('btnApiNewReq');
    const btnApiSaveReq = document.getElementById('btnApiSaveReq');
    const btnApiDeleteReq = document.getElementById('btnApiDeleteReq');
    const apiInlineSaveEditor = document.getElementById('apiInlineSaveEditor');
    const apiSaveNameInput = document.getElementById('apiSaveNameInput');
    const btnApiConfirmSave = document.getElementById('btnApiConfirmSave');
    const btnApiCancelSave = document.getElementById('btnApiCancelSave');
    const apiHistorySelect = document.getElementById('apiHistorySelect');
    const btnApiCopyCurl = document.getElementById('btnApiCopyCurl');
    const btnApiToggleImportCurl = document.getElementById('btnApiToggleImportCurl');
    const apiCurlImportBox = document.getElementById('apiCurlImportBox');
    const apiCurlInput = document.getElementById('apiCurlInput');
    const btnApiApplyCurl = document.getElementById('btnApiApplyCurl');
    const btnApiCancelCurl = document.getElementById('btnApiCancelCurl');

    const apiParamsList = document.getElementById('apiParamsList');
    const btnApiAddParam = document.getElementById('btnApiAddParam');
    const apiHeadersList = document.getElementById('apiHeadersList');
    const btnApiAddHeader = document.getElementById('btnApiAddHeader');
    const apiFormList = document.getElementById('apiFormList');
    const btnApiAddFormField = document.getElementById('btnApiAddFormField');

    const apiAuthType = document.getElementById('apiAuthType');
    const apiAuthBearerPanel = document.getElementById('apiAuthBearerPanel');
    const apiAuthBasicPanel = document.getElementById('apiAuthBasicPanel');
    const apiAuthKeyPanel = document.getElementById('apiAuthKeyPanel');
    const apiAuthToken = document.getElementById('apiAuthToken');
    const apiAuthUser = document.getElementById('apiAuthUser');
    const apiAuthPass = document.getElementById('apiAuthPass');
    const apiKeyName = document.getElementById('apiKeyName');
    const apiKeyValue = document.getElementById('apiKeyValue');
    const apiKeyIn = document.getElementById('apiKeyIn');

    const apiBodyType = document.getElementById('apiBodyType');
    const apiBodyRawWrap = document.getElementById('apiBodyRawWrap');
    const apiBodyFormWrap = document.getElementById('apiBodyFormWrap');
    const apiBodyRaw = document.getElementById('apiBodyRaw');
    const btnApiFormatJson = document.getElementById('btnApiFormatJson');
    const apiTimeoutSec = document.getElementById('apiTimeoutSec');
    const chkApiIgnoreSsl = document.getElementById('chkApiIgnoreSsl');
    const chkApiFollowRedirects = document.getElementById('chkApiFollowRedirects');

    const apiStatusBadge = document.getElementById('apiStatusBadge');
    const apiTimeBadge = document.getElementById('apiTimeBadge');
    const apiSizeBadge = document.getElementById('apiSizeBadge');
    const btnApiCopyResponse = document.getElementById('btnApiCopyResponse');
    const apiResponseErrorBanner = document.getElementById('apiResponseErrorBanner');
    const apiResponseBodyPre = document.getElementById('apiResponseBodyPre');
    const apiResponseHeadersPre = document.getElementById('apiResponseHeadersPre');

    let currentSavedReqId = '';
    let lastApiResponse = null;
    let activeResponseView = 'pretty';

    function updateKvRows(container, items = [], keyPlaceholder = 'Key', valuePlaceholder = 'Value') {
      if (!container) return;
      container.innerHTML = '';
      const list = Array.isArray(items) && items.length > 0 ? items : [{ key: '', value: '', enabled: true }];
      list.forEach((row) => appendKvRow(container, row, keyPlaceholder, valuePlaceholder));
    }

    function appendKvRow(container, item = {}, keyPlaceholder = 'Key', valuePlaceholder = 'Value') {
      if (!container) return;
      const rowEl = document.createElement('div');
      rowEl.className = 'api-kv-row';
      rowEl.innerHTML = `
        <input type="checkbox" class="api-kv-enabled" ${item.enabled !== false ? 'checked' : ''}>
        <input type="text" class="custom-input api-kv-key" placeholder="${escapeHtml(keyPlaceholder)}" value="${escapeHtml(item.key || '')}">
        <input type="text" class="custom-input api-kv-value" placeholder="${escapeHtml(valuePlaceholder)}" value="${escapeHtml(item.value || '')}">
        <button type="button" class="small-btn delete-action-btn api-kv-remove" title="Remover">×</button>
      `;
      rowEl.querySelector('.api-kv-remove')?.addEventListener('click', () => {
        rowEl.remove();
        if (container.children.length === 0) {
          appendKvRow(container, { key: '', value: '', enabled: true }, keyPlaceholder, valuePlaceholder);
        }
      });
      container.appendChild(rowEl);
    }

    function readKvRows(container) {
      if (!container) return [];
      const rows = [];
      container.querySelectorAll('.api-kv-row').forEach((rowEl) => {
        const key = rowEl.querySelector('.api-kv-key')?.value?.trim() || '';
        const value = rowEl.querySelector('.api-kv-value')?.value ?? '';
        const enabled = rowEl.querySelector('.api-kv-enabled')?.checked !== false;
        if (key || value) {
          rows.push({ key, value, enabled });
        }
      });
      return rows;
    }

    function syncAuthPanels() {
      const t = apiAuthType?.value || 'none';
      apiAuthBearerPanel?.classList.toggle('hidden', t !== 'bearer');
      apiAuthBasicPanel?.classList.toggle('hidden', t !== 'basic');
      apiAuthKeyPanel?.classList.toggle('hidden', t !== 'apikey');
    }

    function syncBodyPanels() {
      const t = apiBodyType?.value || 'none';
      const isForm = t === 'form';
      const isNone = t === 'none';
      apiBodyFormWrap?.classList.toggle('hidden', !isForm);
      apiBodyRawWrap?.classList.toggle('hidden', isForm || isNone);
      if (btnApiFormatJson) {
        btnApiFormatJson.classList.toggle('hidden', t !== 'json');
      }
    }

    function gatherApiRequestSpec() {
      return {
        method: apiMethod?.value || 'GET',
        url: apiUrl?.value?.trim() || '',
        params: readKvRows(apiParamsList),
        headers: readKvRows(apiHeadersList),
        auth: {
          type: apiAuthType?.value || 'none',
          token: apiAuthToken?.value || '',
          username: apiAuthUser?.value || '',
          password: apiAuthPass?.value || '',
          apiKeyName: apiKeyName?.value?.trim() || '',
          apiKeyValue: apiKeyValue?.value || '',
          apiKeyIn: apiKeyIn?.value || 'header'
        },
        bodyType: apiBodyType?.value || 'none',
        body: apiBodyRaw?.value || '',
        formFields: readKvRows(apiFormList),
        timeoutMs: Math.max(1, Math.min(120, Number(apiTimeoutSec?.value) || 30)) * 1000,
        ignoreSsl: Boolean(chkApiIgnoreSsl?.checked),
        followRedirects: chkApiFollowRedirects ? chkApiFollowRedirects.checked : true
      };
    }

    function applyApiRequestSpec(spec = {}) {
      if (apiMethod) apiMethod.value = spec.method || 'GET';
      if (apiUrl) apiUrl.value = spec.url || '';
      updateKvRows(apiParamsList, spec.params, 'param', 'valor');
      updateKvRows(apiHeadersList, spec.headers, 'Header (ex: Accept)', 'Valor');
      updateKvRows(apiFormList, spec.formFields, 'campo', 'valor');

      const auth = spec.auth || {};
      if (apiAuthType) apiAuthType.value = auth.type || 'none';
      if (apiAuthToken) apiAuthToken.value = auth.token || '';
      if (apiAuthUser) apiAuthUser.value = auth.username || '';
      if (apiAuthPass) apiAuthPass.value = auth.password || '';
      if (apiKeyName) apiKeyName.value = auth.apiKeyName || '';
      if (apiKeyValue) apiKeyValue.value = auth.apiKeyValue || '';
      if (apiKeyIn) apiKeyIn.value = auth.apiKeyIn || 'header';
      syncAuthPanels();

      if (apiBodyType) apiBodyType.value = spec.bodyType || 'none';
      if (apiBodyRaw) apiBodyRaw.value = spec.body || '';
      syncBodyPanels();

      if (apiTimeoutSec) apiTimeoutSec.value = String(Math.round((Number(spec.timeoutMs) || 30000) / 1000));
      if (chkApiIgnoreSsl) chkApiIgnoreSsl.checked = Boolean(spec.ignoreSsl);
      if (chkApiFollowRedirects) chkApiFollowRedirects.checked = spec.followRedirects !== false;
    }

    function renderApiSavedSelect() {
      if (!apiSavedSelect) return;
      apiSavedSelect.innerHTML = '';
      const placeholderOpt = document.createElement('option');
      placeholderOpt.value = '';
      placeholderOpt.textContent = i18n.t('apiSavedSelectPlaceholder');
      apiSavedSelect.appendChild(placeholderOpt);

      store.apiSavedRequests.forEach((req) => {
        const opt = document.createElement('option');
        opt.value = req.id;
        opt.textContent = `[${req.method || 'GET'}] ${req.name || req.url}`;
        apiSavedSelect.appendChild(opt);
      });
      apiSavedSelect.value = currentSavedReqId;
      if (btnApiDeleteReq) btnApiDeleteReq.disabled = !currentSavedReqId;
    }

    function renderApiHistorySelect() {
      if (!apiHistorySelect) return;
      apiHistorySelect.innerHTML = '';
      const placeholderOpt = document.createElement('option');
      placeholderOpt.value = '';
      placeholderOpt.textContent = i18n.t('apiHistoryPlaceholder');
      apiHistorySelect.appendChild(placeholderOpt);

      store.apiHistory.forEach((entry, index) => {
        const opt = document.createElement('option');
        opt.value = String(index);
        const statusPart = entry.lastStatus ? `${entry.lastStatus}` : 'ERR';
        opt.textContent = `[${entry.method} ${statusPart}] ${entry.url}`;
        apiHistorySelect.appendChild(opt);
      });
    }

    function renderApiResponse() {
      if (!lastApiResponse) return;
      const res = lastApiResponse;

      if (apiStatusBadge) {
        apiStatusBadge.classList.remove('status-ok', 'status-redirect', 'status-client-err', 'status-server-err');
        if (res.success && res.status > 0) {
          apiStatusBadge.textContent = `${res.status} ${res.statusText || ''}`.trim();
          if (res.status >= 200 && res.status < 300) apiStatusBadge.classList.add('status-ok');
          else if (res.status >= 300 && res.status < 400) apiStatusBadge.classList.add('status-redirect');
          else if (res.status >= 400 && res.status < 500) apiStatusBadge.classList.add('status-client-err');
          else apiStatusBadge.classList.add('status-server-err');
        } else {
          apiStatusBadge.textContent = 'ERRO';
          apiStatusBadge.classList.add('status-server-err');
        }
      }

      if (apiTimeBadge) apiTimeBadge.textContent = `${res.durationMs || 0} ms`;
      if (apiSizeBadge) apiSizeBadge.textContent = Helpers.formatByteSize(res.sizeBytes || 0);

      if (apiResponseErrorBanner) {
        if (!res.success && res.error) {
          apiResponseErrorBanner.textContent = res.error;
          apiResponseErrorBanner.classList.remove('hidden');
        } else {
          apiResponseErrorBanner.classList.add('hidden');
        }
      }

      if (apiResponseBodyPre && apiResponseHeadersPre) {
        const showHeaders = activeResponseView === 'headers';
        apiResponseBodyPre.classList.toggle('hidden', showHeaders);
        apiResponseHeadersPre.classList.toggle('hidden', !showHeaders);

        if (showHeaders) {
          const lines = Object.entries(res.headers || {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
          apiResponseHeadersPre.textContent = lines.length > 0 ? lines.join('\n') : '(Sem headers retornados)';
        } else if (activeResponseView === 'raw') {
          apiResponseBodyPre.textContent = res.body || '';
        } else {
          apiResponseBodyPre.textContent = res.prettyBody || res.body || '';
        }
      }
    }

    async function runApiRequest() {
      const spec = gatherApiRequestSpec();
      if (!spec.url) {
        notify(i18n.t('apiUrlRequired'), true);
        apiUrl?.focus();
        return;
      }

      if (btnApiSend) {
        btnApiSend.disabled = true;
        btnApiSend.dataset.originalText = btnApiSend.textContent;
        btnApiSend.textContent = i18n.t('apiSending');
      }

      try {
        const res = await window.qaAPI.apiExecuteRequest(spec);
        lastApiResponse = res;
        renderApiResponse();

        const historyEntry = {
          ...spec,
          lastStatus: res.status || 0,
          executedAt: new Date().toISOString()
        };
        store.apiHistory.unshift(historyEntry);
        if (store.apiHistory.length > 20) store.apiHistory.length = 20;
        renderApiHistorySelect();
        persistStore();
      } catch (err) {
        lastApiResponse = { success: false, status: 0, durationMs: 0, sizeBytes: 0, headers: {}, body: '', error: err.message };
        renderApiResponse();
      } finally {
        if (btnApiSend) {
          btnApiSend.disabled = false;
          btnApiSend.textContent = btnApiSend.dataset.originalText || i18n.t('apiBtnSend');
        }
      }
    }

    // Subtabs inside API Request & Response
    document.querySelectorAll('.api-req-subtab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pane = btn.dataset.apiReqPane;
        document.querySelectorAll('.api-req-subtab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.api-req-pane').forEach((p) => p.classList.add('hidden'));
        btn.classList.add('active');
        document.getElementById(`apiReqPane-${pane}`)?.classList.remove('hidden');
      });
    });

    document.querySelectorAll('.api-res-subtab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeResponseView = btn.dataset.apiResView || 'pretty';
        document.querySelectorAll('.api-res-subtab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderApiResponse();
      });
    });

    btnApiAddParam?.addEventListener('click', () => appendKvRow(apiParamsList, {}, 'param', 'valor'));
    btnApiAddHeader?.addEventListener('click', () => appendKvRow(apiHeadersList, {}, 'Header', 'Valor'));
    btnApiAddFormField?.addEventListener('click', () => appendKvRow(apiFormList, {}, 'campo', 'valor'));
    apiAuthType?.addEventListener('change', syncAuthPanels);
    apiBodyType?.addEventListener('change', syncBodyPanels);

    btnApiFormatJson?.addEventListener('click', () => {
      if (!apiBodyRaw) return;
      const raw = apiBodyRaw.value.trim();
      if (!raw) return;
      try {
        apiBodyRaw.value = JSON.stringify(JSON.parse(raw), null, 2);
      } catch (err) {
        notify(`${i18n.t('apiInvalidJson')}: ${err.message}`, true);
      }
    });

    btnApiSend?.addEventListener('click', runApiRequest);
    [apiUrl, apiBodyRaw].forEach((el) => {
      el?.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          runApiRequest();
        }
      });
    });

    btnApiNewReq?.addEventListener('click', () => {
      currentSavedReqId = '';
      applyApiRequestSpec({ method: 'GET', url: '', bodyType: 'none', timeoutMs: 30000, followRedirects: true });
      renderApiSavedSelect();
    });

    btnApiSaveReq?.addEventListener('click', () => {
      const existing = store.apiSavedRequests.find((r) => r.id === currentSavedReqId);
      if (apiSaveNameInput) {
        apiSaveNameInput.value = existing ? existing.name : (apiUrl?.value?.trim() || 'Nova Requisição');
      }
      apiInlineSaveEditor?.classList.remove('hidden');
      apiSaveNameInput?.focus();
      apiSaveNameInput?.select();
    });

    btnApiCancelSave?.addEventListener('click', () => {
      apiInlineSaveEditor?.classList.add('hidden');
    });

    btnApiConfirmSave?.addEventListener('click', () => {
      const name = apiSaveNameInput?.value?.trim();
      if (!name) return;
      const spec = gatherApiRequestSpec();
      const idx = store.apiSavedRequests.findIndex((r) => r.id === currentSavedReqId);
      if (idx >= 0) {
        store.apiSavedRequests[idx] = { ...spec, id: currentSavedReqId, name };
      } else {
        const newId = createId('api');
        store.apiSavedRequests.push({ ...spec, id: newId, name });
        currentSavedReqId = newId;
      }
      apiInlineSaveEditor?.classList.add('hidden');
      renderApiSavedSelect();
      persistStore();
      notify(i18n.t('apiReqSaved'));
    });

    apiSavedSelect?.addEventListener('change', () => {
      currentSavedReqId = apiSavedSelect.value || '';
      const found = store.apiSavedRequests.find((r) => r.id === currentSavedReqId);
      if (found) applyApiRequestSpec(found);
      if (btnApiDeleteReq) btnApiDeleteReq.disabled = !currentSavedReqId;
    });

    btnApiDeleteReq?.addEventListener('click', () => {
      if (!currentSavedReqId) return;
      store.apiSavedRequests = store.apiSavedRequests.filter((r) => r.id !== currentSavedReqId);
      currentSavedReqId = '';
      renderApiSavedSelect();
      persistStore();
    });

    apiHistorySelect?.addEventListener('change', () => {
      const idx = Number(apiHistorySelect.value);
      if (Number.isInteger(idx) && store.apiHistory[idx]) {
        currentSavedReqId = '';
        applyApiRequestSpec(store.apiHistory[idx]);
        renderApiSavedSelect();
      }
    });

    btnApiCopyCurl?.addEventListener('click', () => {
      const curl = Helpers.buildCurlCommand(gatherApiRequestSpec());
      copyToClipboard(curl, i18n.t('apiCurlCopied'));
    });

    btnApiToggleImportCurl?.addEventListener('click', () => {
      apiCurlImportBox?.classList.toggle('hidden');
      if (!apiCurlImportBox?.classList.contains('hidden')) apiCurlInput?.focus();
    });

    btnApiCancelCurl?.addEventListener('click', () => {
      apiCurlImportBox?.classList.add('hidden');
    });

    btnApiApplyCurl?.addEventListener('click', () => {
      try {
        const parsed = Helpers.parseCurlCommand(apiCurlInput?.value || '');
        currentSavedReqId = '';
        applyApiRequestSpec(parsed);
        renderApiSavedSelect();
        apiCurlImportBox?.classList.add('hidden');
        if (apiCurlInput) apiCurlInput.value = '';
        notify(i18n.t('apiCurlImported'));
      } catch (err) {
        notify(err.message || 'cURL inválido', true);
      }
    });

    btnApiCopyResponse?.addEventListener('click', () => {
      if (!lastApiResponse) return;
      const content = activeResponseView === 'headers'
        ? (apiResponseHeadersPre?.textContent || '')
        : (activeResponseView === 'raw' ? (lastApiResponse.body || '') : (lastApiResponse.prettyBody || lastApiResponse.body || ''));
      copyToClipboard(content, i18n.t('apiResponseCopied'));
    });

    // Toggle secret visibility buttons
    document.querySelectorAll('.int-toggle-secret').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.targetInput);
        if (!target) return;
        target.type = target.type === 'password' ? 'text' : 'password';
      });
    });

    // Initialize API Tester controls
    applyApiRequestSpec({ method: 'GET', url: '', bodyType: 'none', timeoutMs: 30000, followRedirects: true });
    renderApiSavedSelect();
    renderApiHistorySelect();

    // =========================================================================
    // 2. DATABASE QUERY CONTROLLER
    // =========================================================================
    const dbProfileSelect = document.getElementById('dbProfileSelect');
    const btnDbNewProfile = document.getElementById('btnDbNewProfile');
    const btnDbSaveProfile = document.getElementById('btnDbSaveProfile');
    const btnDbDeleteProfile = document.getElementById('btnDbDeleteProfile');
    const dbInlineProfileEditor = document.getElementById('dbInlineProfileEditor');
    const dbProfileNameInput = document.getElementById('dbProfileNameInput');
    const btnDbConfirmSaveProfile = document.getElementById('btnDbConfirmSaveProfile');
    const btnDbCancelSaveProfile = document.getElementById('btnDbCancelSaveProfile');
    const dbSecurityBadge = document.getElementById('dbSecurityBadge');

    const dbEngine = document.getElementById('dbEngine');
    const dbHost = document.getElementById('dbHost');
    const dbPort = document.getElementById('dbPort');
    const dbDatabase = document.getElementById('dbDatabase');
    const dbInstanceWrap = document.getElementById('dbInstanceWrap');
    const dbInstance = document.getElementById('dbInstance');
    const dbUser = document.getElementById('dbUser');
    const dbPassword = document.getElementById('dbPassword');
    const dbTimeoutSec = document.getElementById('dbTimeoutSec');
    const dbMaxRows = document.getElementById('dbMaxRows');
    const chkDbSsl = document.getElementById('chkDbSsl');
    const chkDbTrustCert = document.getElementById('chkDbTrustCert');
    const chkDbSavePassword = document.getElementById('chkDbSavePassword');
    const chkDbSafeMode = document.getElementById('chkDbSafeMode');

    const btnDbTestConnection = document.getElementById('btnDbTestConnection');
    const dbConnectionStatus = document.getElementById('dbConnectionStatus');
    const dbQueryInput = document.getElementById('dbQueryInput');
    const btnDbExecuteQuery = document.getElementById('btnDbExecuteQuery');
    const btnDbClearQuery = document.getElementById('btnDbClearQuery');
    const dbHistorySelect = document.getElementById('dbHistorySelect');

    const dbConfirmBanner = document.getElementById('dbConfirmBanner');
    const dbConfirmKeywords = document.getElementById('dbConfirmKeywords');
    const btnDbConfirmExec = document.getElementById('btnDbConfirmExec');
    const btnDbCancelExec = document.getElementById('btnDbCancelExec');

    const dbResultTabs = document.getElementById('dbResultTabs');
    const dbMetricsRowCount = document.getElementById('dbMetricsRowCount');
    const dbMetricsExecTime = document.getElementById('dbMetricsExecTime');
    const dbMetricsRowsAffected = document.getElementById('dbMetricsRowsAffected');
    const dbResultFilterInput = document.getElementById('dbResultFilterInput');
    const btnDbCopyJson = document.getElementById('btnDbCopyJson');
    const btnDbExportCsv = document.getElementById('btnDbExportCsv');
    const dbResultTableHead = document.getElementById('dbResultTableHead');
    const dbResultTableBody = document.getElementById('dbResultTableBody');
    const dbResultEmptyState = document.getElementById('dbResultEmptyState');

    let currentDbProfileId = '';
    let lastDbResult = null;
    let activeResultSetIdx = 0;

    function syncDbEngineUi(prevEngine) {
      const eng = dbEngine?.value || 'mssql';
      dbInstanceWrap?.classList.toggle('hidden', eng !== 'mssql');

      if (dbPort) {
        const curPort = String(dbPort.value || '').trim();
        const prevDefault = prevEngine ? String(Helpers.DEFAULT_DB_PORTS[prevEngine] || '') : '';
        const allDefaults = Object.values(Helpers.DEFAULT_DB_PORTS).map(String);
        if (!curPort || (prevDefault && curPort === prevDefault) || allDefaults.includes(curPort)) {
          dbPort.value = String(Helpers.DEFAULT_DB_PORTS[eng] || 1433);
        }
      }
    }

    function gatherDbProfile() {
      const eng = dbEngine?.value || 'mssql';
      return {
        engine: eng,
        host: dbHost?.value?.trim() || '',
        port: dbPort?.value?.trim() || String(Helpers.DEFAULT_DB_PORTS[eng] || 1433),
        database: dbDatabase?.value?.trim() || '',
        instanceName: eng === 'mssql' ? (dbInstance?.value?.trim() || '') : '',
        user: dbUser?.value?.trim() || '',
        password: dbPassword?.value || '',
        timeoutSeconds: Math.max(1, Math.min(120, Number(dbTimeoutSec?.value) || 15)),
        ssl: Boolean(chkDbSsl?.checked),
        trustServerCertificate: chkDbTrustCert ? chkDbTrustCert.checked : true,
        savePassword: chkDbSavePassword ? chkDbSavePassword.checked : true
      };
    }

    function applyDbProfile(profile = {}) {
      const eng = profile.engine || 'mssql';
      if (dbEngine) dbEngine.value = eng;
      if (dbHost) dbHost.value = profile.host || '';
      if (dbPort) dbPort.value = profile.port ? String(profile.port) : String(Helpers.DEFAULT_DB_PORTS[eng] || 1433);
      if (dbDatabase) dbDatabase.value = profile.database || '';
      if (dbInstance) dbInstance.value = profile.instanceName || '';
      if (dbUser) dbUser.value = profile.user || '';
      if (dbPassword) dbPassword.value = profile.password || '';
      if (dbTimeoutSec) dbTimeoutSec.value = String(profile.timeoutSeconds || 15);
      if (chkDbSsl) chkDbSsl.checked = Boolean(profile.ssl);
      if (chkDbTrustCert) chkDbTrustCert.checked = profile.trustServerCertificate !== false;
      if (chkDbSavePassword) chkDbSavePassword.checked = profile.savePassword !== false;
      syncDbEngineUi();
    }

    function renderDbProfileSelect() {
      if (!dbProfileSelect) return;
      dbProfileSelect.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = i18n.t('dbProfileSelectPlaceholder');
      dbProfileSelect.appendChild(placeholder);

      store.dbProfiles.forEach((prof) => {
        const opt = document.createElement('option');
        opt.value = prof.id;
        opt.textContent = `[${String(prof.engine || 'mssql').toUpperCase()}] ${prof.name || prof.host}`;
        dbProfileSelect.appendChild(opt);
      });
      dbProfileSelect.value = currentDbProfileId;
      if (btnDbDeleteProfile) btnDbDeleteProfile.disabled = !currentDbProfileId;
    }

    function renderDbHistorySelect() {
      if (!dbHistorySelect) return;
      dbHistorySelect.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = i18n.t('dbHistoryPlaceholder');
      dbHistorySelect.appendChild(placeholder);

      store.dbQueryHistory.forEach((item, index) => {
        const opt = document.createElement('option');
        opt.value = String(index);
        const flat = String(item.query || '').replace(/\s+/g, ' ').trim();
        opt.textContent = `[${String(item.engine || '').toUpperCase()}] ${flat.slice(0, 65)}${flat.length > 65 ? '...' : ''}`;
        dbHistorySelect.appendChild(opt);
      });
    }

    function setDbStatusBanner(kind, message) {
      if (!dbConnectionStatus) return;
      dbConnectionStatus.classList.remove('hidden', 'status-success', 'status-error', 'status-info');
      if (!message) {
        dbConnectionStatus.classList.add('hidden');
        dbConnectionStatus.textContent = '';
        return;
      }
      dbConnectionStatus.classList.add(kind === 'success' ? 'status-success' : (kind === 'error' ? 'status-error' : 'status-info'));
      dbConnectionStatus.textContent = message;
    }

    function getActiveResultSet() {
      if (!lastDbResult || !Array.isArray(lastDbResult.resultSets) || lastDbResult.resultSets.length === 0) {
        return null;
      }
      return lastDbResult.resultSets[activeResultSetIdx] || lastDbResult.resultSets[0];
    }

    function renderDbResults() {
      if (!dbResultTableHead || !dbResultTableBody || !dbResultEmptyState) return;
      dbResultTableHead.innerHTML = '';
      dbResultTableBody.innerHTML = '';

      if (dbResultTabs) {
        dbResultTabs.innerHTML = '';
        const sets = lastDbResult?.resultSets || [];
        if (sets.length > 1) {
          dbResultTabs.classList.remove('hidden');
          sets.forEach((_, idx) => {
            const tabBtn = document.createElement('button');
            tabBtn.type = 'button';
            tabBtn.className = `small-btn${idx === activeResultSetIdx ? ' highlight-btn' : ''}`;
            tabBtn.textContent = `Resultado #${idx + 1}`;
            tabBtn.addEventListener('click', () => {
              activeResultSetIdx = idx;
              renderDbResults();
            });
            dbResultTabs.appendChild(tabBtn);
          });
        } else {
          dbResultTabs.classList.add('hidden');
        }
      }

      if (dbMetricsExecTime) {
        dbMetricsExecTime.textContent = `${lastDbResult?.durationMs || 0} ms`;
      }
      if (dbMetricsRowsAffected) {
        const aff = Number(lastDbResult?.rowsAffected) || 0;
        dbMetricsRowsAffected.textContent = `${aff} ${i18n.t('dbRowsAffectedLabel')}`;
      }

      const activeSet = getActiveResultSet();
      if (!activeSet) {
        if (dbMetricsRowCount) dbMetricsRowCount.textContent = `0 ${i18n.t('dbRowsLabel')}`;
        dbResultEmptyState.classList.remove('hidden');
        return;
      }

      const filterText = dbResultFilterInput?.value || '';
      const filteredRows = Helpers.filterResultRows(activeSet.columns, activeSet.rows, filterText);

      if (dbMetricsRowCount) {
        const truncSuffix = activeSet.truncated ? ` (máx ${activeSet.returnedRows}/${activeSet.totalRows})` : '';
        dbMetricsRowCount.textContent = `${filteredRows.length} ${i18n.t('dbRowsLabel')}${truncSuffix}`;
      }

      if (activeSet.columns.length === 0) {
        dbResultEmptyState.classList.remove('hidden');
        return;
      }

      dbResultEmptyState.classList.add('hidden');

      const headerTr = document.createElement('tr');
      const idxTh = document.createElement('th');
      idxTh.textContent = '#';
      idxTh.className = 'db-col-index';
      headerTr.appendChild(idxTh);

      activeSet.columns.forEach((col) => {
        const th = document.createElement('th');
        th.textContent = col;
        th.title = col;
        headerTr.appendChild(th);
      });
      dbResultTableHead.appendChild(headerTr);

      const frag = document.createDocumentFragment();
      filteredRows.forEach((row, rowIdx) => {
        const tr = document.createElement('tr');
        const idxTd = document.createElement('td');
        idxTd.className = 'db-col-index';
        idxTd.textContent = String(rowIdx + 1);
        tr.appendChild(idxTd);

        activeSet.columns.forEach((col) => {
          const td = document.createElement('td');
          const rawVal = row[col];
          if (rawVal === null || rawVal === undefined) {
            td.textContent = 'NULL';
            td.classList.add('cell-null');
          } else {
            const textVal = String(rawVal);
            td.textContent = textVal;
            td.title = textVal;
          }
          td.addEventListener('click', () => {
            copyToClipboard(rawVal === null || rawVal === undefined ? 'NULL' : String(rawVal), i18n.t('dbCellCopied'));
          });
          tr.appendChild(td);
        });
        frag.appendChild(tr);
      });
      dbResultTableBody.appendChild(frag);
    }

    async function runDbQuery(confirmedDestructive = false) {
      const profile = gatherDbProfile();
      const query = dbQueryInput?.value?.trim() || '';
      if (!profile.host) {
        setDbStatusBanner('error', i18n.t('dbHostRequired'));
        dbHost?.focus();
        return;
      }
      if (!query) {
        setDbStatusBanner('error', i18n.t('dbQueryRequired'));
        dbQueryInput?.focus();
        return;
      }

      dbConfirmBanner?.classList.add('hidden');
      setDbStatusBanner('info', i18n.t('dbExecuting'));
      if (btnDbExecuteQuery) btnDbExecuteQuery.disabled = true;

      try {
        const res = await window.qaAPI.dbExecuteQuery({
          profile,
          query,
          safeMode: chkDbSafeMode ? chkDbSafeMode.checked : true,
          confirmedDestructive,
          maxRows: Number(dbMaxRows?.value) || 1000
        });

        if (res.requiresConfirmation) {
          setDbStatusBanner(null, '');
          if (dbConfirmKeywords) {
            dbConfirmKeywords.textContent = (res.matchedKeywords || []).join(', ');
          }
          dbConfirmBanner?.classList.remove('hidden');
          return;
        }

        if (!res.success) {
          setDbStatusBanner('error', res.error || 'Erro ao executar query.');
          lastDbResult = res;
          activeResultSetIdx = 0;
          renderDbResults();
          return;
        }

        lastDbResult = res;
        activeResultSetIdx = 0;
        renderDbResults();
        setDbStatusBanner('success', `${i18n.t('dbExecSuccess')} (${res.durationMs} ms)`);

        store.dbQueryHistory.unshift({
          engine: profile.engine,
          database: profile.database,
          query,
          executedAt: new Date().toISOString()
        });
        if (store.dbQueryHistory.length > 25) store.dbQueryHistory.length = 25;
        store.dbSafeMode = chkDbSafeMode ? chkDbSafeMode.checked : true;
        store.dbMaxRows = Number(dbMaxRows?.value) || 1000;
        renderDbHistorySelect();
        persistStore();
      } catch (err) {
        setDbStatusBanner('error', err.message || 'Erro ao executar query.');
      } finally {
        if (btnDbExecuteQuery) btnDbExecuteQuery.disabled = false;
      }
    }

    let lastSelectedEngine = dbEngine?.value || 'mssql';
    dbEngine?.addEventListener('change', () => {
      syncDbEngineUi(lastSelectedEngine);
      lastSelectedEngine = dbEngine.value;
    });

    btnDbTestConnection?.addEventListener('click', async () => {
      const profile = gatherDbProfile();
      if (!profile.host) {
        setDbStatusBanner('error', i18n.t('dbHostRequired'));
        dbHost?.focus();
        return;
      }
      if (btnDbTestConnection) btnDbTestConnection.disabled = true;
      setDbStatusBanner('info', i18n.t('dbTesting'));
      try {
        const res = await window.qaAPI.dbTestConnection(profile);
        if (res.success) {
          setDbStatusBanner('success', `${i18n.t('dbConnectedOk')} (${res.durationMs} ms) — ${res.serverVersion}`);
        } else {
          setDbStatusBanner('error', res.error || i18n.t('dbConnectedFail'));
        }
      } catch (err) {
        setDbStatusBanner('error', err.message || i18n.t('dbConnectedFail'));
      } finally {
        if (btnDbTestConnection) btnDbTestConnection.disabled = false;
      }
    });

    btnDbExecuteQuery?.addEventListener('click', () => runDbQuery(false));
    btnDbConfirmExec?.addEventListener('click', () => runDbQuery(true));
    btnDbCancelExec?.addEventListener('click', () => {
      dbConfirmBanner?.classList.add('hidden');
    });

    dbQueryInput?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runDbQuery(false);
      }
    });

    btnDbClearQuery?.addEventListener('click', () => {
      if (dbQueryInput) dbQueryInput.value = '';
      dbConfirmBanner?.classList.add('hidden');
    });

    dbHistorySelect?.addEventListener('change', () => {
      const idx = Number(dbHistorySelect.value);
      if (Number.isInteger(idx) && store.dbQueryHistory[idx] && dbQueryInput) {
        dbQueryInput.value = store.dbQueryHistory[idx].query || '';
      }
    });

    dbResultFilterInput?.addEventListener('input', renderDbResults);

    btnDbCopyJson?.addEventListener('click', () => {
      const activeSet = getActiveResultSet();
      if (!activeSet) return;
      const rows = Helpers.filterResultRows(activeSet.columns, activeSet.rows, dbResultFilterInput?.value || '');
      copyToClipboard(JSON.stringify(rows, null, 2), i18n.t('dbJsonCopied'));
    });

    btnDbExportCsv?.addEventListener('click', () => {
      const activeSet = getActiveResultSet();
      if (!activeSet) return;
      const rows = Helpers.filterResultRows(activeSet.columns, activeSet.rows, dbResultFilterInput?.value || '');
      const csv = Helpers.resultsToCsv(activeSet.columns, rows, { includeBom: true });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `query-result-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    btnDbNewProfile?.addEventListener('click', () => {
      currentDbProfileId = '';
      applyDbProfile({ engine: dbEngine?.value || 'mssql', port: Helpers.DEFAULT_DB_PORTS[dbEngine?.value || 'mssql'], trustServerCertificate: true, savePassword: true });
      renderDbProfileSelect();
      setDbStatusBanner(null, '');
    });

    btnDbSaveProfile?.addEventListener('click', () => {
      const existing = store.dbProfiles.find((p) => p.id === currentDbProfileId);
      if (dbProfileNameInput) {
        dbProfileNameInput.value = existing ? existing.name : `${dbHost?.value?.trim() || 'Banco'} (${dbDatabase?.value?.trim() || dbEngine?.value})`;
      }
      dbInlineProfileEditor?.classList.remove('hidden');
      dbProfileNameInput?.focus();
      dbProfileNameInput?.select();
    });

    btnDbCancelSaveProfile?.addEventListener('click', () => {
      dbInlineProfileEditor?.classList.add('hidden');
    });

    btnDbConfirmSaveProfile?.addEventListener('click', () => {
      const name = dbProfileNameInput?.value?.trim();
      if (!name) return;
      const prof = gatherDbProfile();
      const storedProf = {
        ...prof,
        password: prof.savePassword ? prof.password : '',
        name
      };
      const idx = store.dbProfiles.findIndex((p) => p.id === currentDbProfileId);
      if (idx >= 0) {
        store.dbProfiles[idx] = { ...storedProf, id: currentDbProfileId };
      } else {
        const newId = createId('db');
        store.dbProfiles.push({ ...storedProf, id: newId });
        currentDbProfileId = newId;
      }
      dbInlineProfileEditor?.classList.add('hidden');
      renderDbProfileSelect();
      persistStore();
      notify(i18n.t('dbProfileSaved'));
    });

    dbProfileSelect?.addEventListener('change', () => {
      currentDbProfileId = dbProfileSelect.value || '';
      const found = store.dbProfiles.find((p) => p.id === currentDbProfileId);
      if (found) applyDbProfile(found);
      lastSelectedEngine = dbEngine?.value || 'mssql';
      if (btnDbDeleteProfile) btnDbDeleteProfile.disabled = !currentDbProfileId;
      setDbStatusBanner(null, '');
    });

    btnDbDeleteProfile?.addEventListener('click', () => {
      if (!currentDbProfileId) return;
      store.dbProfiles = store.dbProfiles.filter((p) => p.id !== currentDbProfileId);
      currentDbProfileId = '';
      renderDbProfileSelect();
      persistStore();
    });

    chkDbSafeMode?.addEventListener('change', () => {
      store.dbSafeMode = chkDbSafeMode.checked;
      persistStore();
    });

    dbMaxRows?.addEventListener('change', () => {
      store.dbMaxRows = Math.max(10, Math.min(10000, Number(dbMaxRows.value) || 1000));
      dbMaxRows.value = String(store.dbMaxRows);
      persistStore();
    });

    if (chkDbSafeMode) chkDbSafeMode.checked = store.dbSafeMode !== false;
    if (dbMaxRows) dbMaxRows.value = String(store.dbMaxRows || 1000);

    if (window.qaAPI?.getIntegrationSecurityStatus && dbSecurityBadge) {
      window.qaAPI.getIntegrationSecurityStatus().then((status) => {
        if (status?.dpapiAvailable) {
          dbSecurityBadge.classList.remove('hidden');
        }
      }).catch(() => {});
    }

    syncDbEngineUi();
    renderDbProfileSelect();
    renderDbHistorySelect();
    renderDbResults();
  }

  window.IntegrationToolsUI = { init };
})();
