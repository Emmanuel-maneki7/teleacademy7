let rolActual = '';
let nombreActual = '';
let carreras = [];
let cursos = [];
let bloquesActuales = [];

let carreraActualId = null;
let seccionActual = 'seccion-cursos';
let carreraEditandoId = null;
let cursoActualEditandoId = null;
let tipoBloqueActual = null;
let bloqueEditandoId = null;

// =========================================================
// CARGA DE DATOS DESDE SUPABASE
// =========================================================
async function cargarCarreras() {
    try {
        carreras = await resolver(sb.from('carreras').select('*').order('id'));
    } catch (error) {
        avisarError(error);
    }
}

async function cargarCursos() {
    try {
        cursos = await resolver(sb.from('cursos').select('*').order('id'));
    } catch (error) {
        avisarError(error);
    }
}

async function cargarBloques(idCurso) {
    try {
        bloquesActuales = await resolver(sb.from('bloques').select('*').eq('curso_id', idCurso).order('orden'));
    } catch (error) {
        bloquesActuales = [];
        avisarError(error);
    }
}

// =========================================================
// SESIÓN Y NAVEGACIÓN
// =========================================================
function guardarEstadoUI() {
    if (!rolActual) return;
    sessionStorage.setItem('teleacademy_ui', JSON.stringify({ carreraId: carreraActualId, seccion: seccionActual }));
}

function leerEstadoUI() {
    try {
        return JSON.parse(sessionStorage.getItem('teleacademy_ui'));
    } catch {
        return null;
    }
}

async function ingresarComo(rol, nombre = '') {
    rolActual = rol;
    nombreActual = nombre;
    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rol === 'admin';
    document.getElementById('etiqueta-rol').textContent = adminMode ? 'Modo: Administrativo' : `Estudiante: ${nombre}`;
    document.getElementById('etiqueta-rol').style.backgroundColor = adminMode ? '#8a1423' : '#c02838';

    configurarVistaProfesores(); // profesores.js
    cerrarVisorPDF();
    cerrarEditorCurso();

    await Promise.all([
        cargarCarreras(),
        cargarCursos(),
        cargarProfesores(),
        adminMode ? cargarAlumnos() : Promise.resolve()
    ]);
    if (adminMode) renderizarEstudiantesAdmin();

    // Recupera dónde estabas (para F5)
    const ui = leerEstadoUI();
    carreraActualId = (ui && carreras.some(c => c.id === ui.carreraId)) ? ui.carreraId : (carreras[0]?.id ?? null);
    let seccion = ui?.seccion || 'seccion-cursos';
    if (seccion === 'seccion-estudiantes' && !adminMode) seccion = 'seccion-cursos';

    cambiarSeccion(seccion);
    actualizarInterfaz();
}

async function cerrarSesion() {
    await sb.auth.signOut();
    sessionStorage.removeItem('teleacademy_ui');
    rolActual = '';
    nombreActual = '';
    usuarioActualId = null;
    cerrarVisorPDF();
    cerrarEditorCurso();
    cerrarModalCarrera();
    cerrarModalBloque();
    document.getElementById('panel-principal').classList.add('oculto');
    document.getElementById('pantalla-inicio').classList.remove('oculto');
    mostrarLogin();
}

function cambiarSeccion(idSeccion) {
    seccionActual = idSeccion;
    ['seccion-cursos', 'seccion-profesores', 'seccion-estudiantes'].forEach(sec => {
        document.getElementById(sec).classList.toggle('oculto', sec !== idSeccion);
    });
    cerrarEditorCurso();
    cerrarVisorPDF();
    renderizarPestanas();
    guardarEstadoUI();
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
        const activo = seccionActual === 'seccion-cursos' && c.id === carreraActualId;
        html += `<li><a href="#" class="${activo ? 'activo' : ''}" onclick="seleccionarCarrera(${c.id}); return false;">${esc(c.nombre)}</a></li>`;
    });

    if (admin) {
        html += `<li><a href="#" class="pestana-agregar" onclick="abrirModalCarrera(); return false;">➕ Añadir pestaña</a></li>`;
    }

    html += `<li><a href="#" class="${seccionActual === 'seccion-profesores' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-profesores'); return false;">Plana Docente</a></li>`;

    if (admin) {
        html += `<li><a href="#" class="${seccionActual === 'seccion-estudiantes' ? 'activo' : ''}" onclick="cambiarSeccion('seccion-estudiantes'); return false;">Gestión de Cuentas</a></li>`;
    }

    ul.innerHTML = html;
}

