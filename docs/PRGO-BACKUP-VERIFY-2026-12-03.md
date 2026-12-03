# PR GO — verificación cruzada del respaldo (03/12/2026)

Sigue a la guía de preparación y la reconciliación de Gimnasios. Solo interfaz y verificación local, sin despliegue a producción, escrituras en Supabase ni aumento de permisos.

- El JSON puede guardarse desde el inventario ya consultado sin repetir la solicitud. Su manifiesto se coteja con los identificadores, slots, claves de Storage y revisiones de los 67 registros, reverso y planes incluidos.
- El recibo nuevo v2 contiene SHA-256 del inventario de originales más SHA-256 individual. No incorpora coordenadas, URLs firmadas ni credenciales. Los v1 conservan lectura y comprobación de PNG sin certificar la coincidencia con la revisión del JSON.
- No se declara completa una copia con faltantes, fallos, revisión distinta o PNG que no coincidan. La descarga cancela lotes individuales que superan 20 MiB incluso si no hay Content-Length. No hay cambios a API, Storage ni restauración automática.
- 6/6 pruebas Node. Chromium 390 y 1280 px: se probó el panel con el esquema real proyectado de Staging, 67 registros y cero originales, más respuestas de Storage y selector de carpeta simulados para dos PNG de prueba solo en memoria. Se verificaron guardado del JSON del mismo corte, detección de respaldo parcial y comprobación local completa en fixture. No demuestra un roundtrip autenticado ni una restauración.
- Sigue pendiente el primer original oficial real, su descarga y comprobación desde una sesión administrativa en un origen permitido. No se cargaron PNG sintéticos ni se tocaron borradores en Staging. Para revertir la interfaz basta volver al despliegue web anterior; no hay migraciones de datos.
