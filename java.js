// =========================================================
// MÓDULO PRINCIPAL - SUPABASE (carreras, cursos, pdfs, imagenes)
// =========================================================

let rolActual = '';
let nombreAlumnoActual = '';
let cursoActualEditandoId = null;
let tipoBloqueActual = null;
let indiceBloqueEditando = null;

// Estado de pestañas (carreras)
let carreraActualId = null;
let seccionActual = 'seccion-cursos';
let carreraEditandoId = null;

let carreras = [];
let cursos = [];

function obtenerClientePrincipal() {
    return window.TeleAcademyCloud.getClient();
}

function normalizarCursoDesdeDb(c) {
    return {
        id: c.id,
        carreraId: Number(c.carrera_id),
        nombre: c.nombre || '',
        horario: c.horario || '',
        profesor: c.profesor || '',
        tienePdf: Boolean(c.tiene_pdf && c.pdf_url),
        nombrePdf: c.nombre_pdf || '',
        pdfUrl: c.pdf_url || '',
        contenidoBloques: Array.isArray(c.contenido_bloques) ? c.contenido_bloques : []
    };
}

async function cargarDatosDesdeNube() {
    try {
        const sb = obtenerClientePrincipal();

        const [resCarreras, resCursos] = await Promise.all([
            sb.from('carreras').select('id, nombre').order('id', { ascending: true }),
            sb.from('cursos')
                .select('id, carrera_id, nombre, horario, profesor, tiene_pdf, nombre_pdf, pdf_url, contenido_bloques')
                .order('id', { ascending: true })
        ]);

        if (resCarreras.error) throw resCarreras.error;
        if (resCursos.error) throw resCursos.error;

        carreras = Array.isArray(resCarreras.data) ? resCarreras.data : [];
        cursos = Array.isArray(resCursos.data) ? resCursos.data.map(normalizarCursoDesdeDb) : [];

        if (typeof cargarProfesoresDesdeNube === 'function') {
            await cargarProfesoresDesdeNube();
        }
        if (typeof cargarListaEstudiantes === 'function') {
            await cargarListaEstudiantes();
        }

        if (!carreraActualId || !carreras.some(c => Number(c.id) === Number(carreraActualId))) {
            carreraActualId = carreras.length ? Number(carreras[0].id) : null;
        }
    } catch (err) {
        console.error('Error al cargar datos desde Supabase:', err);
    }
}

