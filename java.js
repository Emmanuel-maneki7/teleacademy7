// =========================================================
// MÓDULO PRINCIPAL - SUPABASE (carreras, cursos, pdfs, imagenes)
// =========================================================

let rolActual = '';
let nombreAlumnoActual = '';
let idCuentaActual = null; // id en la tabla estudiantes (null para el fundador)

const SECCIONES = ['seccion-cursos', 'seccion-profesores', 'seccion-estudiantes', 'seccion-tarjeta'];
let cursoActualEditandoId = null;
let cursoDatosEditandoId = null;
let tipoBloqueActual = null;
let indiceBloqueEditando = null;
let filtroBusquedaCursos = '';

// Estado de pestañas (carreras)
let carreraActualId = null;
let seccionActual = 'seccion-cursos';
let carreraEditandoId = null;

let carreras = [];      // solo las del apartado actual
let todasCarreras = []; // todas (universitario + preuniversitario)
let cursos = [];

// Apartado actual: 'universitario' o 'preuniversitario'
let nivelActual = 'universitario';
const NOMBRES_NIVEL = { universitario: 'Universitario', preuniversitario: 'Preuniversitario' };

function nivelDe(registro) {
    return registro && registro.nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario';
}

// Deja en "carreras" y "profesores" solo lo del apartado actual
function aplicarFiltroNivel() {
    carreras = todasCarreras.filter(c => nivelDe(c) === nivelActual);
    if (typeof todosProfesores !== 'undefined') {
        profesores = todosProfesores.filter(p => nivelDe(p) === nivelActual);
    }
    if (!carreraActualId || !carreras.some(c => Number(c.id) === Number(carreraActualId))) {
        carreraActualId = carreras.length ? Number(carreras[0].id) : null;
    }
}

function avisoFaltaColumnaNivel(err) {
    const msg = String(err?.message || err);
    return /nivel/i.test(msg) && /column|schema cache/i.test(msg)
        ? '\n\nFalta la columna "nivel" en Supabase. Ejecuta el script niveles.sql en el SQL Editor.'
        : '';
}

function obtenerClientePrincipal() {
    return window.TeleAcademyCloud.getClient();
}

// =========================================================
// MODO OSCURO PERSISTENTE
// =========================================================
function aplicarTemaGuardado() {
    const guardado = localStorage.getItem('teleacademy_modo_oscuro');
    // Sin preferencia guardada, se respeta el tema del sistema operativo
    const oscuro = guardado === null
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : guardado === '1';
    document.body.classList.toggle('modo-oscuro', oscuro);
    const btn = document.getElementById('btn-modo-oscuro');
    if (btn) {
        btn.textContent = oscuro ? '☀️ Modo Claro' : '🌙 Modo Oscuro';
    }
}

function alternarModoOscuro() {
    const activo = !document.body.classList.contains('modo-oscuro');
    localStorage.setItem('teleacademy_modo_oscuro', activo ? '1' : '0');
    aplicarTemaGuardado();
}

aplicarTemaGuardado();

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
            sb.from('carreras').select('*').order('id', { ascending: true }),
            sb.from('cursos')
                .select('id, carrera_id, nombre, horario, profesor, tiene_pdf, nombre_pdf, pdf_url, contenido_bloques')
                .order('id', { ascending: true })
        ]);

        if (resCarreras.error) throw resCarreras.error;
        if (resCursos.error) throw resCursos.error;

        todasCarreras = Array.isArray(resCarreras.data)
            ? resCarreras.data.map(c => ({ id: c.id, nombre: c.nombre || '', nivel: nivelDe(c) }))
            : [];
        cursos = Array.isArray(resCursos.data) ? resCursos.data.map(normalizarCursoDesdeDb) : [];

        if (typeof cargarProfesoresDesdeNube === 'function') {
            await cargarProfesoresDesdeNube();
        }
        if (typeof cargarListaEstudiantes === 'function') {
            await cargarListaEstudiantes();
        }

        aplicarFiltroNivel();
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

