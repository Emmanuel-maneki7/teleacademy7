// =========================================================
// MÓDULO DE PROFESORES
// =========================================================

let profesores = [];

async function cargarProfesores() {
    try {
        profesores = await resolver(sb.from('profesores').select('*').order('id'));
    } catch (error) {
        avisarError(error);
    }
}

// Muestra u oculta el formulario y ajusta el título según el rol
function configurarVistaProfesores() {
    const adminMode = rolActual === 'admin';
    document.getElementById('formulario-profesor-box').classList.toggle('oculto', !adminMode);
    document.getElementById('titulo-seccion-profesores').textContent = adminMode ? 'Gestión de la Plana Docente' : 'Plana Docente';
}

async function agregarProfesor(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-profesor').value.trim();
    const especialidad = document.getElementById('especialidad-profesor').value.trim();
    const descripcion = document.getElementById('desc-profesor').value.trim();
    const archivo = document.getElementById('foto-profesor').files[0];

    if (!nombre || !especialidad || !descripcion || !archivo) return;

    let ruta = null;
    try {
        ruta = await subirArchivo('imagenes', archivo);
        await resolver(sb.from('profesores').insert({ nombre, especialidad, descripcion, foto: ruta }));
    } catch (error) {
        if (ruta) await borrarArchivos('imagenes', [ruta]);
        return avisarError(error);
    }

    document.getElementById('form-profesor').reset();
    await cargarProfesores();
    actualizarInterfaz();
}

async function eliminarProfesor(id) {
    if (rolActual !== 'admin') return;
    const profesor = profesores.find(p => p.id === id);
    if (!profesor) return;
    if (!confirm(`¿Eliminar al profesor "${profesor.nombre}"?`)) return;

    try {
        await resolver(sb.from('profesores').delete().eq('id', id));
        await borrarArchivos('imagenes', [profesor.foto]);
    } catch (error) {
        return avisarError(error);
    }

    await cargarProfesores();
    actualizarInterfaz();
}

// Llena el select del formulario de cursos
function llenarSelectProfesores() {
    const select = document.getElementById('profesor-curso');
    if (!select) return;
    select.innerHTML = '<option value="">-- Selecciona un profesor --</option>';
    profesores.forEach(p => {
        select.innerHTML += `<option value="${esc(p.nombre)}">${esc(p.nombre)} (${esc(p.especialidad)})</option>`;
    });
}

// Dibuja las tarjetas de la plana docente
function renderizarProfesores() {
    const adminMode = rolActual === 'admin';
    const contenedor = document.getElementById('lista-profesores');
    contenedor.innerHTML = profesores.length === 0 ? '<p>No hay profesores registrados.</p>' : '';

    profesores.forEach(p => {
        const botonEliminar = adminMode ? `<button type="button" class="boton-eliminar" onclick="eliminarProfesor(${p.id})">Eliminar Profesor</button>` : '';
        contenedor.innerHTML += `
            <div class="tarjeta-profesor">
                <div class="cabecera-tarjeta-profesor">
                    <img src="${esc(urlImagen(p.foto))}" alt="Foto" class="foto-profesor-cuadrada">
                    <div>
                        <h4>${esc(p.nombre)}</h4>
                        <span class="etiqueta-curso">${esc(p.especialidad)}</span>
                    </div>
                </div>
                <p>${esc(p.descripcion)}</p>
                ${botonEliminar}
            </div>`;
    });
}
