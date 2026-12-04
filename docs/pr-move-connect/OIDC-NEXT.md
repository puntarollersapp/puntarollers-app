# Inicio directo con identidad Punta Rollers: prueba previa al desarrollo
**Preparado, no habilitado.** El primer piloto mantiene cuenta PR MOVE propia y vinculación explícita. Los dos proyectos Auth de producción no participan en esta prueba.

## Propuesta de inicio directo
1. El usuario toca «Continuar con Punta Rollers» en PR MOVE. En una futura build, PR MOVE inicia su propio OAuth con PKCE hacia Supabase PR MOVE, proveedor `custom:punta-rollers`, y abre el navegador del sistema. La app conserva su verificador local, sin pasar la contraseña/documento al cliente ni usar WebView.
2. Supabase PR MOVE actúa como cliente del emisor OIDC de Punta Rollers. Usa discovery/JWKS del emisor esperado, segundo intercambio de código con PKCE, retorno **HTTPS exacto** al callback Auth de PR MOVE. Primer ensayo: solo `openid`, `email_optional=true`, sin entregar email a ese proveedor y sin scopes de actividades o Tesorería. No usar el JWT de Punta Rollers como sesión PR MOVE. Las credenciales del cliente se guardan exclusivamente del lado servidor.
3. El emisor verifica la sesión de Punta Rollers, presenta consentimiento y devuelve el código. El proveedor debe fijar issuer, firma/llave y audiencia, subject, tiempo, nonce si aplica, state, URL y código de un solo uso. La app intercambia únicamente su código local mediante `exchangeCodeForSession` en PR MOVE. Rechazar retornos de otros hosts, cuentas ambiguas o configuración no comprobada. En beta usar dos emisores sintéticos; no tocar claves de producción ni copiar claims privados.
4. PR MOVE verifica la sesión propia del servidor, resuelve `(iss,sub)` y exige exclusividad. Si ya existe un vínculo, debe obtener el mismo UUID de PR MOVE, aunque cambie el email. Si la persona tiene una cuenta independiente sin vincular, pedir ingreso a **esa sesión de PR MOVE** y consentimiento de la identidad escolar para vincular. Si se crea identidad federada nueva, no conceder SCHOOL hasta comprobar la política del servidor, ni permitirle desactivar su único método de entrada. Para tener una cuenta internacional recuperable al salir de la escuela, ofrecer un método independiente PR MOVE, verificado por el titular. Si ya existen dos UUID con historial, detenerse: no fusionar ni migrar automáticamente.

## Dos puertas obligatorias
- **Puerta del proveedor:** Supabase documenta vinculación automática cuando hay correo verificado coincidente. Capturar hechos con los dos emisores sintéticos, empezando sin email. Verificar si se puede anexar el proveedor a un UUID de PR MOVE existente sin crear un segundo usuario (incluido el comportamiento de autoenlace, vinculación manual y de un proveedor custom bajo las versiones instaladas). Si no se demuestra, dejar el inicio directo apagado; no improvisar una contraseña, un `service_role` en la app ni un servidor OAuth propio.
- **Puerta del emisor:** los access tokens emitidos a clientes OAuth de Supabase pueden tener permisos bajo RLS. Verificar aislamiento para filas, Storage y RPC con `client_id`, registro dinámico desactivado, allowlist de redirect exacta y ninguna exposición de tablas privadas o funciones heredadas. Si la separación no se demuestra, no habilitar el emisor en producción; evaluar un broker estándar aislado, manteniendo el login posterior mientras tanto.

## Matriz de aceptación; ejecución pendiente
| Caso sintético | Resultado obligatorio |
|---|---|
| Primer acceso de alumno adulto sin email emitido y reingreso | Se crea o recupera **un** UUID y se emite sesión de PR MOVE; ningún JWT de escuela es sesión móvil |
| Emails iguales en usuarios distintos / cambio de correo | No hay unión implícita; UUID se mantiene para el mismo subject |
| Cuenta FREE existente / dos consentimientos / dos intentos concurrentes | Una vinculación explícita al usuario correcto; no hay sustitución de identidad ni duplicación del historial |
| Callback de app o emisor equivocado, sin verificador, intento expirado o repetido | Rechazo; no queda vínculo parcial |
| Consentimiento revocado, cambio de habilitación posterior y pérdida de afiliación | Revoca SCHOOL y nuevos envíos; preserva historial, inicio independiente, PRO y FOUNDER |
| Usuario menor, no verificable o con regla ambigua | No adquiere SCHOOL ni envía actividades |
| Acceso con token OAuth a tablas, Storage o RPC no relacionados | Denegado; no expone datos escolares |
| App cerrada / browser cancelado / dispositivo compartido | Sin sesión equivocada ni códigos/credenciales en logs; no autoenlazar con último usuario |

**Resultado actual:** no se ejecutó un intercambio OIDC real ni se registró un proveedor. La etapa previa en SQLite no certifica autenticación federada ni permisos de bases reales. [Proveedores custom](https://supabase.com/docs/guides/auth/custom-oauth-providers) · [Vinculación](https://supabase.com/docs/guides/auth/auth-identity-linking) · [Seguridad de tokens OAuth](https://supabase.com/docs/guides/auth/oauth-server/token-security) · [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow).
