# Pruebas y puertas de validación

Ejecutar: `node --test shared/pr-move-connect/shadow.test.mjs`.

9/9 pruebas sintéticas ejecutadas el 4/12/2026: activación fixture sin producción, no acreditar, rechazar propietario de payload y coordenadas, aislamiento por propietario, límites de datos, reintento exacto y conflicto, revisión, tombstone y escritura atrasada. In-memory; sin HTTP, autenticar, almacenamiento persistente ni expedir sesiones. No importado por la aplicación.

Siguiente prueba de integración: dos Auth locales/sintéticos, sujetos/roles inventados, callbacks exactos, PKCE S256, controles de emisor, no unir por correo, invalidar consentimiento o membresía y preservar la cuenta móvil. Luego API de recepción y persistencia idempotente en esquema aislado. Antes de conectar Strava/PR MOVE: paridad de resultados shadow (calculados aparte), candidatos cross-source y replay sin acreditar. Las pruebas de GPS, correo, privacidad, recuperación multi-dispositivo y borrado de cuenta necesitan un binario y entorno reales separadamente.
