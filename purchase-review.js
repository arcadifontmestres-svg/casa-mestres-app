'use strict';
const crypto = require('crypto');
const fail = (message, statusCode = 409) => { throw Object.assign(new Error(message), { statusCode }); };
const isProposal = order => Boolean(order && (order.source === 'PREVISIO_PRODUCTES' || String(order.code || '').startsWith('GS-COMP-PROP-') || order.reviewHistory?.length));
const revision = order => crypto.createHash('sha256').update(JSON.stringify(order)).digest('hex');
const pending = order => ['Pendent autorització Direcció', 'Preparada'].includes(order.status);

function findProposal(data, context, id) {
  if (!context.companyId || !context.centreId) fail('Selecciona l’empresa i el centre de treball de la proposta.', 400);
  const centre = (data.restaurants || []).find(x => x.id === context.centreId && x.organizationId === context.companyId);
  if (!centre) fail('Centre de treball no vàlid.', 404);
  const order = (data.purchaseOrders || []).find(x => x.id === id && isProposal(x)
    && (x.companyId || 'company_casa_mestres') === context.companyId
    && (x.centreId || 'restaurant_casa_mestres') === context.centreId);
  if (!order) fail('Proposta no trobada en aquest centre.', 404);
  return order;
}

function review(data, context, input, access) {
  if (!['save', 'authorize', 'reject'].includes(input.action)) fail('Acció no vàlida.', 400);
  if (input.action !== 'save' && !access.unlocked) fail('Desbloqueja Direcció per autoritzar o rebutjar la proposta.', 403);
  const order = findProposal(data, context, input.id);
  if (input.revision !== revision(order)) fail('La proposta ha canviat. Tanca-la i torna-la a obrir abans de continuar.');
  if (!pending(order)) fail('Aquesta proposta ja té una decisió registrada i no es pot modificar.');
  if (!Array.isArray(order.lines) || !order.lines.length) fail('La proposta no conserva les línies originals. Cal recuperar-les abans d’autoritzar-la.');
  const fields = input.fields || {};
  if (!Array.isArray(fields.quantities) || fields.quantities.length !== order.lines.length) fail('Falten productes de la proposta.', 400);
  const quantities = fields.quantities.map(value => {
    const q = Number(value);
    if (!Number.isFinite(q) || q <= 0) fail('Totes les quantitats han de ser superiors a zero.', 400);
    return q;
  });
  const lines = order.lines.map((line, i) => {
    if (!line || typeof line !== 'object' || !line.productName || !line.unit) fail('Hi ha una línia incompleta a la proposta.', 400);
    return { ...line, qty: quantities[i] };
  });
  const now = new Date().toISOString(), previousStatus = order.status;
  const status = input.action === 'authorize' ? 'Autoritzada' : input.action === 'reject' ? 'Rebutjada' : 'Pendent autorització Direcció';
  const reason = String(input.reason || '').trim().slice(0, 2000);
  if (input.action === 'reject' && !reason) fail('Indica el motiu del rebuig.', 400);
  Object.assign(order, {
    lines, supplier: String(fields.supplier || '').trim().slice(0, 500),
    responsible: String(fields.responsible || '').trim().slice(0, 200),
    notes: String(fields.notes || '').trim().slice(0, 20000), status, updatedAt: now,
    reviewHistory: [...(order.reviewHistory || []), { at: now, actor: access.actor, action: input.action, previousStatus, status, reason }]
  });
  if (input.action === 'authorize') { order.authorizedAt = now; order.authorizedBy = access.actor; }
  if (input.action === 'reject') { order.rejectedAt = now; order.rejectedBy = access.actor; order.rejectionReason = reason; }
  return order;
}

// Whole-state saves (including an old browser tab) must not overwrite review decisions or turn arrays into text.
function protectState(current, incoming) {
  const before = current.purchaseOrders || [], after = incoming.purchaseOrders || [];
  for (const saved of before.filter(isProposal)) {
    const matches = after.filter(x => x.id === saved.id);
    if (matches.length !== 1 || revision(matches[0]) !== revision(saved)) fail('Les propostes de compra es revisen des de «Revisar / Autoritzar». Actualitza la pantalla per conservar els darrers canvis.');
  }
  for (const added of after.filter(x => isProposal(x) && !before.some(y => y.id === x.id))) {
    if (added.status !== 'Pendent autorització Direcció' || added.reviewHistory?.length || added.authorizedAt || added.authorizedBy || added.rejectedAt || added.rejectedBy) fail('Una proposta nova ha de quedar pendent de Direcció.', 403);
  }
}
module.exports = { isProposal, revision, findProposal, review, protectState };
