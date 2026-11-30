(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PublishedCatalog = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  function inContext(item, context) {
    const company = item.companyId || 'company_casa_mestres';
    if (company !== context.companyId) return false;
    if (!context.centreId || ['COMPANY', 'CORPORATE'].includes(item.scope)) return true;
    const centre = item.centreId || (company === 'company_casa_mestres' ? 'restaurant_casa_mestres' : '');
    return centre === context.centreId || (item.centreIds || []).includes(context.centreId);
  }
  function priceOf(item, type) {
    const value = type === 'products' ? item.sale ?? item.pvp : type === 'dishes' ? item.sale : item.price;
    if (value == null || String(value).trim() === '') return null;
    const price = Number(String(value).replace(',', '.'));
    return Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : null;
  }
  function build(state, context, now = new Date().toISOString()) {
    if (!context.companyId) throw new Error('Selecciona una empresa abans d’exportar.');
    const company = (state.organizations || []).find(x => x.id === context.companyId);
    const result = {
      kind: 'ARCADI_PUBLISHED_TPV_CATALOG', version: 1, createdAt: now,
      sourceCompany: { id: context.companyId, name: company?.name || context.companyId },
      sourceCentreId: context.centreId || '', publishedOnly: true,
      organizations: [{ id: context.companyId, name: company?.name || context.companyId }],
      products: [], dishes: [], saleItems: []
    };
    const invalid = [];
    for (const type of ['products', 'dishes', 'saleItems']) {
      const seen = new Set();
      for (const item of state[type] || []) {
        if (!inContext(item, context) || item.onMenu !== true || item.active === false) continue;
        const price = priceOf(item, type);
        if (typeof item.id !== 'string' || !item.id.trim() || !String(item.name || '').trim() || price == null) {
          invalid.push(String(item.name || item.code || 'Article sense nom'));
          continue;
        }
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        const row = {
          id: item.id, companyId: item.companyId || 'company_casa_mestres',
          name: String(item.name).trim(), code: String(item.code || ''),
          family: String(item.family || item.cat || item.category || 'Sense família'),
          sale: price, onMenu: true, active: true
        };
        if (type === 'saleItems') row.price = price;
        if (type === 'dishes') row.cat = row.family;
        result[type].push(row);
      }
    }
    if (invalid.length) throw new Error('Revisa el nom, el codi intern o el PVP dels articles publicats: ' + invalid.join(', '));
    if (!result.products.length && !result.dishes.length && !result.saleItems.length) {
      throw new Error('No hi ha articles publicats en aquesta empresa i centre. Activa «Publicar» a les fitxes i desa els canvis.');
    }
    return result;
  }
  return { build, inContext, priceOf };
});