function esc(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

async function ingresarComo(rol, nombreAlumno = '') {
    rolActual = rol;
    nombreAlumnoActual = nombreAlumno;
    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rol === 'admin';
    const etiquetaRol = document.getElementById('etiqueta-rol');
    etiquetaRol.textContent = adminMode
        ? `Modo: Fundador${nombreAlumno ? ` (${nombreAlumno})` : ''}`
        : `Estudiante: ${nombreAlumno}`;
    etiquetaRol.style.backgroundColor = adminMode ? '#8a1423' : '#c02838';

    if (!adminMode && typeof bloquearMonitoreoAlumnos === 'function') {
        bloquearMonitoreoAlumnos();
    }

    await cargarDatosDesdeNube();

    configurarVistaProfesores();

    if (adminMode) {
        renderizarEstudiantesAdmin();
        if (typeof actualizarVistaMonitoreo === 'function') actualizarVistaMonitoreo();
    }

    cerrarVisorPDF();
    cerrarEditorCurso();

    carreraActualId = carreras.length ? Number(carreras[0].id) : null;
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function cerrarSesion() {
    sessionStorage.removeItem('teleacademy_sesion');
    nombreAlumnoActual = '';
    rolActual = '';
    if (typeof bloquearMonitoreoAlumnos === 'function') {
        bloquearMonitoreoAlumnos();
    }
    cerrarVisorPDF();
    cerrarEditorCurso();
    cerrarModalCarrera();
    cerrarModalBloque();
    document.getElementById('panel-principal').classList.add('oculto');
    document.getElementById('pantalla-inicio').classList.remove('oculto');
}

function cambiarSeccion(idSeccion) {
    seccionActual = idSeccion;
    ['seccion-cursos', 'seccion-profesores', 'seccion-estudiantes'].forEach(sec => {
        document.getElementById(sec).classList.toggle('oculto', sec !== idSeccion);
    });
    cerrarEditorCurso();
    cerrarVisorPDF();
    renderizarPestanas();
    guardarSesion();
}

// =========================================================
// PESTAÑAS DINÁMICAS (CARRERAS)
// =========================================================
function renderizarPestanas() {
    const ul = document.getElementById('lista-pestanas');
    if (!ul) return;
    const admin = rolActual === 'admin';
    let html = '';

    carreras.forEach(c => {
        const activo = seccionActual === 'seccion-cursos' && Number(c.id) === Number(carreraActualId);
        html += `<li><a href="#" class="${activo ? 'activo' : ''}" onclick="seleccionarCarrera(${c.id}); return false;">${esc(c.nombre)}</a></li>`;
    });

    if (admin) {
        html += `<li><a href="#" class="pestana-agregar" onclick="abrirModalCarrera(); return false;">➕ Añadir pestaña</a></li>`;
    }

    html += `<li><a href="#" class="${seccionActual === 'seccion-profesores' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-profesores'); return false;">Plana Docente</a></li>`;

    if (admin) {
        html += `<li><a href="#" class="${seccionActual === 'seccion-estudiantes' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-estudiantes'); return false;">Gestión de Alumnos</a></li>`;
    }

    ul.innerHTML = html;
}

function seleccionarCarrera(id) {
    carreraActualId = Number(id);
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function abrirModalCarrera(id = null) {
    if (rolActual !== 'admin') return;
    carreraEditandoId = id;
    document.getElementById('form-carrera').reset();

    const carrera = id !== null ? carreras.find(c => Number(c.id) === Number(id)) : null;
    document.getElementById('modal-titulo-carrera').textContent = carrera ? 'Renombrar Pestaña' : 'Añadir Pestaña';
    if (carrera) document.getElementById('input-nombre-carrera').value = carrera.nombre;

    document.getElementById('modal-carrera').classList.remove('oculto');
    document.getElementById('input-nombre-carrera').focus();
}

function cerrarModalCarrera() {
    document.getElementById('modal-carrera').classList.add('oculto');
    carreraEditandoId = null;
}

async function guardarCarrera(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('input-nombre-carrera').value.trim();
    if (!nombre) return;

    const repetido = carreras.some(
        c => c.nombre.toLowerCase() === nombre.toLowerCase() && Number(c.id) !== Number(carreraEditandoId)
    );
    if (repetido) {
        alert('Ya existe una pestaña con ese nombre.');
        return;
    }

    try {
        const sb = obtenerClientePrincipal();

        if (carreraEditandoId !== null) {
            const { error } = await sb
                .from('carreras')
                .update({ nombre })
                .eq('id', carreraEditandoId);
            if (error) throw error;
        } else {
            const { data, error } = await sb
                .from('carreras')
                .insert([{ nombre }])
                .select('id')
                .single();
            if (error) throw error;
            if (data?.id) carreraActualId = Number(data.id);
        }

        await cargarDatosDesdeNube();
        cerrarModalCarrera();
        cambiarSeccion('seccion-cursos');
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al guardar carrera en Supabase:', err);
        alert('No se pudo guardar la pestaña: ' + (err.message || err));
    }
}

function renombrarCarreraActual() {
    if (carreraActualId !== null) abrirModalCarrera(carreraActualId);
}

function eliminarCarreraActual() {
    if (carreraActualId !== null) eliminarCarrera(carreraActualId);
}

async function eliminarCarrera(id) {
    if (rolActual !== 'admin') return;
    const carrera = carreras.find(c => Number(c.id) === Number(id));
    if (!carrera) return;

    const cursosDeCarrera = cursos.filter(c => Number(c.carreraId) === Number(id));
    const aviso = cursosDeCarrera.length > 0
        ? `¿Eliminar la pestaña "${carrera.nombre}"? También se eliminarán sus ${cursosDeCarrera.length} curso(s) con sus PDFs y contenido.`
        : `¿Eliminar la pestaña "${carrera.nombre}"?`;
    if (!confirm(aviso)) return;

    try {
        for (const curso of cursosDeCarrera) {
            if (curso.pdfUrl) {
                await window.TeleAcademyCloud.deleteFileByUrl(
                    window.TeleAcademyCloud.buckets.pdfs,
                    curso.pdfUrl
                );
            }
        }

        const sb = obtenerClientePrincipal();
        const { error } = await sb
            .from('carreras')
            .delete()
            .eq('id', carrera.id);
        if (error) throw error;

        carreraActualId = null;
        await cargarDatosDesdeNube();
        cerrarVisorPDF();
        cerrarEditorCurso();
        cambiarSeccion('seccion-cursos');
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al eliminar carrera en Supabase:', err);
        alert('No se pudo eliminar la pestaña: ' + (err.message || err));
    }
}

// =========================================================
// GESTIÓN DE CURSOS
// =========================================================
async function agregarCurso(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;
    if (carreraActualId === null) {
        alert('Primero crea una pestaña de carrera.');
        return;
    }

    const nombre = document.getElementById('nombre-curso').value.trim();
    const horario = document.getElementById('horario-curso').value.trim();
    const profesor = document.getElementById('profesor-curso').value;
    const archivoPdf = document.getElementById('pdf-curso').files[0];

    if (!nombre || !horario || !profesor || !archivoPdf) return;

    try {
        const bucketPdfs = window.TeleAcademyCloud.buckets.pdfs;
        const safeName = window.TeleAcademyCloud.sanitizeFileName(archivoPdf.name);
        const rutaPdf = `cursos/${Date.now()}-${safeName}`;
        const subidaPdf = await window.TeleAcademyCloud.uploadFile(bucketPdfs, rutaPdf, archivoPdf);

        const bloquesIniciales = [
            { tipo: 'heading', nivel: 'h1', texto: `Bienvenido a ${nombre}` },
            { tipo: 'paragraph', texto: 'Consulta los temas de estudio y recursos multimedia disponibles.' }
        ];

        const sb = obtenerClientePrincipal();
        const { error } = await sb
            .from('cursos')
            .insert([{
                carrera_id: Number(carreraActualId),
                nombre,
                horario,
                profesor,
                tiene_pdf: Boolean(subidaPdf.publicUrl),
                nombre_pdf: archivoPdf.name,
                pdf_url: subidaPdf.publicUrl || '',
                contenido_bloques: bloquesIniciales
            }]);

        if (error) throw error;

        document.getElementById('form-curso').reset();
        await cargarDatosDesdeNube();
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al crear curso en Supabase:', err);
        alert('No se pudo guardar el curso: ' + (err.message || err));
    }
}

async function eliminarCurso(id) {
    if (rolActual !== 'admin') return;
    const curso = cursos.find(c => Number(c.id) === Number(id));
    if (!curso) return;
    if (!confirm(`¿Eliminar el curso "${curso.nombre}"?`)) return;

    try {
        if (curso.pdfUrl) {
            await window.TeleAcademyCloud.deleteFileByUrl(
                window.TeleAcademyCloud.buckets.pdfs,
                curso.pdfUrl
            );
        }

        const sb = obtenerClientePrincipal();
        const { error } = await sb
            .from('cursos')
            .delete()
            .eq('id', curso.id);

        if (error) throw error;

        await cargarDatosDesdeNube();
        cerrarVisorPDF();
        cerrarEditorCurso();
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al eliminar curso en Supabase:', err);
        alert('No se pudo eliminar el curso: ' + (err.message || err));
    }
}

async function persistirBloquesCurso(curso) {
    const sb = obtenerClientePrincipal();
    const { error } = await sb
        .from('cursos')
        .update({ contenido_bloques: curso.contenidoBloques || [] })
        .eq('id', curso.id);

    if (error) throw error;
}

// =========================================================
// EDITOR DINÁMICO DE CONTENIDO
// =========================================================
function abrirEditorCurso(idCurso) {
    const curso = cursos.find(c => Number(c.id) === Number(idCurso));
    if (!curso) return;

    cursoActualEditandoId = Number(idCurso);
    document.getElementById('titulo-curso-enriquecido').textContent = curso.nombre;

    const adminMode = rolActual === 'admin';
    document.getElementById('panel-controles-admin').classList.toggle('oculto', !adminMode);
    document.getElementById('etiqueta-modo-editor').textContent = adminMode
        ? 'MODO FUNDADOR (CREAR / EDITAR)'
        : 'MODO ESTUDIANTE (MATERIAL DE ESTUDIO)';

    renderizarBloquesContenido(curso);

    document.getElementById('contenedor-visor-pdf').classList.add('oculto');
    document.getElementById('contenedor-editor-curso').classList.remove('oculto');
    document.getElementById('contenedor-editor-curso').scrollIntoView({ behavior: 'smooth' });
}

function cerrarEditorCurso() {
    document.getElementById('contenedor-editor-curso').classList.add('oculto');
    cursoActualEditandoId = null;
}

function renderizarBloquesContenido(curso) {
    const lienzo = document.getElementById('lienzo-contenido-curso');
    lienzo.innerHTML = '';

    if (!curso.contenidoBloques || curso.contenidoBloques.length === 0) {
        lienzo.innerHTML = '<p style="color: #777; font-style: italic;">Aún no hay contenido estructurado para este curso.</p>';
        return;
    }

    const adminMode = rolActual === 'admin';

    curso.contenidoBloques.forEach((bloque, index) => {
        let contenidoHtml = '';

        if (bloque.tipo === 'heading') {
            const nivel = bloque.nivel || 'h3';
            contenidoHtml = `<${nivel} class="bloque-render-${nivel}">${esc(bloque.texto)}</${nivel}>`;
        } else if (bloque.tipo === 'paragraph') {
            contenidoHtml = `<p class="bloque-render-paragraph">${esc(bloque.texto)}</p>`;
        } else if (bloque.tipo === 'image') {
            contenidoHtml = `
                <div class="bloque-render-image-container">
                    <img src="${esc(bloque.url)}" alt="Imagen de estudio" class="bloque-render-image">
                </div>`;
        }

        if (adminMode) {
            lienzo.innerHTML += `
                <div class="bloque-item-admin">
                    <div class="barra-acciones-bloque">
                        ${bloque.tipo !== 'image' ? `<button type="button" class="boton-accion-bloq editar" onclick="editarBloque(${index})">Editar</button>` : ''}
                        <button type="button" class="boton-accion-bloq eliminar" onclick="eliminarBloque(${index})">Eliminar</button>
                    </div>
                    ${contenidoHtml}
                </div>`;
        } else {
            lienzo.innerHTML += contenidoHtml;
        }
    });
}

function abrirModalBloque(tipo, indice = null) {
    tipoBloqueActual = tipo;
    indiceBloqueEditando = indice;

    const modal = document.getElementById('modal-bloque');
    const campoSelectNivel = document.getElementById('campo-select-nivel');
    const campoTexto = document.getElementById('campo-texto-bloque');
    const campoImagen = document.getElementById('campo-imagen-bloque');
    const tituloModal = document.getElementById('modal-titulo-bloque');
    const labelInput = document.getElementById('label-input-bloque');

    document.getElementById('form-agregar-bloque').reset();

    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));

    if (tipo === 'heading') {
        tituloModal.textContent = indice !== null ? 'Editar Encabezado' : 'Agregar Encabezado';
        labelInput.textContent = 'Texto del Encabezado:';
        campoSelectNivel.classList.remove('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (indice !== null && curso?.contenidoBloques[indice]) {
            document.getElementById('select-nivel-heading').value = curso.contenidoBloques[indice].nivel || 'h3';
            document.getElementById('input-contenido-bloque').value = curso.contenidoBloques[indice].texto;
        }
    } else if (tipo === 'paragraph') {
        tituloModal.textContent = indice !== null ? 'Editar Párrafo' : 'Agregar Párrafo';
        labelInput.textContent = 'Texto del Párrafo:';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (indice !== null && curso?.contenidoBloques[indice]) {
            document.getElementById('input-contenido-bloque').value = curso.contenidoBloques[indice].texto;
        }
    } else if (tipo === 'image') {
        tituloModal.textContent = 'Agregar Imagen Ilustrativa';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.add('oculto');
        campoImagen.classList.remove('oculto');
    }

    modal.classList.remove('oculto');
}

function cerrarModalBloque() {
    document.getElementById('modal-bloque').classList.add('oculto');
    tipoBloqueActual = null;
    indiceBloqueEditando = null;
}

async function guardarBloqueContenido(e) {
    e.preventDefault();
    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));
    if (!curso) return;

    if (!Array.isArray(curso.contenidoBloques)) curso.contenidoBloques = [];

    try {
        if (tipoBloqueActual === 'heading') {
            const nivel = document.getElementById('select-nivel-heading').value;
            const texto = document.getElementById('input-contenido-bloque').value.trim();
            if (!texto) return;

            if (indiceBloqueEditando !== null) {
                curso.contenidoBloques[indiceBloqueEditando] = { tipo: 'heading', nivel, texto };
            } else {
                curso.contenidoBloques.push({ tipo: 'heading', nivel, texto });
            }

            await persistirBloquesCurso(curso);
            cerrarModalBloque();
            renderizarBloquesContenido(curso);
        } else if (tipoBloqueActual === 'paragraph') {
            const texto = document.getElementById('input-contenido-bloque').value.trim();
            if (!texto) return;

            if (indiceBloqueEditando !== null) {
                curso.contenidoBloques[indiceBloqueEditando] = { tipo: 'paragraph', texto };
            } else {
                curso.contenidoBloques.push({ tipo: 'paragraph', texto });
            }

            await persistirBloquesCurso(curso);
            cerrarModalBloque();
            renderizarBloquesContenido(curso);
        } else if (tipoBloqueActual === 'image') {
            const inputArchivoImg = document.getElementById('input-imagen-bloque');
            if (inputArchivoImg.files.length === 0) return;

            const archivo = inputArchivoImg.files[0];
            const bucketImg = window.TeleAcademyCloud.buckets.imagenes;
            const safeName = window.TeleAcademyCloud.sanitizeFileName(archivo.name);
            const rutaImg = `cursos/${curso.id}/${Date.now()}-${safeName}`;
            const subida = await window.TeleAcademyCloud.uploadFile(bucketImg, rutaImg, archivo);

            curso.contenidoBloques.push({ tipo: 'image', url: subida.publicUrl });
            await persistirBloquesCurso(curso);
            cerrarModalBloque();
            renderizarBloquesContenido(curso);
        }
    } catch (err) {
        console.error('Error al guardar bloque de contenido en Supabase:', err);
        alert('No se pudo guardar el bloque: ' + (err.message || err));
    }
}

