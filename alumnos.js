// =========================================================
// MÓDULO DE ALUMNOS Y ROLES - SUPABASE (public.estudiantes)
// =========================================================

const CLAVE_MONITOREO_ALUMNOS = 'teleacademy070403';

let monitoreoDesbloqueado = false;
let listaEstudiantes = [];

function obtenerClienteEstudiantes() {
    return window.TeleAcademyCloud.getClient();
}

function mismoId(a, b) {
    return String(a) === String(b);
}

async function cargarListaEstudiantes() {
    try {
        const sb = obtenerClienteEstudiantes();
        const { data, error } = await sb
            .from('estudiantes')
            .select('*') // '*' para no romper el login si aún faltan columnas de la tarjeta
            .order('id', { ascending: true });

        if (error) throw error;

        listaEstudiantes = Array.isArray(data)
            ? data.map((est, idx) => ({
                id: est.id ?? idx + 1,
                nombre: est.nombre || 'Sin nombre',
                correo: est.correo || 'no-registrado@teleacademy.local',
                usuario: est.usuario || '',
                password: est.password || '',
                rol: est.rol || 'estudiante',
                // Datos de la tarjeta de estudiante
                codigo: est.codigo || '',
                carreraId: est.carrera_id ?? null,
                ciclo: est.ciclo || '',
                fotoUrl: est.foto_url || '',
                vigencia: est.vigencia || null,
                // Apartado del alumno: 'universitario' (por defecto) o 'preuniversitario'
                nivel: est.nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario'
            }))
            : [];
    } catch (err) {
        console.error('Error al cargar estudiantes desde Supabase:', err);
        listaEstudiantes = [];
    }

    return listaEstudiantes;
}

// Alumnos (no admins) del apartado que el administrador tiene abierto
function alumnosDelNivelActual() {
    const nivel = typeof nivelActual !== 'undefined' ? nivelActual : 'universitario';
    return listaEstudiantes.filter(e => e.rol !== 'admin' && e.nivel === nivel);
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
                password,
                rol: 'estudiante',
                nivel: nivelActual
            }]);

        if (error) throw error;

        document.getElementById('form-crear-estudiante').reset();
        await cargarListaEstudiantes();
        renderizarEstudiantesAdmin();
        renderizarMonitoreoAlumnos();
        alert(`Cuenta creada para ${nombre} (${NOMBRES_NIVEL[nivelActual]}).`);
    } catch (err) {
        console.error('Error al crear estudiante en Supabase:', err);
        alert('No se pudo crear la cuenta del estudiante: ' + (err.message || err) + avisoFaltaColumnaNivel(err));
    }
}

async function cambiarRolCuenta(id, nuevoRol) {
    if (rolActual !== 'admin') return;
    const cuenta = listaEstudiantes.find(e => mismoId(e.id, id));
    if (!cuenta) return;

    const etiqueta = nuevoRol === 'admin' ? 'Administrador' : 'Estudiante';
    if (!confirm(`¿Cambiar el rol de "${cuenta.nombre}" a ${etiqueta}?`)) return;

    try {
        const sb = obtenerClienteEstudiantes();
        const { error } = await sb
            .from('estudiantes')
            .update({ rol: nuevoRol })
            .eq('id', cuenta.id);

        if (error) throw error;

        await cargarListaEstudiantes();
        renderizarEstudiantesAdmin();
        renderizarMonitoreoAlumnos();
    } catch (err) {
        console.error('Error al cambiar rol en Supabase:', err);
        alert('No se pudo actualizar el rol: ' + (err.message || err));
    }
}

async function eliminarCuentaEstudiante(id) {
    if (rolActual !== 'admin') return;
    const alumno = listaEstudiantes.find(e => mismoId(e.id, id));
    if (!alumno) return;

    if (!confirm(`¿Eliminar la cuenta de "${alumno.nombre}" (${alumno.usuario})?`)) return;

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
        console.error('Error al eliminar cuenta en Supabase:', err);
        alert('No se pudo eliminar la cuenta: ' + (err.message || err));
    }
}

// Tabla superior: muestra ÚNICAMENTE estudiantes (los admins pasan directo al monitoreo protegido)
function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;

    const soloEstudiantes = alumnosDelNivelActual();

    const tituloGestion = document.getElementById('titulo-gestion-alumnos');
    if (tituloGestion) tituloGestion.textContent = `Gestión de Cuentas de Estudiantes — ${NOMBRES_NIVEL[nivelActual]}`;

    if (soloEstudiantes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5">No hay estudiantes del apartado ${NOMBRES_NIVEL[nivelActual]} (los administradores figuran en el monitoreo protegido).</td></tr>`;
        renderizarMonitoreoAlumnos();
        if (typeof renderizarTarjetasAdmin === 'function') renderizarTarjetasAdmin();
        return;
    }

    tbody.innerHTML = soloEstudiantes.map(est => {
        const idArg = typeof est.id === 'number' ? est.id : `'${esc(est.id)}'`;

        return `
            <tr>
                <td><strong>${esc(est.nombre)}</strong></td>
                <td>${esc(est.correo || '-')}</td>
                <td>${esc(est.usuario)}</td>
                <td><code>${esc(est.password)}</code></td>
                <td>
                    <div class="grupo-botones-tabla">
                        <button type="button" class="boton-editar-curso" onclick="cambiarRolCuenta(${idArg}, 'admin')">⭐ Hacer Admin</button>
                        <button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante(${idArg})">🗑️ Eliminar</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    renderizarMonitoreoAlumnos();
    if (typeof renderizarTarjetasAdmin === 'function') renderizarTarjetasAdmin();
}

// =========================================================
// MONITOREO PROTEGIDO POR CONTRASEÑA (ESTUDIANTES + ADMINS)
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

    const visibles = listaEstudiantes.filter(e => e.rol === 'admin' || e.nivel === nivelActual);

    if (visibles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No hay cuentas registradas para monitorear.</td></tr>';
        return;
    }

    tbody.innerHTML = visibles.map((est, index) => {
        const esAdmin = est.rol === 'admin';
        const idArg = typeof est.id === 'number' ? est.id : `'${esc(est.id)}'`;
        const insignia = esAdmin
            ? '<span class="badge badge-admin">Admin</span>'
            : '<span class="badge badge-estudiante">Estudiante</span>';
        const accionExtra = esAdmin
            ? `<div class="accion-rol"><button type="button" class="boton-secundario" onclick="cambiarRolCuenta(${idArg}, 'estudiante')">⬇️ Quitar Admin</button></div>`
            : '';

        return `
            <tr>
                <td>${index + 1}</td>
                <td><strong>${esc(est.nombre)}</strong>${insignia}${accionExtra}</td>
                <td>${esc(est.correo || '-')}</td>
                <td><code>${esc(est.usuario)}</code></td>
                <td><code>${esc(est.password)}</code></td>
            </tr>
        `;
    }).join('');
}