function actualizarCabeceraRol() {
    const adminMode = rolActual === 'admin';
    const etiquetaRol = document.getElementById('etiqueta-rol');
    etiquetaRol.textContent = adminMode
        ? `Modo: Fundador${nombreAlumnoActual ? ` (${nombreAlumnoActual})` : ''}`
        : `${NOMBRES_NIVEL[nivelActual]}: ${nombreAlumnoActual}`;
    etiquetaRol.classList.toggle('rol-admin', adminMode);
    etiquetaRol.classList.toggle('rol-estudiante', !adminMode);

    // Selector de apartado: solo lo ve el administrador
    document.getElementById('selector-nivel').classList.toggle('oculto', !adminMode);
    document.getElementById('btn-nivel-universitario').classList.toggle('activo', nivelActual === 'universitario');
    document.getElementById('btn-nivel-preuniversitario').classList.toggle('activo', nivelActual === 'preuniversitario');

    const descCursos = document.getElementById('desc-seccion-cursos');
    if (descCursos) {
        descCursos.textContent = `Apartado ${NOMBRES_NIVEL[nivelActual]}: consulta las materias programadas y accede al material de estudio.`;
    }
}

// El administrador cambia entre Universitario y Preuniversitario
function cambiarNivel(nivel) {
    if (rolActual !== 'admin' || nivel === nivelActual) return;
    nivelActual = nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario';
    carreraActualId = null;
    filtroBusquedaCursos = '';
    const inputBuscador = document.getElementById('buscador-cursos');
    if (inputBuscador) inputBuscador.value = '';

    aplicarFiltroNivel();
    actualizarCabeceraRol();
    configurarVistaProfesores();
    cerrarVisorPDF();
    cerrarEditorCurso();
    cerrarModalEditarCurso();
    renderizarEstudiantesAdmin();
    if (typeof renderizarTarjetasAdmin === 'function') renderizarTarjetasAdmin();

    cambiarSeccion(seccionActual === 'seccion-tarjeta' ? 'seccion-cursos' : seccionActual);
    actualizarInterfaz();
}