function editarBloque(index) {
    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));
    if (!curso || !curso.contenidoBloques[index]) return;

    const bloque = curso.contenidoBloques[index];
    abrirModalBloque(bloque.tipo, index);
}

async function eliminarBloque(index) {
    if (!confirm('¿Estás seguro de eliminar este elemento?')) return;
    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));
    if (!curso) return;

    try {
        curso.contenidoBloques.splice(index, 1);
        await persistirBloquesCurso(curso);
        renderizarBloquesContenido(curso);
    } catch (err) {
        console.error('Error al eliminar bloque en Supabase:', err);
        alert('No se pudo eliminar el bloque: ' + (err.message || err));
    }
}

// =========================================================
// VISOR DE PDF GUÍA
// =========================================================
function verPdfCurso(idCurso) {
    const curso = cursos.find(c => Number(c.id) === Number(idCurso));
    if (!curso || !curso.pdfUrl) {
        return alert('No se encontró el archivo PDF adjunto.');
    }

    document.getElementById('titulo-pdf-actual').textContent = `${curso.nombre} — (${curso.nombrePdf || 'Documento.pdf'})`;
    document.getElementById('iframe-pdf').src = curso.pdfUrl;

    cerrarEditorCurso();
    const visor = document.getElementById('contenedor-visor-pdf');
    visor.classList.remove('oculto');
    visor.scrollIntoView({ behavior: 'smooth' });
}

