// =========================================================
// MÓDULO DE PROFESORES - SUPABASE (public.profesores + bucket imagenes)
// =========================================================

let profesores = [];       // solo los del apartado actual
let todosProfesores = [];  // todos (universitario + preuniversitario)

function obtenerClienteProfesores() {
    return window.TeleAcademyCloud.getClient();
}

async function cargarProfesoresDesdeNube() {
    try {
        const sb = obtenerClienteProfesores();
        const { data, error } = await sb
            .from('profesores')
            .select('*')
            .order('id', { ascending: true });

        if (error) throw error;

        todosProfesores = Array.isArray(data)
            ? data.map(p => ({
                id: p.id,
                nombre: p.nombre || '',
                especialidad: p.especialidad || '',
                descripcion: p.descripcion || '',
                foto: p.foto_url || 'images/logo1.jpg',
                nivel: p.nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario'
            }))
            : [];
    } catch (err) {
        console.error('Error al cargar profesores desde Supabase:', err);
        todosProfesores = [];
    }

    const nivel = typeof nivelActual !== 'undefined' ? nivelActual : 'universitario';
    profesores = todosProfesores.filter(p => p.nivel === nivel);

    return profesores;
}

function configurarVistaProfesores() {
    const adminMode = rolActual === 'admin';
    document.getElementById('formulario-profesor-box').classList.toggle('oculto', !adminMode);
    const apartado = typeof nivelActual !== 'undefined' ? ` — ${NOMBRES_NIVEL[nivelActual]}` : '';
    document.getElementById('titulo-seccion-profesores').textContent = (adminMode ? 'Gestión de la Plana Docente' : 'Plana Docente') + apartado;
}

async function agregarProfesor(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-profesor').value.trim();
    const especialidad = document.getElementById('especialidad-profesor').value.trim();
    const descripcion = document.getElementById('desc-profesor').value.trim();
    const archivo = document.getElementById('foto-profesor').files[0];

    if (!nombre || !especialidad || !descripcion || !archivo) return;

    try {
        const bucketImg = window.TeleAcademyCloud.buckets.imagenes;
        const safeName = window.TeleAcademyCloud.sanitizeFileName(archivo.name);
        const rutaArchivo = `profesores/${Date.now()}-${safeName}`;
        const subida = await window.TeleAcademyCloud.uploadFile(bucketImg, rutaArchivo, archivo);

        const sb = obtenerClienteProfesores();
        const { error } = await sb
            .from('profesores')
            .insert([{
                nombre,
                especialidad,
                descripcion,
                foto_url: subida.publicUrl || 'images/logo1.jpg',
                nivel: nivelActual
            }]);

        if (error) throw error;

        document.getElementById('form-profesor').reset();
        await cargarProfesoresDesdeNube();
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al guardar profesor en Supabase:', err);
        alert('No se pudo guardar el profesor: ' + (err.message || err) + avisoFaltaColumnaNivel(err));
    }
}

async function eliminarProfesor(id) {
    if (rolActual !== 'admin') return;
    const profesor = profesores.find(p => Number(p.id) === Number(id));
    if (!profesor) return;
    if (!confirm(`¿Eliminar al profesor "${profesor.nombre}"?`)) return;

    try {
        if (profesor.foto) {
            await window.TeleAcademyCloud.deleteFileByUrl(
                window.TeleAcademyCloud.buckets.imagenes,
                profesor.foto
            );
        }

        const sb = obtenerClienteProfesores();
        const { error } = await sb
            .from('profesores')
            .delete()
            .eq('id', profesor.id);

        if (error) throw error;

        await cargarProfesoresDesdeNube();
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al eliminar profesor en Supabase:', err);
        alert('No se pudo eliminar el profesor: ' + (err.message || err));
    }
}

function llenarSelectProfesores() {
    const select = document.getElementById('profesor-curso');
    if (!select) return;
    select.innerHTML = '<option value="">-- Selecciona un profesor --</option>';
    profesores.forEach(p => {
        select.innerHTML += `<option value="${esc(p.nombre)}">${esc(p.nombre)} (${esc(p.especialidad)})</option>`;
    });
}

function renderizarProfesores() {
    const adminMode = rolActual === 'admin';
    const contenedor = document.getElementById('lista-profesores');
    if (!contenedor) return;

    contenedor.innerHTML = profesores.length === 0 ? '<p>No hay profesores registrados.</p>' : '';

    profesores.forEach(p => {
        const botonEliminar = adminMode
            ? `<button type="button" class="boton-eliminar" onclick="eliminarProfesor(${p.id})">Eliminar Profesor</button>`
            : '';
        contenedor.innerHTML += `
            <div class="tarjeta-profesor">
                <div class="cabecera-tarjeta-profesor">
                    <img src="${esc(p.foto || 'images/logo1.jpg')}" alt="Foto" class="foto-profesor-cuadrada">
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