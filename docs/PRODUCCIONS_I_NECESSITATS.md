# Produccions i necessitats

1. Selecciona l’empresa i un **centre de treball concret** al selector superior.
2. A **Cuina → Produccions → Programar producció**, o a **Necessitats → Crear necessitat des d’una recepta**, busca pel codi o nom i selecciona el plat o base del desplegable.
3. Es proposa **×1 · Recepta completa**, amb la quantitat de la fitxa. Pots triar **×2**, **×3** o escriure una quantitat concreta. Els ingredients i l’envasat es carreguen automàticament; no s’han de tornar a escriure. La data es proposa per avui i el responsable pot quedar com Cuina.
3. La recepta ha de tenir racions o rendiment informats. Els ingredients i les bases de cuina es calculen proporcionalment a la quantitat programada.
4. En guardar es creen la producció, el lot, el registre de producció APPCC, la traçabilitat i les necessitats d’ingredients. Pots imprimir la fitxa i l’etiqueta.
5. A **Llista de necessitats**, consulta la previsió, l’estoc, les quantitats ja demanades i la necessitat neta.
6. **Tancar previsió / Generar proposta de compra** consolida les necessitats i prepara una proposta pendent d’autorització de Direcció. No envia cap comanda a un proveïdor ni modifica l’estoc. Si tot està cobert, no crea una proposta buida.

La vista de tot el grup serveix per consultar. Per programar produccions o consolidar necessitats, cal escollir el centre que les necessita. Les receptes sense ingredients no generen necessitats: cal completar la fitxa culinària.

Les comandes de compra manuals o assistides poden tenir les línies en text. Es conserven i no bloquegen la llista de necessitats, però les seves quantitats no es poden descomptar automàticament de «Ja demanat». La pantalla, la confirmació i les notes de la proposta avisen que cal revisar aquestes comandes a Compres abans d’autoritzar una nova compra. Les línies estructurades continuen restant-se amb les seves unitats.

## Fitxes i etiquetes

- La quantitat de producció mostra la unitat de la recepta (L, kg o racions). El rendiment de referència és la quantitat que s’obté amb la recepta completa. Si falta o contradiu el rang mínim/màxim, cal completar la fitxa original una sola vegada amb el botó **Completar / editar la fitxa original**. No es demana introduir-lo en cada producció.
- La quantitat per envàs es llegeix del format de la base quan és inequívoc. Per exemple, 20 L en bosses de 0,5 L donen 40 etiquetes. Si sobra una fracció, l’última etiqueta indica el contingut real d’aquell envàs. Per canviar l’envasat, edita la fitxa original.
- **Fitxa** i **Etiquetes** obren una vista prèvia amb el botó **Imprimir**. Les etiquetes fan **88 × 50 mm**, amb **10 per full A4 (2 columnes × 5 files)**. La graella queda centrada, sense separació, amb marges laterals de 17 mm i superior/inferior de 23,5 mm. Cal imprimir al 100%, sense ajustar a pàgina ni capçaleres/peus del navegador, i comprovar l’alineació amb els adhesius físics. Un últim full incomplet conserva les mateixes posicions. No és un format de rotlle tèrmic.
- Una producció antiga sense ingredients mostra un avís. Amb **Revisar producció**, es recalcula amb la recepta actual i es conserven el lot i una còpia de la versió anterior. Les necessitats pendents i els registres vinculats s’actualitzen sense duplicar-los. Si les necessitats ja s’han consolidat, el recàlcul queda bloquejat.
- La fitxa mostra els ingredients sense quantitat com a pendents i els SCP com a segons necessitat; aquests no generen una quantitat de compra inventada. Les produccions noves han de tenir algun ingredient calculable.
- L’envasat, la conservació, el procés i la vida útil es copien de la fitxa a la producció en guardar. Reimprimir no recalcula amb una recepta posterior ni valida la vida útil introduïda.

## Comprovació

- `npm test` inclou una prova del mòdul amb el nucli real de l’aplicació.
- `npm run test:production-ui` comprova els botons en Chromium, el guardat, la recàrrega, l’escalat amb bases, els errors de guardat i reintents, l’aïllament entre centres i empreses i la proposta de compra. Requereix Playwright; es poden indicar `PLAYWRIGHT_PATH` i `CHROME_PATH`.
- Les proves utilitzen dades fictícies locals.
