# Ingreso y usuarios

- Se ingresa con **correo y contraseña**. No depende de Microsoft ni de otro proveedor.
- Solo entran los usuarios registrados y activos en *Administración → Usuarios*.
- Al crear un usuario (o al **restablecer** su contraseña) se muestra **una contraseña temporal una sola vez**.
  El usuario debe cambiarla en su primer ingreso (mínimo 10 caracteres, con letras y números).
- **5 intentos fallidos** bloquean la cuenta **15 minutos**.
- Cambiar o restablecer la contraseña **cierra las demás sesiones** de ese usuario.
- Las contraseñas se guardan con hash bcrypt; nadie (ni el administrador) puede verlas.
- El link del perforador (`/confirmar/...`) no requiere usuario.

## Primer acceso en un servidor nuevo

`npm run db:seed` crea los usuarios de `USUARIOS_INICIALES` e imprime sus contraseñas temporales en la consola.
Si el administrador pierde el acceso: `npm run usuarios:restablecer -- correo@empresa.com`.
