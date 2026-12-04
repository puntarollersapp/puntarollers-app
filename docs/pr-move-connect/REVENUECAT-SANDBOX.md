# PR MOVE: preparación RevenueCat y matriz sandbox

2026-12-04. **DOCUMENTADO, NO ACTIVADO:** proyecto/propietario, productos, claves, sandbox, endpoints y recibos no verificados en consolas reales. No configurar cobros/productos de producción ni contratar servicios. No bloquea FREE.

| Concepto | Valor candidato |
| --- | --- |
| Proyecto sandbox | PR MOVE Sandbox, bajo la organización propietaria; independiente de pruebas locales y del futuro producto comercial |
| Entitlement RevenueCat | `pro` |
| Productos de tiendas | `prmove_pro_monthly` y `prmove_pro_yearly`; en Google confirmar nombre real y base plan mensual/anual conforme a sus reglas |
| Offerings | `default`, slots mensual/anual; nombres definitivos congelados antes de crear productos |
| Precios comerciales previstos | USD 2,99/mes y USD 24,99/año (a aprobar); mostrar precio, moneda e intervalo localizados de la tienda, no literal hardcodeado |
| Identidad | UUID inmutable de Supabase PR MOVE, autenticado antes de ofrecer compra; no email, ID de escuela ni datos de ubicación |
| Fuentes de derechos | `store_apple`, `store_google`, `school`, `founder`, separadas en PR MOVE. ADMIN no es premium ni se asigna por compra. |

## Orden y responsabilidades

