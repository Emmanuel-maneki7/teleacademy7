// =========================================================
// MÓDULO DE ACCESO (LOGIN) - SUPABASE CON ROLES DINÁMICOS
// =========================================================

const FUNDADOR_CORREO = 'emmanuelar070403@gmail.com';
const FUNDADOR_PASSWORD = 'emanuelpro123';

async function procesarLogin(evento) {
    evento.preventDefault();

    const identificador = document.getElementById('usuario-login').value.trim();
    const password = document.getElementById('password-login').value.trim();
    const cajaError = document.getElementById('mensaje-error');
    const formLogin = document.getElementById('form-login');

    cajaError.classList.add('oculto');

    if (identificador.toLowerCase() === FUNDADOR_CORREO.toLowerCase() && password === FUNDADOR_PASSWORD) {
        formLogin.reset();
        await ingresarComo('admin', FUNDADOR_CORREO);
        return;
    }

    const cuenta = typeof buscarAlumno === 'function' ? await buscarAlumno(identificador, password) : null;
    if (cuenta) {
        formLogin.reset();
        const rolAsignado = cuenta.rol === 'admin' ? 'admin' : 'estudiante';
        await ingresarComo(rolAsignado, cuenta.nombre);
    } else {
        cajaError.textContent = 'Correo, usuario o contraseña incorrectos.';
        cajaError.classList.remove('oculto');
    }
}
