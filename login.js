// =========================================================
// MÓDULO DE ACCESO (LOGIN) - SUPABASE CON ROLES Y APARTADOS
// Paso 1: elegir Preuniversitario / Universitario / Administrador
// Paso 2: iniciar sesión con correo/usuario y contraseña
// =========================================================

const FUNDADOR_CORREO = 'emmanuelar070403@gmail.com';
const FUNDADOR_PASSWORD = 'emanuelpro123';

const NOMBRES_ACCESO = {
    preuniversitario: '📘 Preuniversitario',
    universitario: '🎓 Universitario',
    admin: '🛡️ Administrador'
};

let tipoAccesoElegido = null;

function elegirTipoAcceso(tipo) {
    tipoAccesoElegido = tipo;
    document.getElementById('etiqueta-tipo-acceso').textContent = NOMBRES_ACCESO[tipo] || 'Acceso';
    document.getElementById('mensaje-error').classList.add('oculto');
    document.getElementById('paso-elegir-acceso').classList.add('oculto');
    document.getElementById('form-login').classList.remove('oculto');
    document.getElementById('usuario-login').focus();
}

function volverAElegirAcceso() {
    tipoAccesoElegido = null;
    document.getElementById('form-login').reset();
    document.getElementById('mensaje-error').classList.add('oculto');
    document.getElementById('form-login').classList.add('oculto');
    document.getElementById('paso-elegir-acceso').classList.remove('oculto');
}

function mostrarErrorLogin(texto) {
    const cajaError = document.getElementById('mensaje-error');
    cajaError.textContent = texto;
    cajaError.classList.remove('oculto');
}

async function procesarLogin(evento) {
    evento.preventDefault();

    const identificador = document.getElementById('usuario-login').value.trim();
    const password = document.getElementById('password-login').value.trim();
    const formLogin = document.getElementById('form-login');

    document.getElementById('mensaje-error').classList.add('oculto');

    if (!tipoAccesoElegido) {
        volverAElegirAcceso();
        return;
    }

    // ---------- Fundador ----------
    if (identificador.toLowerCase() === FUNDADOR_CORREO.toLowerCase() && password === FUNDADOR_PASSWORD) {
        if (tipoAccesoElegido !== 'admin') {
            mostrarErrorLogin('Esta es una cuenta de administrador. Ingresa por la opción "Administrador".');
            return;
        }
        formLogin.reset();
        await ingresarComo('admin', FUNDADOR_CORREO, null, 'universitario');
        return;
    }

    // ---------- Cuentas registradas ----------
    const cuenta = typeof buscarAlumno === 'function' ? await buscarAlumno(identificador, password) : null;
    if (!cuenta) {
        mostrarErrorLogin('Correo, usuario o contraseña incorrectos.');
        return;
    }

    const esAdmin = cuenta.rol === 'admin';

    if (tipoAccesoElegido === 'admin') {
        if (!esAdmin) {
            mostrarErrorLogin('Esta cuenta no tiene permisos de administrador.');
            return;
        }
        formLogin.reset();
        await ingresarComo('admin', cuenta.nombre, cuenta.id, 'universitario');
        return;
    }

    if (esAdmin) {
        mostrarErrorLogin('Esta es una cuenta de administrador. Ingresa por la opción "Administrador".');
        return;
    }

    const nivelCuenta = cuenta.nivel || 'universitario';
    if (nivelCuenta !== tipoAccesoElegido) {
        mostrarErrorLogin(`Esta cuenta pertenece al apartado ${nivelCuenta === 'preuniversitario' ? 'Preuniversitario' : 'Universitario'}. Vuelve y elige esa opción.`);
        return;
    }

    formLogin.reset();
    await ingresarComo('estudiante', cuenta.nombre, cuenta.id, nivelCuenta);
}
