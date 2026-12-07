// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

(function (root) {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function applyInlineFormat(text) {
    // Inline code first so formatting markers inside backticks stay literal
    const codeTokens = [];
    let out = text.replace(/`([^`]+)`/g, (_m, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    out = out
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

    out = out.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => codeTokens[Number(i)]);
    return out;
  }

  function renderMarkdown(md) {
    if (!md || !md.trim()) return '';
    const escaped = escapeHtml(md.replace(/\r\n/g, '\n'));
    const lines = escaped.split('\n');
    const html = [];

    let inCodeBlock = false;
    let codeLang = '';
    let codeLines = [];
    const listStack = []; // [{ tag: 'ul'|'ol', indent: number }]

    const closeListsTo = (targetIndent = -1) => {
      while (listStack.length > 0 && listStack[listStack.length - 1].indent > targetIndent) {
        const popped = listStack.pop();
        html.push(`</${popped.tag}>`);
      }
    };

    const ensureList = (tag, indent) => {
      while (listStack.length > 0 && listStack[listStack.length - 1].indent > indent) {
        html.push(`</${listStack.pop().tag}>`);
      }
      const top = listStack[listStack.length - 1];
      if (!top || top.indent < indent || top.tag !== tag) {
        if (top && top.indent === indent && top.tag !== tag) {
          html.push(`</${listStack.pop().tag}>`);
        }
        listStack.push({ tag, indent });
        html.push(`<${tag}>`);
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      const fenceMatch = line.match(/^```(\w*)\s*$/);
      if (fenceMatch) {
        if (!inCodeBlock) {
          closeListsTo(-1);
          inCodeBlock = true;
          codeLang = fenceMatch[1] || '';
          codeLines = [];
        } else {
          const langAttr = codeLang ? ` data-lang="${codeLang}"` : '';
          html.push(`<pre${langAttr}><code>${codeLines.join('\n')}</code></pre>`);
          inCodeBlock = false;
          codeLang = '';
          codeLines = [];
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      if (!line.trim()) {
        closeListsTo(-1);
        continue;
      }

      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
        closeListsTo(-1);
        html.push('<hr>');
        continue;
      }

      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        closeListsTo(-1);
        const lvl = headingMatch[1].length;
        html.push(`<h${lvl}>${applyInlineFormat(headingMatch[2])}</h${lvl}>`);
        continue;
      }

      const quoteMatch = line.match(/^&gt;\s?(.*)$/);
      if (quoteMatch) {
        closeListsTo(-1);
        html.push(`<blockquote>${applyInlineFormat(quoteMatch[1])}</blockquote>`);
        continue;
      }

      const checkMatch = line.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (checkMatch) {
        const indent = Math.floor(checkMatch[1].replace(/\t/g, '  ').length / 2);
        const checked = checkMatch[2].toLowerCase() === 'x';
        ensureList('ul', indent);
        const chkBox = `<input type="checkbox" disabled ${checked ? 'checked' : ''}>`;
        const content = applyInlineFormat(checkMatch[3]);
        html.push(`<li class="md-check-item">${chkBox} <span>${content}</span></li>`);
        continue;
      }

      const bulletMatch = line.match(/^(\s*)[-*+]\s+(.*)$/);
      if (bulletMatch) {
        const indent = Math.floor(bulletMatch[1].replace(/\t/g, '  ').length / 2);
        ensureList('ul', indent);
        html.push(`<li>${applyInlineFormat(bulletMatch[2])}</li>`);
        continue;
      }

      const numMatch = line.match(/^(\s*)\d+[.)]\s+(.*)$/);
      if (numMatch) {
        const indent = Math.floor(numMatch[1].replace(/\t/g, '  ').length / 2);
        ensureList('ol', indent);
        html.push(`<li>${applyInlineFormat(numMatch[2])}</li>`);
        continue;
      }

      closeListsTo(-1);
      html.push(`<p>${applyInlineFormat(line)}</p>`);
    }

    if (inCodeBlock) {
      const langAttr = codeLang ? ` data-lang="${codeLang}"` : '';
      html.push(`<pre${langAttr}><code>${codeLines.join('\n')}</code></pre>`);
    }
    closeListsTo(-1);
    return html.join('\n');
  }

  function getSelectedLineRange(text, selStart, selEnd) {
    const lineStart = text.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
    let lineEnd = text.indexOf('\n', selEnd);
    if (lineEnd === -1) lineEnd = text.length;
    // If selection ends right at the start of a new line (and isn't empty), don't include the trailing empty line
    if (selEnd > selStart && selEnd > 0 && text[selEnd - 1] === '\n') {
      lineEnd = selEnd - 1;
    }
    return { lineStart, lineEnd };
  }

  function wrapSelection(value, selStart, selEnd, prefix, suffix, placeholder) {
    const selected = value.slice(selStart, selEnd);
    const hasSelection = selEnd > selStart;
    if (
      hasSelection &&
      selected.startsWith(prefix) &&
      selected.endsWith(suffix) &&
      selected.length >= prefix.length + suffix.length
    ) {
      const unwrapped = selected.slice(prefix.length, selected.length - suffix.length);
      return {
        value: value.slice(0, selStart) + unwrapped + value.slice(selEnd),
        selectionStart: selStart,
        selectionEnd: selStart + unwrapped.length
      };
    }

    const inner = hasSelection ? selected : placeholder;
    const inserted = prefix + inner + suffix;
    return {
      value: value.slice(0, selStart) + inserted + value.slice(selEnd),
      selectionStart: selStart + prefix.length,
      selectionEnd: selStart + prefix.length + inner.length
    };
  }

  function transformLines(value, selStart, selEnd, action) {
    const { lineStart, lineEnd } = getSelectedLineRange(value, selStart, selEnd);
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    let nextLines = lines;

    if (action === 'indent') {
      nextLines = lines.map((l) => '  ' + l);
    } else if (action === 'outdent') {
      nextLines = lines.map((l) => l.replace(/^( {1,2}|\t)/, ''));
    } else if (action === 'heading') {
      const allHeading = lines.every((l) => /^\s*#{1,3}\s+/.test(l) || !l.trim());
      nextLines = lines.map((l) => {
        if (!l.trim() && lines.length > 1) return l;
        return allHeading ? l.replace(/^(\s*)#{1,3}\s+/, '$1') : '### ' + l.replace(/^\s*#{1,3}\s+/, '');
      });
    } else if (action === 'quote') {
      const allQuote = lines.every((l) => /^\s*>\s?/.test(l) || !l.trim());
      nextLines = lines.map((l) => {
        if (!l.trim() && lines.length > 1) return l;
        return allQuote ? l.replace(/^(\s*)>\s?/, '$1') : '> ' + l;
      });
    } else if (action === 'bulletList') {
      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      const allBullet = nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*[-*]\s+(?!\[[ xX]\])/.test(l));
      nextLines = lines.map((l) => {
        if (!l.trim() && lines.length > 1) return l;
        if (allBullet) return l.replace(/^(\s*)[-*]\s+/, '$1');
        const cleaned = l.replace(/^(\s*)(?:\d+[.)]\s+|[-*]\s+\[[ xX]\]\s+|[-*]\s+)/, '$1');
        return cleaned.replace(/^(\s*)/, '$1- ');
      });
    } else if (action === 'checklist') {
      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      const allCheck = nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*[-*]\s+\[[ xX]\]\s+/.test(l));
      nextLines = lines.map((l) => {
        if (!l.trim() && lines.length > 1) return l;
        if (allCheck) return l.replace(/^(\s*)[-*]\s+\[[ xX]\]\s+/, '$1');
        const cleaned = l.replace(/^(\s*)(?:\d+[.)]\s+|[-*]\s+)/, '$1');
        return cleaned.replace(/^(\s*)/, '$1- [ ] ');
      });
    } else if (action === 'numberedList') {
      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      const allNumbered = nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*\d+[.)]\s+/.test(l));
      let counter = 1;
      nextLines = lines.map((l) => {
        if (!l.trim() && lines.length > 1) return l;
        if (allNumbered) return l.replace(/^(\s*)\d+[.)]\s+/, '$1');
        const cleaned = l.replace(/^(\s*)(?:[-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+[.)]\s+)/, '$1');
        const n = counter++;
        return cleaned.replace(/^(\s*)/, `$1${n}. `);
      });
    }

    const updatedBlock = nextLines.join('\n');
    return {
      value: value.slice(0, lineStart) + updatedBlock + value.slice(lineEnd),
      selectionStart: lineStart,
      selectionEnd: lineStart + updatedBlock.length
    };
  }

  function applyAction(value, selStart, selEnd, action) {
    switch (action) {
      case 'bold':
        return wrapSelection(value, selStart, selEnd, '**', '**', 'texto');
      case 'italic':
        return wrapSelection(value, selStart, selEnd, '*', '*', 'texto');
      case 'strike':
        return wrapSelection(value, selStart, selEnd, '~~', '~~', 'texto');
      case 'inlineCode':
        return wrapSelection(value, selStart, selEnd, '`', '`', 'codigo');
      case 'codeBlock': {
        const selected = value.slice(selStart, selEnd);
        const body = selected || 'codigo ou log aqui';
        const needsLeadingNewline = selStart > 0 && value[selStart - 1] !== '\n' ? '\n' : '';
        const needsTrailingNewline = selEnd < value.length && value[selEnd] !== '\n' ? '\n' : '';
        const prefix = `${needsLeadingNewline}\`\`\`\n`;
        const suffix = `\n\`\`\`${needsTrailingNewline}`;
        const inserted = prefix + body + suffix;
        return {
          value: value.slice(0, selStart) + inserted + value.slice(selEnd),
          selectionStart: selStart + prefix.length,
          selectionEnd: selStart + prefix.length + body.length
        };
      }
      case 'divider': {
        const prefix = selStart > 0 && value[selStart - 1] !== '\n' ? '\n---\n' : '---\n';
        return {
          value: value.slice(0, selStart) + prefix + value.slice(selEnd),
          selectionStart: selStart + prefix.length,
          selectionEnd: selStart + prefix.length
        };
      }
      case 'heading':
      case 'bulletList':
      case 'numberedList':
      case 'checklist':
      case 'quote':
      case 'indent':
      case 'outdent':
        return transformLines(value, selStart, selEnd, action);
      default:
        return null;
    }
  }

  function handleSmartEnter(value, selStart, selEnd) {
    if (selStart !== selEnd) return null;
    const lineStart = value.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
    const currentLine = value.slice(lineStart, selStart);

    // Empty list marker -> remove marker cleanly
    const emptyListMatch = currentLine.match(/^(\s*)(?:\d+\.|[-*]\s+\[[ xX]\]|[-*])\s*$/);
    if (emptyListMatch) {
      return {
        value: value.slice(0, lineStart) + value.slice(selStart),
        selectionStart: lineStart,
        selectionEnd: lineStart
      };
    }

    const checkMatch = currentLine.match(/^(\s*)[-*]\s+\[[ xX]\]\s+(.+)$/);
    if (checkMatch) {
      const ins = `\n${checkMatch[1]}- [ ] `;
      return {
        value: value.slice(0, selStart) + ins + value.slice(selEnd),
        selectionStart: selStart + ins.length,
        selectionEnd: selStart + ins.length
      };
    }

    const numMatch = currentLine.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (numMatch) {
      const nextNum = parseInt(numMatch[2], 10) + 1;
      const ins = `\n${numMatch[1]}${nextNum}. `;
      return {
        value: value.slice(0, selStart) + ins + value.slice(selEnd),
        selectionStart: selStart + ins.length,
        selectionEnd: selStart + ins.length
      };
    }

    const bulletMatch = currentLine.match(/^(\s*)([-*])\s+(.+)$/);
    if (bulletMatch) {
      const ins = `\n${bulletMatch[1]}${bulletMatch[2]} `;
      return {
        value: value.slice(0, selStart) + ins + value.slice(selEnd),
        selectionStart: selStart + ins.length,
        selectionEnd: selStart + ins.length
      };
    }

    return null;
  }

  function applyResult(textarea, res) {
    if (!textarea || !res) return;
    textarea.value = res.value;
    textarea.selectionStart = res.selectionStart;
    textarea.selectionEnd = res.selectionEnd;
    textarea.focus();
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function attach(options = {}) {
    const {
      textarea,
      toolbar,
      previewEl,
      previewBtn,
      copyBtn,
      t = (k) => k
    } = options;
    if (!textarea) return null;

    let isPreviewMode = false;

    const updatePreview = () => {
      if (!previewEl) return;
      const rendered = renderMarkdown(textarea.value);
      if (rendered) {
        previewEl.innerHTML = rendered;
      } else {
        previewEl.innerHTML = `<p class="md-empty-msg">${escapeHtml(t('mdEmptyPreview') || 'Nothing to preview yet.')}</p>`;
      }
    };

    const setPreviewMode = (active) => {
      isPreviewMode = !!active;
      if (isPreviewMode) {
        updatePreview();
        textarea.classList.add('hidden');
        previewEl?.classList.remove('hidden');
        previewBtn?.classList.add('active');
        if (previewBtn) {
          const lbl = previewBtn.querySelector('[data-i18n]');
          if (lbl) lbl.textContent = t('mdEditBtn') || 'Edit';
        }
      } else {
        previewEl?.classList.add('hidden');
        textarea.classList.remove('hidden');
        previewBtn?.classList.remove('active');
        if (previewBtn) {
          const lbl = previewBtn.querySelector('[data-i18n]');
          if (lbl) lbl.textContent = t('mdPreviewBtn') || 'Preview';
        }
        textarea.focus();
      }
    };

    if (toolbar) {
      toolbar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-md-action]');
        if (!btn) return;
        e.preventDefault();
        if (isPreviewMode) setPreviewMode(false);
        const action = btn.dataset.mdAction;
        const res = applyAction(textarea.value, textarea.selectionStart, textarea.selectionEnd, action);
        applyResult(textarea, res);
      });
    }

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const res = applyAction(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          e.shiftKey ? 'outdent' : 'indent'
        );
        applyResult(textarea, res);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'b' || k === 'i' || k === 'e') {
          e.preventDefault();
          const map = { b: 'bold', i: 'italic', e: 'inlineCode' };
          const res = applyAction(textarea.value, textarea.selectionStart, textarea.selectionEnd, map[k]);
          applyResult(textarea, res);
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        const res = handleSmartEnter(textarea.value, textarea.selectionStart, textarea.selectionEnd);
        if (res) {
          e.preventDefault();
          applyResult(textarea, res);
        }
      }
    });

    previewBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      setPreviewMode(!isPreviewMode);
    });

    copyBtn?.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        await navigator.clipboard.writeText(textarea.value || '');
        copyBtn.classList.add('copied');
        const lbl = copyBtn.querySelector('[data-i18n]');
        const orig = lbl ? lbl.textContent : copyBtn.textContent;
        if (lbl) lbl.textContent = t('mdCopiedBtn') || 'Copied!';
        setTimeout(() => {
          copyBtn.classList.remove('copied');
          if (lbl) lbl.textContent = t('mdCopyBtn') || orig;
        }, 1400);
      } catch (_) {}
    });

    return { setPreviewMode, updatePreview };
  }

  const api = {
    escapeHtml,
    renderMarkdown,
    wrapSelection,
    transformLines,
    applyAction,
    handleSmartEnter,
    attach
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.StepsEditor = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
