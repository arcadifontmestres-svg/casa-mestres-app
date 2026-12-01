(function () {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const collator = new Intl.Collator('ca', { numeric: true, sensitivity: 'base' });
  const mounted = new WeakSet();
  const views = new WeakMap();
  // Read the displayed table, rather than rebuilding an unfiltered list from storage.
  window.ArcadiTableSelection = {
    snapshot(table = document.querySelector('#view .tableWrap table')) {
      return views.get(table)?.snapshot() || null;
    }
  };
  function mount(table) {
    if (mounted.has(table) || !table.tHead || table.tHead.rows.length !== 1 || !table.tBodies.length) return;
    // Interactive matrices (permissions, schedules, order quantities) keep their own controls.
    if (table.querySelector('tbody input, tbody select, tbody textarea') || table.closest('[data-no-table-tools]')) return;
    const heads = [...table.tHead.rows[0].cells].map(c => c.textContent.trim());
    const cols = heads.map((name, index) => ({ name, index })).filter(c => c.name);
    if (cols.length < 2) return;
    mounted.add(table);
    let context = {};
    try { context = JSON.parse(localStorage.getItem('arcadi_work_context_v1') || '{}'); } catch {}
    const key = 'arcadi_table_v1:' + [context.companyId, context.centreId, location.hash, heads.join('|')].join(':');
    let state = { hidden: [], filters: {}, query: '', sort: '', descending: false };
    try { Object.assign(state, JSON.parse(localStorage.getItem(key) || '{}')); } catch {}
    if (!Array.isArray(state.hidden)) state.hidden = [];
    if (!state.filters || typeof state.filters !== 'object') state.filters = {};
    const body = table.tBodies[0];
    const rows = [...body.rows].filter(row => row.cells.length === heads.length).map((row, index) => ({ row, index, values: [...row.cells].map(c => c.textContent.trim()) }));
    const selected = new Set();
    for (const item of rows) {
      const action = [...item.row.querySelectorAll('[onclick]')].map(el => el.getAttribute('onclick')).find(value => /^openForm\('(products|bases|dishes|saleItems|documents)'\s*,/.test(value));
      const match = action?.match(/^openForm\('(products|bases|dishes|saleItems|documents)'\s*,\s*'([^']+)'\)/);
      const production = [...item.row.querySelectorAll('[onclick]')].map(el=>el.getAttribute('onclick')).map(value=>value.match(/^ProductionNeeds\.openRegister\('([^']+)'\)/)).find(Boolean);
      if (!match && !production) continue;
      item.record = production ? {type:'productionRecords',id:production[1]} : {type:match[1],id:match[2]};
      const box = document.createElement('input');
      box.type = 'checkbox';box.dataset.recordSelect = '';
      box.setAttribute('aria-label', 'Seleccionar ' + item.values.filter(Boolean).slice(0,3).join(' · '));
      box.style.marginRight = '10px';
      box.onchange = () => { box.checked ? selected.add(item) : selected.delete(item); updateSelection(); };
      item.row.cells[0].prepend(box);item.box = box;
    }
    const panel = document.createElement('div');
    panel.className = 'tableTools';
    const options = index => [...new Set(rows.map(r => r.values[index]).filter(Boolean))].sort(collator.compare);
    const select = index => `<select data-filter="${index}" aria-label="Filtrar ${esc(heads[index])}"><option value="">Tots</option>${options(index).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`;
    const primary = cols.find(c => /família|categoria|grup/i.test(c.name));
    panel.innerHTML = `<div class="tableToolsMain"><label>Cercar<input type="search" data-query placeholder="Nom, codi o producte…"></label>${primary ? `<label>${esc(primary.name)}${select(primary.index)}</label>` : ''}<label>Ordenar per<select data-sort><option value="">Ordre original</option>${cols.map(c => `<option value="${c.index}">${esc(c.name)}</option>`).join('')}</select></label><button type="button" class="btn secondary" data-direction>Ascendent</button><button type="button" class="btn secondary" data-reset>Netejar filtres</button><span data-count role="status"></span></div><details><summary>Columnes i filtres</summary><div class="tableToolsColumns">${cols.map(c => `<div><label><input type="checkbox" data-column="${c.index}"> ${esc(c.name)}</label>${c === primary ? '' : select(c.index)}</div>`).join('')}</div></details>`;
    table.parentElement.insertBefore(panel, table);
    let selectionBar;
    if (rows.some(item => item.record)) {
      selectionBar = document.createElement('div');selectionBar.className = 'toolbar';
      selectionBar.innerHTML = '<label><input type="checkbox" data-select-visible> Seleccionar visibles</label> <button type="button" class="btn secondary" data-clear-selection>Desmarcar tots</button> <span data-selection-count role="status"></span>';
      if(rows.some(item=>item.record?.type==='productionRecords')){
        selectionBar.querySelector('[data-select-visible]').parentElement.lastChild.textContent=' Seleccionar totes les visibles';
        const print=document.createElement('button');print.type='button';print.className='btn';print.dataset.printProductions='';print.textContent='Imprimir fitxes seleccionades';print.disabled=true;
        print.onclick=()=>window.ProductionNeeds.printSelectedProductions(window.ArcadiTableSelection.snapshot(table)?.records.filter(x=>x.type==='productionRecords').map(x=>x.id)||[]);
        selectionBar.append(print);
      }
      panel.append(selectionBar);
      selectionBar.querySelector('[data-select-visible]').onchange = event => {
        rows.filter(item => item.box && !item.row.hidden).forEach(item => {item.box.checked = event.target.checked;event.target.checked ? selected.add(item) : selected.delete(item);});updateSelection();
      };
      selectionBar.querySelector('[data-clear-selection]').onclick = () => {selected.clear();rows.forEach(item => {if(item.box)item.box.checked=false;});updateSelection();};
    }
    function updateSelection() {
      if (!selectionBar) return;
      const visible = rows.filter(item => item.box && !item.row.hidden), count = visible.filter(item => selected.has(item)).length;
      const all = selectionBar.querySelector('[data-select-visible]');all.checked=visible.length>0&&count===visible.length;all.indeterminate=count>0&&count<visible.length;
      const print=selectionBar.querySelector('[data-print-productions]');if(print)print.disabled=selected.size===0;
      const hidden = [...selected].filter(item => item.row.hidden).length;
      selectionBar.querySelector('[data-selection-count]').textContent = selected.size ? `${selected.size} seleccionats${hidden ? ` (${hidden} fora del filtre)` : ''}` : print ? 'Selecciona les fitxes que vols imprimir' : 'Sense selecció: s’imprimeixen els visibles';
    }
    views.set(table, {snapshot() {
      const picked = [...body.rows].map(row => rows.find(item => item.row === row)).filter(item => item && (selected.size ? selected.has(item) : !item.row.hidden));
      const columns = cols.filter(c => !state.hidden.includes(c.index));
      return {selected: selected.size, records:picked.filter(item=>item.record).map(item=>item.record),
        html:'<table><thead><tr>'+columns.map(c=>'<th>'+esc(c.name)+'</th>').join('')+'</tr></thead><tbody>'+picked.map(item=>'<tr>'+columns.map(c=>'<td>'+esc(item.values[c.index])+'</td>').join('')+'</tr>').join('')+'</tbody></table>'};
    }});
    const sync = () => {
      panel.querySelector('[data-query]').value = state.query;
      panel.querySelector('[data-sort]').value = state.sort;
      panel.querySelectorAll('[data-column]').forEach(el => el.checked = !state.hidden.includes(Number(el.dataset.column)));
      panel.querySelectorAll('[data-filter]').forEach(el => {
        const value = state.filters[el.dataset.filter] || '';
        el.value = value;
        if (el.value !== value) delete state.filters[el.dataset.filter];
      });
    };
    function apply() {
      const query = norm(state.query).trim();
      let count = 0;
      for (const { row, values } of rows) {
        row.hidden = !(norm(values.join(' ')).includes(query) && Object.entries(state.filters).every(([i, v]) => !v || values[i] === v));
        if (!row.hidden) count++;
      }
      for (const row of [table.tHead.rows[0], ...body.rows]) {
        if (row.cells.length !== heads.length) continue;
        [...row.cells].forEach((cell, index) => cell.hidden = state.hidden.includes(index));
      }
      const sorted = [...rows].sort((a, b) => {
        if (state.sort === '') return a.index - b.index;
        const av = a.values[Number(state.sort)] || '', bv = b.values[Number(state.sort)] || '';
        const decimal = v => /^-?\d+(?:[.,]\d+)?\s*(?:€|%)?$/.test(v) ? Number(v.replace(/[€%\s]/g, '').replace(',', '.')) : null;
        const an = decimal(av), bn = decimal(bv);
        const cmp = an != null && bn != null ? an - bn : collator.compare(av, bv);
        return (state.descending ? -cmp : cmp) || a.index - b.index;
      });
      // Reorder the original nodes so row actions retain their handlers.
      sorted.forEach(({row}, index) => { if (body.children[index] !== row) body.insertBefore(row, body.children[index] || null); });
      panel.querySelector('[data-count]').textContent = `${count} de ${rows.length}`;
      panel.querySelector('[data-direction]').textContent = state.descending ? 'Descendent ↓' : 'Ascendent ↑';
      updateSelection();
      try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
    }
    panel.querySelector('[data-query]').oninput = event => { state.query = event.target.value; apply(); };
    panel.querySelector('[data-sort]').onchange = event => { state.sort = event.target.value; apply(); };
    panel.querySelector('[data-direction]').onclick = () => { state.descending = !state.descending; apply(); };
    panel.querySelector('[data-reset]').onclick = () => { state.query = ''; state.filters = {}; state.sort = ''; state.descending = false; sync(); apply(); };
    panel.querySelectorAll('[data-filter]').forEach(el => el.onchange = () => { state.filters[el.dataset.filter] = el.value; apply(); });
    panel.querySelectorAll('[data-column]').forEach(el => el.onchange = () => {
      const index = Number(el.dataset.column);
      if (!el.checked && cols.filter(c => !state.hidden.includes(c.index)).length === 1) { el.checked = true; return; }
      state.hidden = state.hidden.filter(i => i !== index);
      if (!el.checked) state.hidden.push(index);
      apply();
    });
    sync(); apply();
  }
  function start() {
    const view = document.getElementById('view');
    if (!view) return;
    const refresh = () => view.querySelectorAll('.tableWrap table').forEach(mount);
    new MutationObserver(refresh).observe(view, { childList: true, subtree: true });
    refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
