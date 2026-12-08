// =========================================================
// MÓDULO DE ALUMNOS - SUPABASE (public.estudiantes)
// =========================================================

const CLAVE_MONITOREO_ALUMNOS = 'teleacademy070403';

let monitoreoDesbloqueado = false;
let listaEstudiantes = [];

function obtenerClienteEstudiantes() {
    return window.TeleAcademyCloud.getClient();
}

async function cargarListaEstudiantes() {
    try {
        const sb = obtenerClienteEstudiantes();
        const { data, error } = await sb
            .from('estudiantes')
            .select('id, nombre, correo, usuario, password')
            .order('id', { ascending: true });

        if (error) throw error;

        listaEstudiantes = Array.isArray(data)
            ? data.map((est, idx) => ({
                id: est.id ?? idx + 1,
                nombre: est.nombre || 'Sin nombre',
                correo: est.correo || 'no-registrado@teleacademy.local',
                usuario: est.usuario || '',
                password: est.password || ''
            }))
            : [];
    } catch (err) {
        console.error('Error al cargar estudiantes desde Supabase:', err);
        listaEstudiantes = [];
    }

    return listaEstudiantes;
}

async function buscarAlumno(identificador, password) {
    await cargarListaEstudiantes();
    const idLimpio = String(identificador || '').trim().toLowerCase();
    const passLimpio = String(password || '').trim();

    return listaEstudiantes.find(e =>
        (e.usuario.toLowerCase() === idLimpio || e.correo.toLowerCase() === idLimpio) &&
        String(e.password) === passLimpio
    ) || null;
}

async function crearCuentaEstudiante(evento) {
    evento.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-alumno').value.trim();
    const correo = document.getElementById('correo-alumno').value.trim();
    const usuario = document.getElementById('nuevo-usuario-estudiante').value.trim();
    const password = document.getElementById('nuevo-password-estudiante').value.trim();

    if (!nombre || !correo || !usuario || !password) return;

    await cargarListaEstudiantes();

    const correoFundador = typeof FUNDADOR_CORREO !== 'undefined'
        ? FUNDADOR_CORREO.toLowerCase()
        : 'emmanuelar070403@gmail.com';
    const usuarioLimpio = usuario.toLowerCase();
    const correoLimpio = correo.toLowerCase();

    if (
        usuarioLimpio === correoFundador ||
        correoLimpio === correoFundador ||
        listaEstudiantes.some(e => e.usuario.toLowerCase() === usuarioLimpio || e.correo.toLowerCase() === correoLimpio)
    ) {
        alert('Ese usuario o correo ya está reservado o registrado.');
        return;
    }

    try {
        const sb = obtenerClienteEstudiantes();
        const { error } = await sb
            .from('estudiantes')
            .insert([{
                nombre,
                correo: correoLimpio,
                usuario,
                password
            }]);

        if (error) throw error;

        document.getElementById('form-crear-estudiante').reset();
        await cargarListaEstudiantes();
        renderizarEstudiantesAdmin();
        renderizarMonitoreoAlumnos();
        alert(`Cuenta creada para ${nombre}.`);
    } catch (err) {
        console.error('Error al crear estudiante en Supabase:', err);
        alert('No se pudo crear la cuenta del estudiante: ' + (err.message || err));
    }
}

async function eliminarCuentaEstudiante(id) {
    if (rolActual !== 'admin') return;
    const alumno = listaEstudiantes.find(e => Number(e.id) === Number(id));
    if (!alumno) return;

    if (!confirm(`¿Eliminar la cuenta del alumno "${alumno.nombre}" (${alumno.usuario})?`)) return;

    try {
        const sb = obtenerClienteEstudiantes();
        const { error } = await sb
            .from('estudiantes')
            .delete()
            .eq('id', alumno.id);

        if (error) throw error;

        await cargarListaEstudiantes();
        renderizarEstudiantesAdmin();
        renderizarMonitoreoAlumnos();
    } catch (err) {
        console.error('Error al eliminar estudiante en Supabase:', err);
        alert('No se pudo eliminar el estudiante: ' + (err.message || err));
    }
}

function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;

    if (listaEstudiantes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No hay alumnos registrados.</td></tr>';
        renderizarMonitoreoAlumnos();
        return;
    }

    tbody.innerHTML = listaEstudiantes.map(est => `
        <tr>
            <td><strong>${esc(est.nombre)}</strong></td>
            <td>${esc(est.correo || '-')}</td>
            <td>${esc(est.usuario)}</td>
            <td><code>${esc(est.password)}</code></td>
            <td>
                <button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante(${est.id})">🗑️ Eliminar</button>
            </td>
        </tr>
    `).join('');

    renderizarMonitoreoAlumnos();
}

// =========================================================
// MONITOREO PROTEGIDO POR CONTRASEÑA
// =========================================================
async function verificarClaveMonitoreo(evento) {
    evento.preventDefault();
    if (rolActual !== 'admin') return;

    const inputClave = document.getElementById('clave-monitoreo');
    const cajaError = document.getElementById('error-monitoreo');
    const claveIngresada = inputClave.value.trim();

    if (claveIngresada === CLAVE_MONITOREO_ALUMNOS) {
        monitoreoDesbloqueado = true;
        inputClave.value = '';
        cajaError.classList.add('oculto');
        await cargarListaEstudiantes();
        actualizarVistaMonitoreo();
        renderizarMonitoreoAlumnos();
    } else {
        monitoreoDesbloqueado = false;
        cajaError.textContent = 'Contraseña de monitoreo incorrecta.';
        cajaError.classList.remove('oculto');
        actualizarVistaMonitoreo();
    }
}

function bloquearMonitoreoAlumnos() {
    monitoreoDesbloqueado = false;
    const inputClave = document.getElementById('clave-monitoreo');
    if (inputClave) inputClave.value = '';
    actualizarVistaMonitoreo();
}

function actualizarVistaMonitoreo() {
    const bloqueAcceso = document.getElementById('bloqueo-monitoreo');
    const panelMonitoreo = document.getElementById('panel-monitoreo-alumnos');
    const btnBloquear = document.getElementById('btn-bloquear-monitoreo');

    if (!bloqueAcceso || !panelMonitoreo || !btnBloquear) return;

    if (monitoreoDesbloqueado && rolActual === 'admin') {
        bloqueAcceso.classList.add('oculto');
        panelMonitoreo.classList.remove('oculto');
        btnBloquear.classList.remove('oculto');
    } else {
        bloqueAcceso.classList.remove('oculto');
        panelMonitoreo.classList.add('oculto');
        btnBloquear.classList.add('oculto');
    }
}

function renderizarMonitoreoAlumnos() {
    const tbody = document.getElementById('tabla-monitoreo-alumnos');
    if (!tbody || !monitoreoDesbloqueado) return;

    if (listaEstudiantes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No hay alumnos registrados para monitorear.</td></tr>';
        return;
    }

    tbody.innerHTML = listaEstudiantes.map((est, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${esc(est.nombre)}</strong></td>
            <td>${esc(est.correo || '-')}</td>
            <td><code>${esc(est.usuario)}</code></td>
            <td><code>${esc(est.password)}</code></td>
        </tr>
    `).join('');
}