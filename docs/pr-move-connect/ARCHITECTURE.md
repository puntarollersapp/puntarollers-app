# PR MOVE × Punta Rollers Connect

Decisión para el primer piloto: **PR MOVE inicia su propia sesión y luego autoriza vincular Punta Rollers de forma explícita**. No activar un proveedor que fusione identidades por correo. No requiere un servidor OAuth escrito a mano ni una segunda cuenta escolar.

1. Sesión PR MOVE nativa mediante su Supabase. Migrar auth existente a un flujo de código/PKCE con retorno autorizado y pruebas de confirmación, recuperación y cambio de cuenta.
2. Un backend Connect inicia una transacción de vinculación ligada al usuario PR MOVE autenticado, con expiración y uso único. Abre el navegador del sistema, nunca una WebView con credenciales. El usuario se autentica y consiente en la autoridad escolar.
3. Evaluar el OAuth 2.1/OIDC estándar de Supabase como emisor de Punta Rollers solo en local/sintético. Backend valida issuer, audience, firma, expiración, state, PKCE S256 y nonce cuando corresponda. Identidad concreta por (issuer, sub) y vínculo único de ambos lados con conflictos rechazados. Resolver en Punta Rollers la correspondencia canónica Auth → perfil; no exportar datos de Tesorería.
4. El callback verifica y registra la vinculación; no emite ni inventa un JWT PR MOVE. El retorno a la app reanuda su propia sesión y refresca el derecho SCHOOL. Sin mandato comercial, sin recibir privilegios ADMIN. Desvincular o perder SCHOOL jamás elimina identidad, actividades, PRO comercial ni FOUNDER.
5. Sync de actividades usa la propia autorización de PR MOVE y estado de vínculo comprobado por el servidor. API separada de OAuth. La versión inicial conserva Strava y no acredita nada desde Connect.

## Alternativas
- **Inicio directo mediante Custom OAuth/OIDC Provider:** candidato posterior. Demostrar que el proveedor no expone correo y no enlaza por coincidencia de correo; probar colisiones, identidades duplicadas, recuperación y unlink con método independiente. Solo entonces PR MOVE Auth realiza signInWithOAuth y exchangeCodeForSession, con sesión emitida por PR MOVE. El token escolar no sustituye la sesión.
- **Third-Party Auth:** tolerar un token externo en API no equivale a una cuenta/sesión nativa PR MOVE ni resuelve las identidades existentes. No elegir para el piloto.
- **IdP adicional:** coste y migración de identidad innecesarios ahora. Evaluar solo si falla la alternativa estándar.
- **Patrón PR GO:** reutilizar la verificación canónica de identidad por auth_user_id y permisos en servidor. No reutilizar el flujo PIN/contraseña del móvil como federación ni modificar PR GO.

## Puertas antes de habilitar el emisor escolar
OIDC Supabase está en beta, requiere firma asimétrica para ID tokens. Confirmar configuración sin solicitar claves. OAuth scopes controlan claims compartidos, no son un firewall de PostgREST/Storage: auditar políticas accesibles a tokens con client_id y bloquear inequívocamente acceso no previsto antes de emitirlos. Probar rutas anónima, alumno habitual, staff, cliente Connect, cliente desconocido y revocado. No rotar claves ni activar el emisor productivo sin aprobación explícita y regresiones de PR NEXT y PR GO. Si la prueba no cumple, mantener entrada PR MOVE independiente y voucher/vinculación en espera de autoridad estándar, sin fabricar tokens.

Referencias: [OAuth 2.1](https://supabase.com/docs/guides/auth/oauth-server), [seguridad del emisor](https://supabase.com/docs/guides/auth/oauth-server/token-security), [Custom OAuth/OIDC](https://supabase.com/docs/guides/auth/custom-oauth-providers), [identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700).
