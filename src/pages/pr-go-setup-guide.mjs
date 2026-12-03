const EXPECTED_ITEMS = new Set(Array.from({length:50}, (_, i) => 'IT-' + String(i + 1).padStart(3, '0')))
const EXPECTED_PRODUCTS = new Set(Array.from({length:17}, (_, i) => 'STORE-2027-' + String(i + 1).padStart(3, '0')))
const hasText = value => typeof value === 'string' && value.trim().length > 0

function expectedRows(rows, kind, ids) {
  if (rows.length !== ids.size) return false
  const seen = new Set()
  for (const row of rows) {
    if (row?.kind !== kind || !ids.has(row.id) || seen.has(row.id) ||
      row.entry?.id !== row.id || row.entry?.status !== 'draft') return false
    seen.add(row.id)
  }
  return true
}

export function preparationGuide(catalog) {
  const known = Array.isArray(catalog?.rows)
  const rows = known ? catalog.rows : []
  const items = rows.filter(row => row?.kind === 'item')
  const products = rows.filter(row => row?.kind === 'product')
  const validItems = known && expectedRows(items, 'item', EXPECTED_ITEMS) && catalog.back?.id === 'PR-ITEMS-BACK'
  const validProducts = known && expectedRows(products, 'product', EXPECTED_PRODUCTS)
  const validCatalog = validItems && validProducts && rows.length === EXPECTED_ITEMS.size + EXPECTED_PRODUCTS.size
  const count = (valid, input, predicate) => valid ? input.filter(row => predicate(row.entry)).length : null
  const art = count(validItems, items, e => hasText(e.imageKey))
  const reverse = validItems ? Number(hasText(catalog.back.imageKey)) : null
  const refs = count(validItems, items, e => !!e.location && Number.isFinite(e.location.lat) &&
    Number.isFinite(e.location.lon) && Math.abs(e.location.lat) <= 90 && Math.abs(e.location.lon) <= 180 &&
    e.locationSafetyConfirmed === true && hasText(e.referenceImageKey) && hasText(e.hint))
  const prizes = count(validProducts, products, e => hasText(e.imageKey) &&
    Number.isSafeInteger(e.stock) && e.stock > 0 && Number.isSafeInteger(e.costUyu) && e.costUyu >= 0)
  const steps = [
    {id:'connection', title:'Comprobar sesión, catálogo y archivos', detail:'Desde Conexión, ejecutá la comprobación en tu sesión de administrador. Los indicadores de abajo se refieren a fichas, no a publicaciones.', value:null, total:null},
    {id:'items', title:'Cargar los diseños de GoDex', detail:'Usá IT-001.png a IT-050.png y PR-ITEMS-BACK.png. PNG de hasta 20 MiB. Probá primero con un diseño oficial.', value:art === null ? null : art + reverse, total:51},
    {id:'planning', title:'Preparar los lugares de aparición', detail:'Registrá un punto autorizado, confirmalo por separado, cargá la foto de referencia y escribí una pista. Revisá la ventana si la rareza lo requiere.', value:refs, total:50},
    {id:'store', title:'Completar premios y stock', detail:'Usá STORE-2027-001.png a STORE-2027-017.png. Confirmá stock, coste real, talles y entrega. El stock previsto todavía no se reserva en el juego.', value:prizes, total:17},
    {id:'backup', title:'Descargar y verificar un respaldo', detail:'Verificá los originales y el recibo SHA-256. El JSON de preparación no respalda salidas, saldos ni todos los objetos de Storage.', value:null, total:null},
  ]
  return { known, validCatalog, steps, next: !validCatalog ? 'connection' :
    (steps.find(step => step.total !== null && step.value < step.total)?.id ?? 'backup') }
}
