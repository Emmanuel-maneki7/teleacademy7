// =========================================================
// INICIO DE SESIÓN (Supabase Auth)
// Las cuentas las crea el administrador desde "Gestión de Cuentas"
// =========================================================

let usuarioActualId = null;

function mostrarMensajeLogin(texto, tipo = 'error') {
    const caja = document.getElementById('mensaje-login');
    caja.textContent = texto;
    caja.className = tipo === 'ok' ? 'exito-login' : 'error-login';
}

function ocultarMensajeLogin() {
    document.getElementById('mensaje-login').className = 'oculto';
}

// Lo usa cerrarSesion() para dejar el login limpio
function mostrarLogin() {
    ocultarMensajeLogin();
    document.getElementById('form-login').classList.remove('oculto');
}

function traducirErrorAuth(error) {
    const msg = (error.message || '').toLowerCase();
    if (msg.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
    if (msg.includes('email not confirmed')) return 'Tu cuenta aún no está confirmada. Contacta al administrador.';
    if (msg.includes('rate limit') || msg.includes('too many')) return 'Demasiados intentos. Espera un momento.';
    return error.message;
}

// Lee la sesión guardada por Supabase y entra al panel. Devuelve true si entró.
async function entrarConSesionActual() {
    try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session) return false;

        const perfil = await resolver(
            sb.from('perfiles').select('nombre, rol').eq('id', session.user.id).single()
        );
        usuarioActualId = session.user.id;
        await ingresarComo(perfil.rol, perfil.nombre);
        return true;
    } catch (error) {
        console.error(error);
        await sb.auth.signOut();
        return false;
    }
}

async function procesarLogin(evento) {
    evento.preventDefault();
    ocultarMensajeLogin();

    const email = document.getElementById('correo-login').value.trim();
    const password = document.getElementById('password-login').value;
    const boton = document.getElementById('boton-login');

    boton.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email, password });

    if (error) {
        boton.disabled = false;
        mostrarMensajeLogin(traducirErrorAuth(error));
        return;
    }

    const entro = await entrarConSesionActual();
    boton.disabled = false;
    if (entro) {
        document.getElementById('form-login').reset();
    } else {
        mostrarMensajeLogin('No se pudo cargar tu perfil. Contacta al administrador.');
    }
}
