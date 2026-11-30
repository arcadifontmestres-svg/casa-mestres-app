const assert = require('node:assert/strict');
const { build } = require('../public/js/published-catalog.js');
const context = { companyId: 'casa', centreId: 'one' };
const article = (id, extra = {}) => ({ id, name: id, companyId: 'casa', scope: 'COMPANY', onMenu: true, sale: 12, ...extra });
const state = {
  organizations: [{ id: 'casa', name: 'Casa', taxId: 'private' }, { id: 'other', name: 'Other' }],
  products: [article('sell', { price: 2, stock: 400, supplierId: 'private', notes: 'private', family: 'Begudes' }), article('hidden', { onMenu: false }), article('inactive', { active: false }), article('other-company', { companyId: 'other' })],
  dishes: [article('dish', { cat: 'Entrants', ingredients: [{ productId: 'hidden' }] }), article('other-centre', { scope: 'CENTRE', centreId: 'two' }), article('shared-centre', { scope: 'CENTRE', centreId: 'two', centreIds: ['one'] })],
  saleItems: [article('drink', { price: 3.3, sale: 99 })],
  employees: [{ name: 'private' }], invoices: ['private']
};
const before = JSON.stringify(state), result = build(state, context, '2026-11-30');
assert.equal(JSON.stringify(state), before);
assert.deepEqual(result.products.map(x => x.id), ['sell']);
assert.deepEqual(result.dishes.map(x => x.id), ['dish', 'shared-centre']);
assert.equal(result.products[0].sale, 12);
assert.equal(result.saleItems[0].sale, 3.3);
assert.equal(result.dishes[0].family, 'Entrants');
assert.equal(JSON.stringify(result).includes('private'), false);
assert.equal('ingredients' in result.dishes[0], false);
assert.equal('price' in result.products[0], false);
assert.deepEqual(result.organizations, [{ id: 'casa', name: 'Casa' }]);
assert.equal(build(state, { companyId: 'casa' }).dishes.length, 3);
assert.equal(build(state, { companyId: 'other' }).products[0].id, 'other-company');
assert.throws(() => build(state, { companyId: 'missing' }), /No hi ha articles publicats/);
assert.throws(() => build({ products: [article('no-sale', { sale: undefined, price: 8 })] }, context), /PVP/);
assert.throws(() => build({ dishes: [article('negative', { sale: -1 })] }, context), /PVP/);
assert.throws(() => build({ products: [article('empty', { sale: '' })] }, context), /PVP/);
assert.equal(build({ products: [article('free', { sale: 0 })] }, context).products[0].sale, 0);
assert.equal(build({ products: [article('pvp', { sale: undefined, pvp: '3,50' })] }, context).products[0].sale, 3.5);
const legacy = build({ dishes: [{ id: 'legacy', name: 'Legacy', sale: 5, onMenu: true }] }, { companyId: 'company_casa_mestres', centreId: 'restaurant_casa_mestres' });
assert.equal(legacy.dishes[0].companyId, 'company_casa_mestres');
// Current TPV importer consumes these top-level arrays and identities, not the ERP transfer wrapper.
const imported = [];
for (const [key, type] of [['dishes','dish'], ['products','product'], ['saleItems','sale']]) {
  for (const x of result[key]) imported.push({ sourceType: type, sourceId: x.id, companyId: x.companyId, name: x.name, family: x.family || x.cat, price: type === 'product' ? Number(x.sale ?? x.pvp ?? 0) : Number(x.sale ?? x.price ?? 0) });
}
assert.equal(imported.length, 4);
assert.equal(imported.find(x => x.sourceId === 'drink').price, 3.3);
assert.deepEqual(build(state, context).products.map(x=>x.id), result.products.map(x=>x.id));
console.log('Published catalogue: prices, publication, context isolation, privacy and TPV shape OK');