async function ingresarComo(rol, nombreAlumno = '', idCuenta = null, nivel = 'universitario') {
    rolActual = rol;
    nombreAlumnoActual = nombreAlumno;
    idCuentaActual = idCuenta;
    nivelActual = nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario';
    carreraActualId = null;
    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rol === 'admin';
    actualizarCabeceraRol();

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
    cerrarModalEditarCurso();

    aplicarFiltroNivel();
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function cerrarSesion() {
    sessionStorage.removeItem('teleacademy_sesion');
    nombreAlumnoActual = '';
    idCuentaActual = null;
    rolActual = '';
    filtroBusquedaCursos = '';
    if (typeof bloquearMonitoreoAlumnos === 'function') {
        bloquearMonitoreoAlumnos();
    }
    cerrarVisorPDF();
    cerrarEditorCurso();
    cerrarModalCarrera();
    cerrarModalBloque();
    cerrarModalEditarCurso();
    document.getElementById('panel-principal').classList.add('oculto');
    document.getElementById('selector-nivel').classList.add('oculto');
    document.getElementById('pantalla-inicio').classList.remove('oculto');
    nivelActual = 'universitario';
    if (typeof volverAElegirAcceso === 'function') volverAElegirAcceso();
}

function cambiarSeccion(idSeccion) {
    seccionActual = idSeccion;
    SECCIONES.forEach(sec => {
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

    if (rolActual === 'estudiante') {
        html += `<li><a href="#" class="${seccionActual === 'seccion-tarjeta' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-tarjeta'); return false;">🪪 Mi Tarjeta</a></li>`;
    }

    if (admin) {
        html += `<li><a href="#" class="${seccionActual === 'seccion-estudiantes' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-estudiantes'); return false;">Gestión de Alumnos</a></li>`;
    }

    ul.innerHTML = html;
}

function seleccionarCarrera(id) {
    carreraActualId = Number(id);
    filtroBusquedaCursos = '';
    const inputBuscador = document.getElementById('buscador-cursos');
    if (inputBuscador) inputBuscador.value = '';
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
                .insert([{ nombre, nivel: nivelActual }])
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
        alert('No se pudo guardar la pestaña: ' + (err.message || err) + avisoFaltaColumnaNivel(err));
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
// GESTIÓN DE CURSOS (CREAR, EDITAR DATOS/PDF, FILTRAR, ELIMINAR)
// =========================================================
function filtrarCursos() {
    const input = document.getElementById('buscador-cursos');
    filtroBusquedaCursos = input ? input.value.trim().toLowerCase() : '';
    actualizarInterfaz();
}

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

function abrirModalEditarCurso(idCurso) {
    if (rolActual !== 'admin') return;
    const curso = cursos.find(c => Number(c.id) === Number(idCurso));
    if (!curso) return;

    cursoDatosEditandoId = Number(idCurso);
    document.getElementById('form-editar-curso').reset();

    document.getElementById('edit-nombre-curso').value = curso.nombre;
    document.getElementById('edit-horario-curso').value = curso.horario;

    const selectEdit = document.getElementById('edit-profesor-curso');
    selectEdit.innerHTML = '<option value="">-- Selecciona un profesor --</option>';
    if (Array.isArray(profesores)) {
        profesores.forEach(p => {
            selectEdit.innerHTML += `<option value="${esc(p.nombre)}">${esc(p.nombre)} (${esc(p.especialidad)})</option>`;
        });
    }
    if (curso.profesor && !Array.from(selectEdit.options).some(o => o.value === curso.profesor)) {
        selectEdit.innerHTML += `<option value="${esc(curso.profesor)}">${esc(curso.profesor)}</option>`;
    }
    selectEdit.value = curso.profesor;

    const infoPdf = document.getElementById('edit-pdf-actual-info');
    infoPdf.textContent = curso.tienePdf && curso.nombrePdf
        ? `Archivo actual: ${curso.nombrePdf} (déjalo vacío para mantenerlo)`
        : 'Este curso aún no tiene PDF adjunto.';

    document.getElementById('modal-editar-curso').classList.remove('oculto');
}

function cerrarModalEditarCurso() {
    const modal = document.getElementById('modal-editar-curso');
    if (modal) modal.classList.add('oculto');
    cursoDatosEditandoId = null;
}

async function guardarEdicionCurso(e) {
    e.preventDefault();
    if (rolActual !== 'admin' || cursoDatosEditandoId === null) return;

    const curso = cursos.find(c => Number(c.id) === Number(cursoDatosEditandoId));
    if (!curso) return;

    const nombre = document.getElementById('edit-nombre-curso').value.trim();
    const horario = document.getElementById('edit-horario-curso').value.trim();
    const profesor = document.getElementById('edit-profesor-curso').value;
    const nuevoPdf = document.getElementById('edit-pdf-curso').files[0];

    if (!nombre || !horario || !profesor) return;

    try {
        let tienePdf = curso.tienePdf;
        let nombrePdf = curso.nombrePdf;
        let pdfUrl = curso.pdfUrl;

        if (nuevoPdf) {
            const bucketPdfs = window.TeleAcademyCloud.buckets.pdfs;
            if (curso.pdfUrl) {
                await window.TeleAcademyCloud.deleteFileByUrl(bucketPdfs, curso.pdfUrl);
            }
            const safeName = window.TeleAcademyCloud.sanitizeFileName(nuevoPdf.name);
            const rutaPdf = `cursos/${Date.now()}-${safeName}`;
            const subidaPdf = await window.TeleAcademyCloud.uploadFile(bucketPdfs, rutaPdf, nuevoPdf);

            tienePdf = Boolean(subidaPdf.publicUrl);
            nombrePdf = nuevoPdf.name;
            pdfUrl = subidaPdf.publicUrl || '';
        }

        const sb = obtenerClientePrincipal();
        const { error } = await sb
            .from('cursos')
            .update({
                nombre,
                horario,
                profesor,
                tiene_pdf: tienePdf,
                nombre_pdf: nombrePdf,
                pdf_url: pdfUrl
            })
            .eq('id', curso.id);

        if (error) throw error;

        await cargarDatosDesdeNube();
        cerrarModalEditarCurso();
        cerrarVisorPDF();
        actualizarInterfaz();
    } catch (err) {
        console.error('Error al editar curso en Supabase:', err);
        alert('No se pudo actualizar el curso: ' + (err.message || err));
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
// EDITOR DINÁMICO DE CONTENIDO (CON REORDENAMIENTO)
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
        lienzo.innerHTML = '<p class="texto-vacio">Aún no hay contenido estructurado para este curso.</p>';
        return;
    }

    const adminMode = rolActual === 'admin';
    const total = curso.contenidoBloques.length;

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
        } else if (bloque.tipo === 'pdf') {
            const titulo = bloque.titulo || bloque.nombre || 'Documento PDF';
            contenidoHtml = `
                <div class="bloque-render-pdf">
                    <div class="bloque-pdf-cabecera">
                        <span class="bloque-pdf-titulo">📄 ${esc(titulo)}</span>
                        <a href="${esc(bloque.url)}" target="_blank" rel="noopener noreferrer" class="boton-ver-pdf">↗ Abrir en pestaña nueva</a>
                    </div>
                    ${ES_DISPOSITIVO_MOVIL
                        ? `<div class="bloque-pdf-movil" data-pdf-url="${esc(bloque.url)}"></div>`
                        : `<iframe src="${esc(bloque.url)}" class="bloque-pdf-iframe" title="${esc(titulo)}"></iframe>`}
                </div>`;
        }

        if (adminMode) {
            const btnSubir = index > 0
                ? `<button type="button" class="boton-accion-bloq editar" title="Mover arriba" onclick="moverBloque(${index}, -1)">⬆️</button>`
                : '';
            const btnBajar = index < total - 1
                ? `<button type="button" class="boton-accion-bloq editar" title="Mover abajo" onclick="moverBloque(${index}, 1)">⬇️</button>`
                : '';

            lienzo.innerHTML += `
                <div class="bloque-item-admin">
                    <div class="barra-acciones-bloque">
                        ${btnSubir}
                        ${btnBajar}
                        ${bloque.tipo !== 'image' && bloque.tipo !== 'pdf' ? `<button type="button" class="boton-accion-bloq editar" onclick="editarBloque(${index})">Editar</button>` : ''}
                        <button type="button" class="boton-accion-bloq eliminar" onclick="eliminarBloque(${index})">Eliminar</button>
                    </div>
                    ${contenidoHtml}
                </div>`;
        } else {
            lienzo.innerHTML += contenidoHtml;
        }
    });

    if (ES_DISPOSITIVO_MOVIL) activarVisoresPdfMovil(lienzo);
}

async function moverBloque(index, direccion) {
    if (rolActual !== 'admin') return;
    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));
    if (!curso || !Array.isArray(curso.contenidoBloques)) return;

    const nuevoIndice = index + direccion;
    if (nuevoIndice < 0 || nuevoIndice >= curso.contenidoBloques.length) return;

    const copia = [...curso.contenidoBloques];
    const [movido] = copia.splice(index, 1);
    copia.splice(nuevoIndice, 0, movido);

    try {
        curso.contenidoBloques = copia;
        await persistirBloquesCurso(curso);
        renderizarBloquesContenido(curso);
    } catch (err) {
        console.error('Error al reordenar bloque en Supabase:', err);
        alert('No se pudo reordenar el bloque: ' + (err.message || err));
    }
}