function seleccionarCarrera(id) {
    carreraActualId = id;
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function abrirModalCarrera(id = null) {
    if (rolActual !== 'admin') return;
    carreraEditandoId = id;
    document.getElementById('form-carrera').reset();

    const carrera = id !== null ? carreras.find(c => c.id === id) : null;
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

    try {
        if (carreraEditandoId !== null) {
            await resolver(sb.from('carreras').update({ nombre }).eq('id', carreraEditandoId));
        } else {
            const nueva = await resolver(sb.from('carreras').insert({ nombre }).select().single());
            carreraActualId = nueva.id;
        }
    } catch (error) {
        if (error.code === '23505') return alert('Ya existe una pestaña con ese nombre.');
        return avisarError(error);
    }

    cerrarModalCarrera();
    await cargarCarreras();
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function renombrarCarreraActual() {
    if (carreraActualId !== null) abrirModalCarrera(carreraActualId);
}

function eliminarCarreraActual() {
    if (carreraActualId !== null) eliminarCarrera(carreraActualId);
}

async function eliminarCarrera(id) {
    if (rolActual !== 'admin') return;
    const carrera = carreras.find(c => c.id === id);
    if (!carrera) return;

    const cursosDeCarrera = cursos.filter(c => c.carrera_id === id);
    const aviso = cursosDeCarrera.length > 0
        ? `¿Eliminar la pestaña "${carrera.nombre}"? También se eliminarán sus ${cursosDeCarrera.length} curso(s) con sus PDFs y contenido.`
        : `¿Eliminar la pestaña "${carrera.nombre}"?`;
    if (!confirm(aviso)) return;

    try {
        // Rutas de archivos a borrar de Storage
        const idsCursos = cursosDeCarrera.map(c => c.id);
        let imagenes = [];
        if (idsCursos.length) {
            const filas = await resolver(sb.from('bloques').select('imagen').in('curso_id', idsCursos).eq('tipo', 'image'));
            imagenes = filas.map(f => f.imagen);
        }

        await resolver(sb.from('carreras').delete().eq('id', id)); // borra cursos y bloques en cascada
        await borrarArchivos('pdfs', cursosDeCarrera.map(c => c.pdf_ruta));
        await borrarArchivos('imagenes', imagenes);
    } catch (error) {
        return avisarError(error);
    }

    await Promise.all([cargarCarreras(), cargarCursos()]);
    carreraActualId = carreras[0]?.id ?? null;
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

// =========================================================
// GESTIÓN DE CURSOS
// =========================================================
async function agregarCurso(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;
    if (carreraActualId === null) return alert('Primero crea una pestaña de carrera.');

    const nombre = document.getElementById('nombre-curso').value.trim();
    const horario = document.getElementById('horario-curso').value.trim();
    const profesor = document.getElementById('profesor-curso').value;
    const archivoPdf = document.getElementById('pdf-curso').files[0];

    if (!nombre || !horario || !profesor || !archivoPdf) return;

    let ruta = null;
    let curso = null;
    try {
        ruta = await subirArchivo('pdfs', archivoPdf);
        curso = await resolver(sb.from('cursos').insert({
            carrera_id: carreraActualId, nombre, horario, profesor,
            pdf_ruta: ruta, pdf_nombre: archivoPdf.name
        }).select().single());
    } catch (error) {
        if (ruta && !curso) await borrarArchivos('pdfs', [ruta]);
        return avisarError(error);
    }

    try {
        await resolver(sb.from('bloques').insert([
            { curso_id: curso.id, orden: 1, tipo: 'heading', nivel: 'h1', texto: `Bienvenido a ${nombre}` },
            { curso_id: curso.id, orden: 2, tipo: 'paragraph', texto: 'Consulta los temas de estudio y recursos multimedia disponibles.' }
        ]));
    } catch (error) {
        avisarError(error);
    }

    document.getElementById('form-curso').reset();
    await cargarCursos();
    actualizarInterfaz();
}

async function eliminarCurso(id) {
    if (rolActual !== 'admin') return;
    const curso = cursos.find(c => c.id === id);
    if (!curso) return;
    if (!confirm(`¿Eliminar el curso "${curso.nombre}" con su PDF y contenido?`)) return;

    try {
        const filas = await resolver(sb.from('bloques').select('imagen').eq('curso_id', id).eq('tipo', 'image'));
        await resolver(sb.from('cursos').delete().eq('id', id)); // los bloques se borran en cascada
        await borrarArchivos('pdfs', [curso.pdf_ruta]);
        await borrarArchivos('imagenes', filas.map(f => f.imagen));
    } catch (error) {
        return avisarError(error);
    }

    cerrarVisorPDF();
    cerrarEditorCurso();
    await cargarCursos();
    actualizarInterfaz();
}

// =========================================================
// 🚀 EDITOR DINÁMICO DE CONTENIDO (H1, H2, H3, PÁRRAFOS, IMÁGENES, EDICIÓN Y ELIMINACIÓN)
// =========================================================
async function abrirEditorCurso(idCurso) {
    const curso = cursos.find(c => c.id === idCurso);
    if (!curso) return;

    cursoActualEditandoId = idCurso;
    document.getElementById('titulo-curso-enriquecido').textContent = curso.nombre;

    const adminMode = rolActual === 'admin';
    document.getElementById('panel-controles-admin').classList.toggle('oculto', !adminMode);
    document.getElementById('etiqueta-modo-editor').textContent = adminMode ? 'MODO ADMINISTRADOR (CREAR / EDITAR)' : 'MODO ESTUDIANTE (MATERIAL DE ESTUDIO)';

    await cargarBloques(idCurso);
    renderizarBloquesContenido();

    document.getElementById('contenedor-visor-pdf').classList.add('oculto');
    document.getElementById('contenedor-editor-curso').classList.remove('oculto');
    document.getElementById('contenedor-editor-curso').scrollIntoView({ behavior: 'smooth' });
}

function cerrarEditorCurso() {
    document.getElementById('contenedor-editor-curso').classList.add('oculto');
    cursoActualEditandoId = null;
    bloquesActuales = [];
}

function renderizarBloquesContenido() {
    const lienzo = document.getElementById('lienzo-contenido-curso');

    if (bloquesActuales.length === 0) {
        lienzo.innerHTML = '<p style="color: #777; font-style: italic;">Aún no hay contenido estructurado para este curso.</p>';
        return;
    }

    const adminMode = rolActual === 'admin';

    lienzo.innerHTML = bloquesActuales.map(bloque => {
        let contenidoHtml = '';

        if (bloque.tipo === 'heading') {
            const nivel = ['h1', 'h2', 'h3'].includes(bloque.nivel) ? bloque.nivel : 'h3';
            contenidoHtml = `<${nivel} class="bloque-render-${nivel}">${esc(bloque.texto)}</${nivel}>`;
        } else if (bloque.tipo === 'paragraph') {
            contenidoHtml = `<p class="bloque-render-paragraph">${esc(bloque.texto)}</p>`;
        } else if (bloque.tipo === 'image') {
            contenidoHtml = `
                <div class="bloque-render-image-container">
                    <img src="${esc(urlImagen(bloque.imagen))}" alt="Imagen de estudio" class="bloque-render-image">
                </div>`;
        }

        if (!adminMode) return contenidoHtml;

        return `
            <div class="bloque-item-admin">
                <div class="barra-acciones-bloque">
                    ${bloque.tipo !== 'image' ? `<button type="button" class="boton-accion-bloq editar" onclick="editarBloque(${bloque.id})">Editar</button>` : ''}
                    <button type="button" class="boton-accion-bloq eliminar" onclick="eliminarBloque(${bloque.id})">Eliminar</button>
                </div>
                ${contenidoHtml}
            </div>`;
    }).join('');
}

function abrirModalBloque(tipo, bloqueId = null) {
    tipoBloqueActual = tipo;
    bloqueEditandoId = bloqueId;

    const campoSelectNivel = document.getElementById('campo-select-nivel');
    const campoTexto = document.getElementById('campo-texto-bloque');
    const campoImagen = document.getElementById('campo-imagen-bloque');
    const tituloModal = document.getElementById('modal-titulo-bloque');
    const labelInput = document.getElementById('label-input-bloque');

    document.getElementById('form-agregar-bloque').reset();
    const bloque = bloqueId !== null ? bloquesActuales.find(b => b.id === bloqueId) : null;

    if (tipo === 'heading') {
        tituloModal.textContent = bloque ? 'Editar Encabezado' : 'Agregar Encabezado';
        labelInput.textContent = 'Texto del Encabezado:';
        campoSelectNivel.classList.remove('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (bloque) {
            document.getElementById('select-nivel-heading').value = bloque.nivel || 'h3';
            document.getElementById('input-contenido-bloque').value = bloque.texto;
        }
    } else if (tipo === 'paragraph') {
        tituloModal.textContent = bloque ? 'Editar Párrafo' : 'Agregar Párrafo';
        labelInput.textContent = 'Texto del Párrafo:';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (bloque) document.getElementById('input-contenido-bloque').value = bloque.texto;
    } else if (tipo === 'image') {
        tituloModal.textContent = 'Agregar Imagen Ilustrativa';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.add('oculto');
        campoImagen.classList.remove('oculto');
    }

    document.getElementById('modal-bloque').classList.remove('oculto');
}

function cerrarModalBloque() {
    document.getElementById('modal-bloque').classList.add('oculto');
    tipoBloqueActual = null;
    bloqueEditandoId = null;
}

async function guardarBloqueContenido(e) {
    e.preventDefault();
    if (rolActual !== 'admin' || cursoActualEditandoId === null) return;

    const siguienteOrden = bloquesActuales.reduce((max, b) => Math.max(max, b.orden), 0) + 1;

    try {
        if (tipoBloqueActual === 'image') {
            const archivo = document.getElementById('input-imagen-bloque').files[0];
            if (!archivo) return;

            const ruta = await subirArchivo('imagenes', archivo);
            try {
                await resolver(sb.from('bloques').insert({ curso_id: cursoActualEditandoId, orden: siguienteOrden, tipo: 'image', imagen: ruta }));
            } catch (error) {
                await borrarArchivos('imagenes', [ruta]);
                throw error;
            }
        } else {
            const texto = document.getElementById('input-contenido-bloque').value.trim();
            if (!texto) return;
            const nivel = tipoBloqueActual === 'heading' ? document.getElementById('select-nivel-heading').value : null;

            if (bloqueEditandoId !== null) {
                await resolver(sb.from('bloques').update({ texto, nivel }).eq('id', bloqueEditandoId));
            } else {
                await resolver(sb.from('bloques').insert({ curso_id: cursoActualEditandoId, orden: siguienteOrden, tipo: tipoBloqueActual, nivel, texto }));
            }
        }
    } catch (error) {
        return avisarError(error);
    }

    cerrarModalBloque();
    await cargarBloques(cursoActualEditandoId);
    renderizarBloquesContenido();
}

function editarBloque(id) {
    const bloque = bloquesActuales.find(b => b.id === id);
    if (bloque) abrirModalBloque(bloque.tipo, id);
}

async function eliminarBloque(id) {
    if (rolActual !== 'admin') return;
    if (!confirm('¿Estás seguro de eliminar este elemento?')) return;
    const bloque = bloquesActuales.find(b => b.id === id);

    try {
        await resolver(sb.from('bloques').delete().eq('id', id));
        if (bloque?.imagen) await borrarArchivos('imagenes', [bloque.imagen]);
    } catch (error) {
        return avisarError(error);
    }

    await cargarBloques(cursoActualEditandoId);
    renderizarBloquesContenido();
}

// =========================================================
// VISOR DE PDF GUÍA (URL firmada temporal: el bucket es privado)
// =========================================================
async function verPdfCurso(idCurso) {
    const curso = cursos.find(c => c.id === idCurso);
    if (!curso || !curso.pdf_ruta) return alert('Este curso no tiene PDF.');

    const { data, error } = await sb.storage.from('pdfs').createSignedUrl(curso.pdf_ruta, 3600);
    if (error) return avisarError(error);

    document.getElementById('titulo-pdf-actual').textContent = `${curso.nombre} — (${curso.pdf_nombre})`;
    document.getElementById('iframe-pdf').src = data.signedUrl;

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
    guardarEstadoUI();

    const adminMode = rolActual === 'admin';
    const carrera = carreras.find(c => c.id === carreraActualId) || null;

    renderizarPestanas();

    // Profesores (profesores.js)
    llenarSelectProfesores();
    renderizarProfesores();

    // Títulos y controles según la pestaña actual
    const tituloCursos = document.getElementById('titulo-seccion-cursos');
    if (carrera) {
        tituloCursos.textContent = adminMode ? `Catálogo y Contenido — ${carrera.nombre}` : `Mis Cursos — ${carrera.nombre}`;
    } else {
        tituloCursos.textContent = 'Catálogo y Contenido Académico';
    }
    document.getElementById('formulario-curso-box').classList.toggle('oculto', !(adminMode && carrera));
    document.getElementById('barra-carrera-admin').classList.toggle('oculto', !(adminMode && carrera));
    document.getElementById('etiqueta-carrera-actual').textContent = carrera ? `Pestaña actual: ${carrera.nombre}` : '';

    // Tabla de cursos (solo los de la carrera actual)
    const tbodyCursos = document.getElementById('lista-cursos');
    document.querySelectorAll('.col-admin').forEach(el => el.classList.toggle('oculto', !adminMode));

    const cursosVisibles = cursos.filter(c => c.carrera_id === carreraActualId);
    const columnas = adminMode ? 5 : 4;

    if (!carrera) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">${adminMode ? 'No hay pestañas de carrera. Usa "➕ Añadir pestaña" para crear una.' : 'Aún no hay carreras disponibles.'}</td></tr>`;
    } else if (cursosVisibles.length === 0) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">No hay cursos registrados en esta carrera.</td></tr>`;
    } else {
        tbodyCursos.innerHTML = cursosVisibles.map(c => {
            const botonPdf = c.pdf_ruta
                ? `<button type="button" class="boton-ver-pdf" onclick="verPdfCurso(${c.id})">📄 Ver Guía PDF</button>`
                : `<span class="sin-pdf">Sin PDF</span>`;
            const botonContenido = `<button type="button" class="boton-editar-curso" onclick="abrirEditorCurso(${c.id})">${adminMode ? '✏️ Editar Contenido' : '📖 Ver Contenido'}</button>`;
            const botonEliminar = adminMode ? `<button type="button" class="boton-eliminar" onclick="eliminarCurso(${c.id})">Eliminar</button>` : '';

            return `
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
        }).join('');
    }
}

// =========================================================
// ARRANQUE: si ya hay sesión (por ejemplo tras F5), entra directo
// =========================================================
entrarConSesionActual();
