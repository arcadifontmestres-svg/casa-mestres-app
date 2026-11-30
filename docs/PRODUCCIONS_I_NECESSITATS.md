# Produccions i necessitats

1. Selecciona l’empresa i un **centre de treball concret** al selector superior.
2. A **Cuina → Produccions → Programar producció**, tria un plat o base, la quantitat, la data i el responsable.
3. La recepta ha de tenir racions o rendiment informats. Els ingredients i les bases de cuina es calculen proporcionalment a la quantitat programada.
4. En guardar es creen la producció, el lot, el registre de producció APPCC, la traçabilitat i les necessitats d’ingredients. Pots imprimir la fitxa i l’etiqueta.
5. A **Llista de necessitats**, consulta la previsió, l’estoc, les quantitats ja demanades i la necessitat neta.
6. **Tancar previsió / Generar proposta de compra** consolida les necessitats i prepara una proposta pendent d’autorització de Direcció. No envia cap comanda a un proveïdor ni modifica l’estoc. Si tot està cobert, no crea una proposta buida.

La vista de tot el grup serveix per consultar. Per programar produccions o consolidar necessitats, cal escollir el centre que les necessita. Les receptes sense ingredients no generen necessitats: cal completar la fitxa culinària.

## Comprovació

- `npm test` inclou una prova del mòdul amb el nucli real de l’aplicació.
- `npm run test:production-ui` comprova els botons en Chromium, el guardat, la recàrrega, l’escalat amb bases, els errors de guardat i reintents, l’aïllament entre centres i empreses i la proposta de compra. Requereix Playwright; es poden indicar `PLAYWRIGHT_PATH` i `CHROME_PATH`.
- Les proves utilitzen dades fictícies locals.