function cerrarVisorPDF() {
    document.getElementById('contenedor-visor-pdf').classList.add('oculto');
    document.getElementById('iframe-pdf').src = '';
}

// =========================================================
// RENDERIZADO GENERAL
// =========================================================
function actualizarInterfaz() {
    guardarSesion();

    const adminMode = rolActual === 'admin';
    const carrera = carreras.find(c => Number(c.id) === Number(carreraActualId)) || null;

    renderizarPestanas();

    llenarSelectProfesores();
    renderizarProfesores();

    const tituloCursos = document.getElementById('titulo-seccion-cursos');
    if (carrera) {
        tituloCursos.textContent = adminMode
            ? `Catálogo y Contenido — ${carrera.nombre}`
            : `Mis Cursos — ${carrera.nombre}`;
    } else {
        tituloCursos.textContent = 'Catálogo y Contenido Académico';
    }
    document.getElementById('formulario-curso-box').classList.toggle('oculto', !(adminMode && carrera));
    document.getElementById('barra-carrera-admin').classList.toggle('oculto', !(adminMode && carrera));
    document.getElementById('etiqueta-carrera-actual').textContent = carrera ? `Pestaña actual: ${carrera.nombre}` : '';

    const tbodyCursos = document.getElementById('lista-cursos');
    document.querySelectorAll('.col-admin').forEach(el => el.classList.toggle('oculto', !adminMode));

    const cursosVisibles = cursos.filter(c => Number(c.carreraId) === Number(carreraActualId));
    const columnas = adminMode ? 5 : 4;

    if (!carrera) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">${adminMode ? 'No hay pestañas de carrera. Usa "➕ Añadir pestaña" para crear una.' : 'Aún no hay carreras disponibles.'}</td></tr>`;
    } else if (cursosVisibles.length === 0) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">No hay cursos registrados en esta carrera.</td></tr>`;
    } else {
        tbodyCursos.innerHTML = '';
        cursosVisibles.forEach(c => {
            const botonPdf = c.tienePdf && c.pdfUrl
                ? `<button type="button" class="boton-ver-pdf" onclick="verPdfCurso(${c.id})">📄 Ver Guía PDF</button>`
                : `<span class="sin-pdf">Sin PDF</span>`;
            const botonContenido = `<button type="button" class="boton-editar-curso" onclick="abrirEditorCurso(${c.id})">${adminMode ? '✏️ Editar Contenido' : '📖 Ver Contenido'}</button>`;
            const botonEliminar = adminMode
                ? `<button type="button" class="boton-eliminar" onclick="eliminarCurso(${c.id})">Eliminar</button>`
                : '';

            tbodyCursos.innerHTML += `
                <tr>
                    <td><strong>${esc(c.nombre)}</strong></td>
                    <td>${esc(c.horario)}</td>
                    <td>${esc(c.profesor)}</td>
                    <td>
                        <div class="grupo-botones-tabla">
                            ${botonPdf}
                            ${botonContenido}
                        </div>
                    </td>
                    ${adminMode ? `<td>${botonEliminar}</td>` : ''}
                </tr>`;
        });
    }
}

