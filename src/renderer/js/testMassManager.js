// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TestMassManager = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_CATEGORIES = [
    { id: 'clientes', name: 'Clientes', rawText: '', splitLabel: false, usedValues: [] },
    { id: 'produtos', name: 'Produtos', rawText: '', splitLabel: false, usedValues: [] },
    { id: 'usuarios', name: 'Usuários / Contas', rawText: '', splitLabel: false, usedValues: [] },
    { id: 'codigos', name: 'Códigos / Cupons', rawText: '', splitLabel: false, usedValues: [] }
  ];

  function cloneDefaults() {
    return DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      usedValues: []
    }));
  }

  function normalizeCategory(cat, fallbackIdx = 0) {
    const rawName = (cat && typeof cat.name === 'string' && cat.name.trim()) ? cat.name.trim() : `Lista ${fallbackIdx + 1}`;
    const id = (cat && typeof cat.id === 'string' && cat.id.trim())
      ? cat.id.trim()
      : slugifyCategoryName(rawName, []);
    const rawText = (cat && typeof cat.rawText === 'string') ? cat.rawText : '';
    const splitLabel = Boolean(cat && cat.splitLabel);
    const usedValues = Array.isArray(cat && cat.usedValues)
      ? Array.from(new Set(cat.usedValues.map((v) => String(v))))
      : [];
    return { id, name: rawName, rawText, splitLabel, usedValues };
  }

  function normalizeStore(store) {
    const categories = (store && Array.isArray(store.categories) && store.categories.length > 0)
      ? store.categories.map((cat, idx) => normalizeCategory(cat, idx))
      : cloneDefaults();

    // Ensure unique IDs across normalized categories
    const seen = new Set();
    categories.forEach((cat) => {
      if (seen.has(cat.id)) {
        cat.id = slugifyCategoryName(cat.name, Array.from(seen));
      }
      seen.add(cat.id);
    });

    const requestedActive = store && typeof store.activeCategoryId === 'string' ? store.activeCategoryId : '';
    const activeExists = categories.some((c) => c.id === requestedActive);
    const activeCategoryId = activeExists ? requestedActive : categories[0].id;

    return { activeCategoryId, categories };
  }

  function slugifyCategoryName(name, existingIds = []) {
    const base = String(name || 'lista')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'lista';

    const taken = new Set(Array.isArray(existingIds) ? existingIds : []);
    if (!taken.has(base)) return base;
    let counter = 2;
    while (taken.has(`${base}-${counter}`)) counter++;
    return `${base}-${counter}`;
  }

  function createCategory(name, existingIds = []) {
    const cleanName = String(name || '').trim() || 'Nova Lista';
    return {
      id: slugifyCategoryName(cleanName, existingIds),
      name: cleanName,
      rawText: '',
      splitLabel: false,
      usedValues: []
    };
  }

  function parseLines(rawText, { splitLabel = false } = {}) {
    if (typeof rawText !== 'string' || !rawText) return [];
    const physicalLines = rawText.split(/\r?\n/);
    const items = [];
    let itemIndex = 0;

    for (let i = 0; i < physicalLines.length; i++) {
      const trimmed = physicalLines[i].trim();
      if (!trimmed) continue;

      let label = '';
      let value = trimmed;

      if (splitLabel) {
        const pipeIdx = trimmed.indexOf('|');
        const tabIdx = trimmed.indexOf('\t');
        let sepIdx = -1;
        if (pipeIdx !== -1 && tabIdx !== -1) sepIdx = Math.min(pipeIdx, tabIdx);
        else sepIdx = pipeIdx !== -1 ? pipeIdx : tabIdx;

        if (sepIdx > 0) {
          const left = trimmed.slice(0, sepIdx).trim();
          const right = trimmed.slice(sepIdx + 1).trim();
          if (right) {
            label = left;
            value = right;
          }
        }
      }

      items.push({
        index: itemIndex,
        lineNumber: i + 1,
        raw: trimmed,
        label,
        value
      });
      itemIndex++;
    }

    return items;
  }

  function deduplicateText(rawText) {
    if (typeof rawText !== 'string' || !rawText) {
      return { text: '', removedCount: 0 };
    }
    const lines = rawText.split(/\r?\n/);
    const seen = new Set();
    const kept = [];
    let removedCount = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (seen.has(trimmed)) {
        removedCount++;
        continue;
      }
      seen.add(trimmed);
      kept.push(trimmed);
    }

    return {
      text: kept.join('\n'),
      removedCount
    };
  }

  function filterItems(items, { query = '', status = 'all', usedSet = new Set() } = {}) {
    const list = Array.isArray(items) ? items : [];
    const q = String(query || '').trim().toLowerCase();
    const st = ['all', 'pending', 'used'].includes(status) ? status : 'all';

    return list.filter((item) => {
      const isUsed = usedSet.has(item.value);
      if (st === 'pending' && isUsed) return false;
      if (st === 'used' && !isUsed) return false;
      if (q) {
        const hayVal = String(item.value || '').toLowerCase();
        const hayLbl = String(item.label || '').toLowerCase();
        if (!hayVal.includes(q) && !hayLbl.includes(q)) return false;
      }
      return true;
    });
  }

  function getNextUnusedItem(items, usedSet = new Set()) {
    const list = Array.isArray(items) ? items : [];
    for (const item of list) {
      if (!usedSet.has(item.value)) {
        return item;
      }
    }
    return null;
  }

  function removeLineAtIndex(rawText, itemIndex) {
    if (typeof rawText !== 'string' || itemIndex < 0) return rawText || '';
    const physicalLines = rawText.split(/\r?\n/);
    let currentItemIdx = 0;
    const kept = [];
    let removed = false;

    for (const line of physicalLines) {
      const trimmed = line.trim();
      if (trimmed) {
        if (!removed && currentItemIdx === itemIndex) {
          removed = true;
          currentItemIdx++;
          continue;
        }
        currentItemIdx++;
      }
      kept.push(line);
    }

    return kept.join('\n');
  }

  function reorderCategories(categories, fromId, toId) {
    if (!Array.isArray(categories) || categories.length < 2) {
      return Array.isArray(categories) ? categories.slice() : [];
    }
    const fromIdx = categories.findIndex((c) => c.id === fromId);
    const toIdx = categories.findIndex((c) => c.id === toId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
      return categories.slice();
    }
    const next = categories.slice();
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    return next;
  }

  return {
    DEFAULT_CATEGORIES,
    normalizeStore,
    slugifyCategoryName,
    createCategory,
    reorderCategories,
    parseLines,
    deduplicateText,
    filterItems,
    getNextUnusedItem,
    removeLineAtIndex
  };
});
