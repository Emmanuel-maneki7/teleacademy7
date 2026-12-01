// =========================================================
// MÓDULO DE ALUMNOS / CUENTAS (solo lo ve el administrador)
// El admin crea las cuentas; el rol de admin se asigna solo por SQL
// =========================================================

let listaAlumnos = [];

async function cargarAlumnos() {
    try {
        listaAlumnos = await resolver(sb.from('perfiles').select('id, nombre, email, rol').order('nombre'));
    } catch (error) {
        avisarError(error);
    }
}

// Saca el mensaje real que devuelve la Edge Function
async function mensajeDeFuncion(error) {
    try {
        const cuerpo = await error.context.json();
        if (cuerpo?.error) return cuerpo.error;
    } catch {
        // sin cuerpo JSON
    }
    const msg = error.message || '';
    if (msg.includes('Failed to send') || msg.includes('not found')) {
        return 'No se pudo contactar la función "crear-alumno". Verifica que esté desplegada en Supabase.';
    }
    return msg || 'No se pudo crear la cuenta.';
}

async function crearCuentaEstudiante(evento) {
    evento.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-alumno').value.trim();
    const email = document.getElementById('correo-alumno').value.trim();
    const password = document.getElementById('password-alumno').value;
    const boton = document.getElementById('boton-crear-alumno');

    if (!nombre || !email || password.length < 6) return;

    boton.disabled = true;
    try {
        const { data, error } = await sb.functions.invoke('crear-alumno', { body: { nombre, email, password } });
        if (error) throw new Error(await mensajeDeFuncion(error));
        if (data?.error) throw new Error(data.error);
    } catch (error) {
        boton.disabled = false;
        return alert(error.message);
    }
    boton.disabled = false;

    document.getElementById('form-crear-estudiante').reset();
    await cargarAlumnos();
    renderizarEstudiantesAdmin();
    alert(`Cuenta creada para ${nombre}.`);
}

async function eliminarCuentaEstudiante(id) {
    if (rolActual !== 'admin' || id === usuarioActualId) return;
    const alumno = listaAlumnos.find(a => a.id === id);
    if (!alumno) return;
    if (!confirm(`¿Eliminar la cuenta de "${alumno.nombre}"? Esta acción no se puede deshacer.`)) return;

    try {
        await resolver(sb.rpc('eliminar_usuario', { uid: id }));
    } catch (error) {
        return avisarError(error);
    }

    await cargarAlumnos();
    renderizarEstudiantesAdmin();
}

function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;

    if (listaAlumnos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No hay cuentas registradas.</td></tr>';
        return;
    }

    tbody.innerHTML = listaAlumnos.map(a => {
        let acciones;
        if (a.id === usuarioActualId) {
            acciones = '<span class="sin-pdf">(tu cuenta)</span>';
        } else if (a.rol === 'admin') {
            acciones = '<span class="sin-pdf">Se gestiona por SQL</span>';
        } else {
            acciones = `<button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante('${a.id}')">Eliminar</button>`;
        }

        return `
            <tr>
                <td><strong>${esc(a.nombre)}</strong></td>
                <td>${esc(a.email)}</td>
                <td><span class="etiqueta-rol-tabla ${a.rol}">${a.rol === 'admin' ? 'Administrador' : 'Estudiante'}</span></td>
                <td>${acciones}</td>
            </tr>`;
    }).join('');
}
