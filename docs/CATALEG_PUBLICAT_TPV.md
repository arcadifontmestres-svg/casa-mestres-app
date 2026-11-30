# Catàleg publicat de Casa Mestres → TPV

## Llistats

Els llistats de dades del BACK tenen cerca, filtre per família/categoria quan aquesta columna existeix, ordenació ascendent/descendent i «Columnes i filtres». Des d’aquest desplegable es poden mostrar/amagar columnes i combinar filtres exactes de diverses columnes. Les preferències es recorden en aquest navegador per empresa, centre i llistat. «Netejar filtres» restableix la cerca i l’ordre; les columnes es poden tornar a marcar al desplegable.

No s’apliquen aquests controls a matrius editables d’horaris, permisos o quantitats. Els filtres només afecten la visualització; no alteren dades ni l’exportació del catàleg. «Imprimir esborrany» conserva el seu funcionament anterior de llistat complet.

## Publicar

- **Plats:** Cuina → Receptari / Fitxes → Obrir. Indica el PVP amb IVA, selecciona «Publicar a la carta / catàleg TPV: Sí» i desa. Les zones continuen controlant el FRONT de Casa Mestres.
- **Begudes/articles de venda:** activa «A la carta / Front Office» a la fitxa i desa el preu base.
- **Productes de magatzem venuts directament:** a la fitxa, apartat «Venda opcional», activa la publicació i indica el PVP amb IVA. El preu de compra es conserva separat. Els ingredients no s’han de publicar per fer escandalls.
- Per retirar un article de la pròxima exportació, marca «No» i desa. No es modifica automàticament el TPV independent.

## Exportar i importar

1. Selecciona l’empresa i, si correspon, el centre.
2. Prem **Exportar publicats al TPV**, disponible a Magatzem, Begudes/articles, Receptari i Còpies de seguretat.
3. Es descarrega `ARCADI_PUBLICATS_TPV_<empresa>_<data>.json`. Es llegeixen les dades desades al servidor en aquell moment; no s’exporten edicions de formularis sense desar.
4. Al BACK del **Grup Tràfec TPV**, obre la importació JSON del catàleg de productes, escull el fitxer, l’empresa d’origen i els articles. Després distribueix-los als grups/famílies de pantalla i publica el TPV.

El fitxer conté només articles actius amb `onMenu: true`: `products`, `dishes` i `saleItems`, amb identificador estable, empresa, nom, codi, família i PVP. No utilitza el preu de compra com a preu de venda. Si falta el PVP d’un article publicat, informa del problema abans de descarregar; un preu explícit de 0 és vàlid.

El contracte coincideix amb l’importador actual del TPV (identitat: empresa + tipus + id). Aquest importador incorpora articles nous i evita duplicats; no actualitza automàticament els PVP dels que ja existeixen ni elimina els despublicats. Les imatges, receptes i formats no formen part d’aquest intercanvi de botons. No es creen vendes, tiquets ni moviments d’estoc.

L’exportació completa ARCADI entre empreses continua separada, amb el seu format i funció originals.

## Verificació

`npm run check` i `npm run test:catalog`. La prova del navegador és `node tests/catalog-ui.test.cjs` amb Playwright instal·lat; admet `PLAYWRIGHT_PATH` i `CHROME_PATH`. Utilitza una aplicació local amb dades fictícies i prova filtres, ordenació, persistència de columnes, formularis, validació, publicació, selector de famílies i descàrrega real del JSON.