1. **Titular:** entrar a [RevenueCat](https://app.revenuecat.com/), [Google Play Console](https://play.google.com/console/) y [App Store Connect](https://appstoreconnect.apple.com/); confirmar solamente organización titular, permisos, equipos, y evitar proyectos duplicados. Dar acceso nominal mínimo a quien configure; no enviar secretos por chat. No aceptar contratos de pago, introducir datos bancarios fiscales o activar productos comerciales sin autorización. Reutilizar cuentas de organización existentes; revisar precio/límites del proveedor antes de aprobar.
2. **Primer sandbox sin dependencias de tiendas:** en el proyecto sandbox aprobado, crear Test Store y conectar sus productos mensual/anual al entitlement `pro` y offering. Usar clave pública SDK Test Store solo en build de QA (assert al compilar comercial), usuarios sintéticos que no se compartan con PR MOVE real, y endpoint sandbox propio sin permisos para escribir sobre derechos comerciales. Test Store valida SDK, interfaz y parte de integración, no facturación Apple/Google, ni reemplaza pruebas con recibos nativos ni con eventos autenticados reales. No confundir clave pública SDK con credenciales servidor.
3. **Después, sandbox nativo autorizado:** Apple: app/bundle definitiva, App Store Connect grupo de suscripciones con dos periodos y testers sandbox; vincular integración RevenueCat con credencial de suscripciones específica y notificaciones según documentación; probar con build TestFlight/sandbox. Google: AAB firmada de la app, pista de prueba y tester de licencia aprobados, suscripción/base plans, service account con permisos mínimos, integración de Google Play y RTDN/Pub/Sub si procede. Confirmar que el comprador es tester de licencia y la pantalla dice compra de prueba; un tester de pista no obtiene sandbox solo por estar en la pista. No confirmar compras si la pantalla no identifica prueba.
4. **Newly/Connect:** usar identificación estable del titular PR MOVE en SDK y servidor; traspaso explícito de cuenta y limpieza de estado si cambia A a B. Definir en dashboard el restore behaviour antes de pruebas; evaluar una política explícita de conservar la propiedad original si encaja con guía Apple y recuperación real, sin transferencia automática a una cuenta nueva, con flujo supervisado y trazable cuando legítimo. Ensayar compra/restauración/reinstalación con mismo usuario en otro dispositivo, distintas cuentas en mismo teléfono, inicio sin internet y pérdida de identidad. Mantener opción Restaurar compras y manejo de suscripción accesible; no confiar en caché/device para permiso de servidor.

## Contrato de derechos (diseño pendiente de implementación)

- Suscripción: el servidor PR MOVE deriva PRO desde estado verificado de tienda vía RevenueCat. Webhook solo como señal: header Authorization dedicado por entorno, validación, límite de tamaño, event ID único, registrar recibo durable antes de 2xx, emitir reconciliación asíncrona reintentable. Consultar estado actual autorizado del cliente y reconciliar transacciones conservando auditoría; no procesar por orden de llegada ni confiar en campos móviles como verdad. Tratar el primer evento viejísimo después de un evento nuevo, alias/multi-identidad y TRANSFER para origen y destino; cuarentena para UUID no ligado, productos desconocidos o entorno inesperado. No exponer credenciales, ni registrar payload completo si no es necesario. Separar fuentes, entorno, ID de transacción y timestamps para evitar habilitación doble.
- En proyecto comercial filtrar eventos por entorno/tienda/proyecto, y exigir entorno autorizado para cada escritura; TEST no concede PRO. RevenueCat no separa sandbox del usuario automáticamente: el mismo App User ID puede tener recibos de ambos ambientes. Mantener separación en build, servicios y datos.
- `pro_effective = commercial_pro_active || school_active || founder_active`. Cancelar renovación no implica quitar acceso antes de vencimiento; verificar gracia, vencimiento, reembolso y revocación según estado reconciliado. Reembolsos/vencimientos de suscripción no revocan SCHOOL ni FOUNDER. No dar PRO si la última evidencia confiable ya expiró; informar si falta validar una compra. SCHOOL firmado/revocable por sistema de escuela; FOUNDER se concede solo por UUID propio confirmado y autorización explícita, sin rol ADMIN.
- FREE inicial sin rutas de pago activas, precios, botones de suscripción ni prompts. Para lanzamiento posterior, PRO digital usa canales de compra aplicables. Antes de mostrar SCHOOL al público, documentar que corresponde a acceso de una membresía de clases físicas sin enlace de compra/upsell externo y pedir criterio según storefront y política vigente: no asumir que una membresía física permite vender funciones digitales por fuera, ni que aplica una excepción de login/multiplataforma. FOUNDER no es un código público a canjear. Incluir términos, privacidad, periodo, precio local, auto-renovación y servicios incluidos en paywall; preparar capturas y revisión de las compras antes de activar cobros.

## Matriz de evidencia requerida (pendiente)

| Caso QA | Criterio |
| --- | --- |
| Compra mensual y anual | Test Store y después recibos nativos; usuario correcto y PRO solo en sandbox |
| Restauración y segunda cuenta | Mismo UUID recupera; otra cuenta no hereda derechos ni historial |
| Reintentos, fuera de orden, TEST y duplicados | Tras reconciliar, mismo estado y sin cambios comerciales |
| Renovación, cancelación y período de gracia | PRO coincide con estado verificable y fecha de fin |
| Reembolso, revocación, pausa y vencimiento | Termina solo fuente comercial pertinente; SCHOOL/FOUNDER siguen por su propia vigencia |
| Multiplataforma y cambio de dispositivo | Mismo UUID conserva acceso; se indica dónde gestionar la compra |
| Operación y rollback | Deshabilitar paywall/compra no borra derechos vigentes; alertas de cola y reconciliación controlada |

### Fuentes oficiales
[RevenueCat Sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox), [Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store), [Apple/TestFlight](https://www.revenuecat.com/docs/test-and-launch/sandbox/apple-app-store), [Google Play sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox/google-play-store), [Webhooks](https://www.revenuecat.com/docs/integrations/webhooks), [Eventos](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields), [Restauración](https://www.revenuecat.com/docs/projects/restore-behavior). Políticas: [Apple, Guideline 3.1](https://developer.apple.com/app-store/review/guidelines/#business) y [Google Play, pagos](https://support.google.com/googleplay/android-developer/answer/9858738).