function abrirModalBloque(tipo, indice = null) {
    tipoBloqueActual = tipo;
    indiceBloqueEditando = indice;

    const modal = document.getElementById('modal-bloque');
    const campoSelectNivel = document.getElementById('campo-select-nivel');
    const campoTexto = document.getElementById('campo-texto-bloque');
    const campoImagen = document.getElementById('campo-imagen-bloque');
    const campoPdf = document.getElementById('campo-pdf-bloque');
    const tituloModal = document.getElementById('modal-titulo-bloque');
    const labelInput = document.getElementById('label-input-bloque');

    document.getElementById('form-agregar-bloque').reset();

    const curso = cursos.find(c => Number(c.id) === Number(cursoActualEditandoId));
    campoPdf.classList.add('oculto');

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
    } else if (tipo === 'pdf') {
        tituloModal.textContent = 'Agregar Documento PDF';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.add('oculto');
        campoImagen.classList.add('oculto');
        campoPdf.classList.remove('oculto');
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
        } else if (tipoBloqueActual === 'pdf') {
            const inputPdf = document.getElementById('input-pdf-bloque');
            if (inputPdf.files.length === 0) {
                alert('Selecciona un archivo PDF.');
                return;
            }

            const archivo = inputPdf.files[0];
            if (archivo.type !== 'application/pdf' && !archivo.name.toLowerCase().endsWith('.pdf')) {
                alert('El archivo debe ser un PDF.');
                return;
            }

            const titulo = document.getElementById('input-titulo-pdf-bloque').value.trim();
            const bucketPdfs = window.TeleAcademyCloud.buckets.pdfs;
            const safeName = window.TeleAcademyCloud.sanitizeFileName(archivo.name);
            const rutaPdf = `bloques/${curso.id}/${Date.now()}-${safeName}`;
            const subida = await window.TeleAcademyCloud.uploadFile(bucketPdfs, rutaPdf, archivo);

            curso.contenidoBloques.push({
                tipo: 'pdf',
                url: subida.publicUrl,
                nombre: archivo.name,
                titulo: titulo || archivo.name.replace(/\.pdf$/i, '')
            });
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
        const eliminado = curso.contenidoBloques[index];
        if (eliminado?.tipo === 'image' && eliminado.url) {
            await window.TeleAcademyCloud.deleteFileByUrl(
                window.TeleAcademyCloud.buckets.imagenes,
                eliminado.url
            );
        } else if (eliminado?.tipo === 'pdf' && eliminado.url) {
            await window.TeleAcademyCloud.deleteFileByUrl(
                window.TeleAcademyCloud.buckets.pdfs,
                eliminado.url
            );
        }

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
    const iframePdf = document.getElementById('iframe-pdf');
    const visorMovil = document.getElementById('visor-pdf-movil');
    if (ES_DISPOSITIVO_MOVIL) {
        iframePdf.classList.add('oculto');
        iframePdf.src = '';
        visorMovil.classList.remove('oculto');
    } else {
        visorMovil.classList.add('oculto');
        iframePdf.classList.remove('oculto');
        iframePdf.src = curso.pdfUrl;
    }

    const linkNuevaPestana = document.getElementById('link-pdf-nueva-pestana');
    if (linkNuevaPestana) {
        linkNuevaPestana.href = curso.pdfUrl;
    }

    cerrarEditorCurso();
    const visor = document.getElementById('contenedor-visor-pdf');
    visor.classList.remove('oculto');
    if (ES_DISPOSITIVO_MOVIL) renderizarPdfEnContenedor(visorMovil, curso.pdfUrl);
    visor.scrollIntoView({ behavior: 'smooth' });
}

