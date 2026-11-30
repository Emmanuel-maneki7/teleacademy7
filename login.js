// =========================================================
// LOGIN Y REGISTRO (Supabase Auth)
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

function mostrarRegistro() {
    ocultarMensajeLogin();
    document.getElementById('form-login').classList.add('oculto');
    document.getElementById('form-registro').classList.remove('oculto');
}

function mostrarLogin() {
    ocultarMensajeLogin();
    document.getElementById('form-registro').classList.add('oculto');
    document.getElementById('form-login').classList.remove('oculto');
}

function traducirErrorAuth(error) {
    const msg = (error.message || '').toLowerCase();
    if (msg.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
    if (msg.includes('already registered')) return 'Ese correo ya está registrado.';
    if (msg.includes('password should be')) return 'La contraseña debe tener al menos 6 caracteres.';
    if (msg.includes('rate limit') || msg.includes('too many')) return 'Demasiados intentos. Espera un momento.';
    if (msg.includes('email not confirmed')) return 'Debes confirmar tu correo antes de entrar.';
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
        mostrarMensajeLogin('No se pudo cargar tu perfil. Intenta de nuevo.');
    }
}

async function procesarRegistro(evento) {
    evento.preventDefault();
    ocultarMensajeLogin();

    const nombre = document.getElementById('nombre-registro').value.trim();
    const email = document.getElementById('correo-registro').value.trim();
    const password = document.getElementById('password-registro').value;
    const boton = document.getElementById('boton-registro');

    if (!nombre) return;

    boton.disabled = true;
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nombre } } });

    if (error) {
        boton.disabled = false;
        mostrarMensajeLogin(traducirErrorAuth(error));
        return;
    }

    // Con "Confirm email" desactivado, signUp ya devuelve sesión
    if (data.session) {
        const entro = await entrarConSesionActual();
        boton.disabled = false;
        if (entro) document.getElementById('form-registro').reset();
        else mostrarMensajeLogin('Cuenta creada, pero no se pudo cargar tu perfil. Inicia sesión.');
    } else {
        boton.disabled = false;
        document.getElementById('form-registro').reset();
        mostrarLogin();
        mostrarMensajeLogin('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.', 'ok');
    }
}
