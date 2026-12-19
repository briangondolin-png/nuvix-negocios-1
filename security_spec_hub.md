# Especificación de Seguridad Firestore · AURA Smart Hub

## 1. Colecciones y Niveles de Sensibilidad
- `/users/{userId}` — **Privado (PII)**: perfil del usuario autenticado (`uid`, `email`, `displayName`, `role`). Solo accesible por el propio usuario verificado o superadmin.
- `/admins/{userId}` — **Restringido (RBAC)**: listado de superadministradores. Solo lectura propia o de superadmin; escritura exclusiva de superadmin.
- `/businesses/{slug}` — **Lectura pública selectiva (`published == true`), escritura restringida al dueño**: configuración del micrositio en `/n/{slug}`. No contiene correo ni PII del propietario.
- `/businessStats/{slug}` — **Lectura restringida al dueño/superadmin, incremento público controlado (+1)**: métricas de visitas y clics en Google, WhatsApp, Wi-Fi y menú.
- `/businesses/{slug}/feedback/{feedbackId}` — **Creación pública controlada, lectura/actualización/borrado restringidos al dueño/superadmin (PII)**: comentarios privados enviados al gerente (pueden incluir nombre y teléfono del cliente).

## 2. Roles y Matriz de Permisos
| Colección | Público (sin sesión) | Dueño verificado | Otro usuario verificado | Superadmin |
| :--- | :--- | :--- | :--- | :--- |
| `users/{uid}` | Denegado | get/create/update/delete propio | Denegado | get/list/update/delete |
| `admins/{uid}` | Denegado | get propio | Denegado | get/list/create/update/delete |
| `businesses/{slug}` | `get` solo si `published == true` | `get`/`list` propios, `create`/`update`/`delete` propios | `get` solo si `published == true` | Acceso completo |
| `businessStats/{slug}` | `update` solo +1 en 1 contador si negocio publicado | `get`/`list`/`create`/`delete` propios | Denegado | Acceso completo |
| `businesses/{slug}/feedback/{id}` | `create` solo si negocio publicado, `status == 'pendiente'` | `get`/`list`/`update(atendido)`/`delete` propios | Denegado | Acceso completo |

## 3. Invariantes de Seguridad (Ocho Pilares)
1. **Default Deny-All**: Primera regla `match /{document=**} { allow read, write: if false; }`.
2. **Propiedad Inmutable**: `ownerId`, `slug` y `createdAt` jamás cambian tras la creación; un usuario nunca puede crear ni modificar un negocio con el `ownerId` de otro.
3. **Verificación de Correo**: Toda operación autenticada exige `request.auth.token.email_verified == true`.
4. **Aislamiento de PII**: `users` y `feedback` jamás son listables ni legibles por terceros; `businesses` no almacena el correo del propietario.
5. **Control de Incremento de Métricas**: `businessStats` solo permite sumar exactamente `+1` a un único contador por petición (`sum(deltas) == 1`) y solo cuando el negocio padre existe y está publicado.
6. **Bloqueo de Estado Terminal**: Un comentario en `feedback` con `status == 'atendido'` no puede ser reabierto ni alterado por el dueño (solo superadmin en caso de auditoría).
7. **Esquema Estricto y Límites de Tamaño**: `hasAll`, `hasOnly`, `affectedKeys().hasOnly()`, `request.time` obligatorio y cotas máximas en todas las cadenas.
8. **Separación de Colección de Contadores**: Las escrituras de analítica solo tocan documentos compactos en `businessStats/{slug}` para proteger cuota.

## 4. Casos de Prueba Adversarios ("Dirty Dozen")
1. **Escalación de privilegios en `/users/{uid}`**: Usuario intenta crear su doc con `role: 'admin'`. → **DEBE FALLAR**.
2. **Secuestro de negocio ajeno**: Usuario B intenta actualizar `/businesses/cafe-norte` propiedad de Usuario A. → **DEBE FALLAR**.
3. **Spoofing de `ownerId` al crear negocio**: Usuario B intenta crear `/businesses/mi-cafe` poniendo `ownerId: 'uidA'`. → **DEBE FALLAR**.
4. **Lectura de borrador no publicado**: Visitante anónimo intenta leer `/businesses/borrador` con `published: false`. → **DEBE FALLAR**.
5. **Enumeración de negocios por anónimo**: Visitante anónimo ejecuta `list` sobre `/businesses`. → **DEBE FALLAR**.
6. **Lectura de PII en comentarios privados**: Visitante anónimo o Usuario B intenta leer `/businesses/cafe-norte/feedback/f1`. → **DEBE FALLAR**.
7. **Inyección de campos no permitidos en comentario**: Visitante envía `feedback` con campo extra `isAdmin: true`. → **DEBE FALLAR**.
8. **Falsificación de `ownerId` en comentario**: Visitante envía `feedback` con `ownerId` distinto al del negocio padre. → **DEBE FALLAR**.
9. **Inflado masivo de métricas**: Visitante intenta incrementar `visits` en `+1000` en un solo `update`. → **DEBE FALLAR**.
10. **Modificación de estado ya atendido**: Dueño intenta cambiar un `feedback` en estado `'atendido'` de vuelta a `'pendiente'` o editar `message`. → **DEBE FALLAR**.
11. **Falsificación de fecha (`createdAt`)**: Usuario envía `createdAt` en el pasado en lugar de `request.time`. → **DEBE FALLAR**.
12. **Escritura sin correo verificado**: Usuario autenticado con `email_verified: false` intenta crear un negocio. → **DEBE FALLAR**.
