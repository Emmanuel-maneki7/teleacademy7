// =========================================================
// MÓDULO DE ALUMNOS / CUENTAS (solo lo ve el administrador)
// Los alumnos se registran solos desde la pantalla de inicio
// =========================================================

let listaAlumnos = [];

async function cargarAlumnos() {
    try {
        listaAlumnos = await resolver(sb.from('perfiles').select('id, nombre, email, rol').order('nombre'));
    } catch (error) {
        avisarError(error);
    }
}

async function cambiarRolAlumno(id, nuevoRol) {
    if (rolActual !== 'admin' || id === usuarioActualId) return;
    const alumno = listaAlumnos.find(a => a.id === id);
    if (!alumno) return;

    const accion = nuevoRol === 'admin' ? 'dar permisos de administrador a' : 'quitar permisos de administrador a';
    if (!confirm(`¿Seguro que quieres ${accion} "${alumno.nombre}"?`)) return;

    try {
        await resolver(sb.from('perfiles').update({ rol: nuevoRol }).eq('id', id));
        await cargarAlumnos();
        renderizarEstudiantesAdmin();
    } catch (error) {
        avisarError(error);
    }
}

async function eliminarCuentaEstudiante(id) {
    if (rolActual !== 'admin' || id === usuarioActualId) return;
    const alumno = listaAlumnos.find(a => a.id === id);
    if (!alumno) return;
    if (!confirm(`¿Eliminar la cuenta de "${alumno.nombre}"? Esta acción no se puede deshacer.`)) return;

    try {
        await resolver(sb.rpc('eliminar_usuario', { uid: id }));
        await cargarAlumnos();
        renderizarEstudiantesAdmin();
    } catch (error) {
        avisarError(error);
    }
}

function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;

    if (listaAlumnos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No hay cuentas registradas.</td></tr>';
        return;
    }

    tbody.innerHTML = listaAlumnos.map(a => {
        const esYo = a.id === usuarioActualId;
        const acciones = esYo
            ? '<span class="sin-pdf">(tu cuenta)</span>'
            : `<div class="grupo-botones-tabla">
                   <button type="button" class="boton-editar-curso" onclick="cambiarRolAlumno('${a.id}', '${a.rol === 'admin' ? 'estudiante' : 'admin'}')">
                       ${a.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                   </button>
                   <button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante('${a.id}')">Eliminar</button>
               </div>`;
        return `
            <tr>
                <td><strong>${esc(a.nombre)}</strong></td>
                <td>${esc(a.email)}</td>
                <td><span class="etiqueta-rol-tabla ${a.rol}">${a.rol === 'admin' ? 'Administrador' : 'Estudiante'}</span></td>
                <td>${acciones}</td>
            </tr>`;
    }).join('');
}
