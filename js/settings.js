/* LifeOS settings.js: Settings screen with Export, Import and backup status. */
window.LifeOSSettings = (() => {
  'use strict';
  const { h } = UI;

  function fmt(iso) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, dateStyle: 'medium', timeStyle: 'short'
    }).format(new Date(iso));
  }

  function agoText(days) {
    if (days === 0) return 'today';
    if (days === 1) return '1 day ago';
    return days + ' days ago';
  }

  /* ---------- export ---------- */
  async function doExport(refresh) {
    const { payload, skipped } = Store.exportAll();
    const text = JSON.stringify(payload, null, 2);
    const name = 'lifeos-backup-' + Store.todayKey() + '.json';
    let done = false;

    // On phones, use the share sheet so you can pick "Save to Files".
    if (navigator.maxTouchPoints > 0 && navigator.share && navigator.canShare) {
      try {
        for (const type of ['application/json', 'text/plain']) {
          const file = new File([text], name, { type });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: 'LifeOS backup' });
            done = true;
            break;
          }
        }
      } catch (e) {
        if (e && e.name === 'AbortError') { UI.toast('Export cancelled'); return; }
        // any other problem: fall back to a normal download below
      }
    }

    if (!done) {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = h('a', { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    Store.markExported();
    if (skipped.length) {
      UI.toast('Backup saved, but skipped unreadable data: ' + skipped.join(', '), { tone: 'danger', ms: 6000 });
    } else {
      UI.toast('Backup saved', { tone: 'success' });
    }
    refresh();
  }

  /* ---------- import ---------- */
  async function handleFile(file, refresh) {
    let obj;
    try {
      obj = JSON.parse(await file.text());
    } catch (e) {
      UI.toast('That file is not a valid backup (not readable JSON).', { tone: 'danger', ms: 5000 });
      return;
    }
    const check = Store.validateImport(obj);
    if (!check.ok) { UI.toast(check.error, { tone: 'danger', ms: 5000 }); return; }

    const parts = check.summary.map((s) => s.name + ' (' + s.count + ')').join(', ');
    const when = obj.exportedAt ? ' It was made on ' + fmt(obj.exportedAt) + '.' : '';
    const ok = await UI.confirm({
      title: 'Replace all data?',
      message: 'This replaces everything on this device with the backup.' + when +
        ' Contents: ' + (parts || 'empty') + '. Export first if you are not sure.',
      confirmText: 'Replace',
      danger: true
    });
    if (!ok) return;

    const res = Store.importAll(obj);
    if (res.ok) UI.toast('Backup restored', { tone: 'success' });
    else UI.toast(res.error, { tone: 'danger', ms: 6000 });
    refresh();
  }

  /* ---------- cards ---------- */
  function backupCard(refresh) {
    const s = Store.backupStatus();
    const lines = [];

    if (!s.lastExportAt) {
      lines.push(s.hasUnbackedChanges
        ? { text: 'You have data but no backup yet.', warn: true }
        : { text: 'No data to back up yet.', warn: false });
    } else {
      lines.push({ text: 'Last backup: ' + fmt(s.lastExportAt) + ' (' + agoText(s.daysSince) + ')', warn: false });
      lines.push(s.hasUnbackedChanges
        ? { text: 'Changes since then are not backed up.', warn: s.overdue }
        : { text: 'Everything is backed up.', warn: false });
    }

    const fileInput = h('input', {
      type: 'file',
      accept: '.json,application/json,text/plain',
      style: 'display:none',
      onChange: (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) handleFile(file, refresh);
      }
    });

    return UI.card({ title: 'Backup' },
      h('div', { class: 'stack' },
        lines.map((l) => h('p', { class: l.warn ? '' : 'muted', style: l.warn ? 'color:var(--warn)' : null, text: l.text })),
        h('div', { class: 'btn-group' },
          UI.button('Export backup', { variant: 'primary', onClick: () => doExport(refresh) }),
          UI.button('Import backup', { onClick: () => fileInput.click() })),
        h('p', { class: 'muted', text: 'Your data lives only on this device. Export a backup about once a week. Import replaces everything on this device.' }),
        fileInput));
  }

  function dataCard() {
    const data = Store.exportAll().payload.data;
    const names = Object.keys(data).sort();
    const rows = names.map((n) => h('div', { class: 'list-row' },
      h('span', { text: n }),
      h('span', { class: 'chev', text: Array.isArray(data[n]) ? data[n].length + ' records' : 'settings' })));

    const persist = h('p', { class: 'muted', text: 'Checking storage protection...' });
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted()
        .then((p) => { persist.textContent = p ? 'Protected storage: on' : 'Protected storage: not granted. Export backups regularly.'; })
        .catch(() => { persist.textContent = 'Protected storage: unknown'; });
    } else {
      persist.textContent = 'Protected storage: not supported here';
    }

    return UI.card({ title: 'Data on this device' },
      names.length ? h('div', { class: 'list' }, rows) : h('p', { class: 'muted', text: 'No data saved yet.' }),
      h('div', { style: 'height:10px' }),
      persist);
  }

  function aboutCard() {
    return UI.card({ title: 'About' },
      h('p', { class: 'muted', text: 'LifeOS | data schema v' + Store.SCHEMA_VERSION + ' | ' + Store.TIMEZONE + ' | ' + Store.CURRENCY }));
  }

  /* ---------- screen ---------- */
  function render(root) {
    const refresh = () => { root.replaceChildren(); render(root); };

    root.append(UI.pageHeader('Settings', 'Backup and data'));

    if (Store.isReadOnly()) {
      root.append(
        UI.card({ title: 'Read-only mode' },
          h('p', { style: 'color:var(--warn)', text: 'LifeOS found data it cannot safely change, so saving is switched off. Export a backup if you can, then ask for help.' })),
        h('div', { style: 'height:12px' }));
    }

    root.append(
      backupCard(refresh),
      h('div', { style: 'height:12px' }),
      dataCard(),
      h('div', { style: 'height:12px' }),
      aboutCard(),
      h('div', { style: 'height:12px' }),
      UI.button('Back to More', { onClick: () => { location.hash = '#/more'; } }));
  }

  return { render };
})();