// =========================================================
// PERSISTENCIA DE SESIÓN (sobrevive a F5)
// =========================================================
function guardarSesion() {
    if (!rolActual) return;
    sessionStorage.setItem('teleacademy_sesion', JSON.stringify({
        rol: rolActual,
        nombreAlumno: nombreAlumnoActual,
        carreraId: carreraActualId,
        seccion: seccionActual
    }));
}

async function restaurarSesion() {
    let datos = null;
    try {
        datos = JSON.parse(sessionStorage.getItem('teleacademy_sesion'));
    } catch (e) {
        datos = null;
    }
    if (!datos || !datos.rol) return;

    rolActual = datos.rol;
    nombreAlumnoActual = datos.nombreAlumno || '';

    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rolActual === 'admin';
    const etiquetaRol = document.getElementById('etiqueta-rol');
    etiquetaRol.textContent = adminMode
        ? `Modo: Fundador${nombreAlumnoActual ? ` (${nombreAlumnoActual})` : ''}`
        : `Estudiante: ${nombreAlumnoActual}`;
    etiquetaRol.style.backgroundColor = adminMode ? '#8a1423' : '#c02838';

    if (datos.carreraId !== null && datos.carreraId !== undefined) {
        carreraActualId = Number(datos.carreraId);
    }

    await cargarDatosDesdeNube();

    configurarVistaProfesores();
    if (adminMode) {
        renderizarEstudiantesAdmin();
        if (typeof actualizarVistaMonitoreo === 'function') actualizarVistaMonitoreo();
    }

    if (!carreraActualId || !carreras.some(c => Number(c.id) === Number(carreraActualId))) {
        carreraActualId = carreras.length ? Number(carreras[0].id) : null;
    }

    let seccion = datos.seccion || 'seccion-cursos';
    if (seccion === 'seccion-estudiantes' && !adminMode) seccion = 'seccion-cursos';

    seccionActual = seccion;
    ['seccion-cursos', 'seccion-profesores', 'seccion-estudiantes'].forEach(sec => {
        document.getElementById(sec).classList.toggle('oculto', sec !== seccionActual);
    });

    actualizarInterfaz();
}

restaurarSesion();