function cerrarVisorPDF() {
    document.getElementById('contenedor-visor-pdf').classList.add('oculto');
    document.getElementById('iframe-pdf').src = '';
    const visorMovil = document.getElementById('visor-pdf-movil');
    if (visorMovil) {
        visorMovil.dataset.token = '';
        visorMovil.innerHTML = '';
    }
    const linkNuevaPestana = document.getElementById('link-pdf-nueva-pestana');
    if (linkNuevaPestana) {
        linkNuevaPestana.href = '#';
    }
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
    if (typeof renderizarMiTarjeta === 'function') renderizarMiTarjeta();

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

    const cursosCarrera = cursos.filter(c => Number(c.carreraId) === Number(carreraActualId));
    const cursosVisibles = filtroBusquedaCursos
        ? cursosCarrera.filter(c =>
            c.nombre.toLowerCase().includes(filtroBusquedaCursos) ||
            c.profesor.toLowerCase().includes(filtroBusquedaCursos) ||
            c.horario.toLowerCase().includes(filtroBusquedaCursos)
        )
        : cursosCarrera;

    const columnas = adminMode ? 5 : 4;

    if (!carrera) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">${adminMode ? 'No hay pestañas de carrera. Usa "➕ Añadir pestaña" para crear una.' : 'Aún no hay carreras disponibles.'}</td></tr>`;
    } else if (cursosVisibles.length === 0) {
        const msgVacio = filtroBusquedaCursos
            ? 'No se encontraron cursos que coincidan con tu búsqueda.'
            : 'No hay cursos registrados en esta carrera.';
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">${msgVacio}</td></tr>`;
    } else {
        tbodyCursos.innerHTML = '';
        cursosVisibles.forEach(c => {
            const botonPdf = c.tienePdf && c.pdfUrl
                ? `<button type="button" class="boton-ver-pdf" onclick="verPdfCurso(${c.id})">📄 Ver PDF</button>
                   <a href="${esc(c.pdfUrl)}" target="_blank" rel="noopener noreferrer" class="boton-secundario" title="Abrir PDF en pestaña nueva">↗</a>`
                : `<span class="sin-pdf">Sin PDF</span>`;
            const botonContenido = `<button type="button" class="boton-editar-curso" onclick="abrirEditorCurso(${c.id})">${adminMode ? '✏️ Contenido' : '📖 Ver Contenido'}</button>`;
            const botonesAdmin = adminMode
                ? `<div class="grupo-botones-tabla">
                       <button type="button" class="boton-editar-curso" onclick="abrirModalEditarCurso(${c.id})">⚙️ Editar</button>
                       <button type="button" class="boton-eliminar" onclick="eliminarCurso(${c.id})">Eliminar</button>
                   </div>`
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
                    ${adminMode ? `<td>${botonesAdmin}</td>` : ''}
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
        idCuenta: idCuentaActual,
        carreraId: carreraActualId,
        seccion: seccionActual,
        nivel: nivelActual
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
    idCuentaActual = datos.idCuenta ?? null;
    nivelActual = datos.nivel === 'preuniversitario' ? 'preuniversitario' : 'universitario';

    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rolActual === 'admin';

    if (datos.carreraId !== null && datos.carreraId !== undefined) {
        carreraActualId = Number(datos.carreraId);
    }

    await cargarDatosDesdeNube();

    // Un estudiante siempre queda en el apartado de su propia cuenta
    if (!adminMode && idCuentaActual !== null && typeof listaEstudiantes !== 'undefined') {
        const yo = listaEstudiantes.find(e => String(e.id) === String(idCuentaActual));
        if (yo) {
            nivelActual = nivelDe(yo);
            aplicarFiltroNivel();
        }
    }
    actualizarCabeceraRol();

    configurarVistaProfesores();
    if (adminMode) {
        renderizarEstudiantesAdmin();
        if (typeof actualizarVistaMonitoreo === 'function') actualizarVistaMonitoreo();
    }

    let seccion = datos.seccion || 'seccion-cursos';
    if (seccion === 'seccion-estudiantes' && !adminMode) seccion = 'seccion-cursos';
    if (seccion === 'seccion-tarjeta' && rolActual !== 'estudiante') seccion = 'seccion-cursos';

    seccionActual = seccion;
    SECCIONES.forEach(sec => {
        document.getElementById(sec).classList.toggle('oculto', sec !== seccionActual);
    });

    actualizarInterfaz();
}

restaurarSesion();
