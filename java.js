let rolActual = '';
let nombreAlumnoActual = '';
let db = null;
let urlPdfTemporal = null;
let cursoActualEditandoId = null;
let tipoBloqueActual = null;
let indiceBloqueEditando = null;

// Estado de pestañas (carreras)
let carreraActualId = null;
let seccionActual = 'seccion-cursos';
let carreraEditandoId = null;

// Inicialización de IndexedDB para PDFs
const solicitudDB = indexedDB.open('TeleAcademy_ArchivosDB', 1);
solicitudDB.onupgradeneeded = e => e.target.result.createObjectStore('pdfs', { keyPath: 'id' });
solicitudDB.onsuccess = e => db = e.target.result;

let carreras = JSON.parse(localStorage.getItem('teleacademy_carreras')) || [
    { id: 1, nombre: 'Telecomunicaciones' }
];

let cursos = JSON.parse(localStorage.getItem('teleacademy_cursos')) || [
    { 
        id: 101, 
        carreraId: 1,
        nombre: 'Sistemas Digitales I', 
        horario: 'Lunes 08:00 - 10:00', 
        profesor: 'Ing. Roberto Salazar', 
        tienePdf: false, 
        nombrePdf: '',
        contenidoBloques: [
            { tipo: 'heading', nivel: 'h1', texto: 'Introducción a Sistemas Digitales' },
            { tipo: 'paragraph', texto: 'Bienvenido al curso. Aquí estudiaremos compuertas lógicas, álgebra de Boole y circuitos secuenciales.' }
        ]
    }
];

// Migración: los cursos antiguos (sin carrera) pasan a la primera pestaña
if (carreras.length > 0) {
    cursos.forEach(c => { if (!c.carreraId) c.carreraId = carreras[0].id; });
}
carreraActualId = carreras.length ? carreras[0].id : null;
guardarDatos();

// Evita que un texto con etiquetas se interprete como HTML
function esc(texto) {
    return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ingresarComo(rol, nombreAlumno = '') {
    rolActual = rol;
    nombreAlumnoActual = nombreAlumno;
    document.getElementById('pantalla-inicio').classList.add('oculto');
    document.getElementById('panel-principal').classList.remove('oculto');

    const adminMode = rol === 'admin';
    document.getElementById('etiqueta-rol').textContent = adminMode ? 'Modo: Administrativo' : `Estudiante: ${nombreAlumno}`;
    document.getElementById('etiqueta-rol').style.backgroundColor = adminMode ? '#8a1423' : '#c02838';

    configurarVistaProfesores(); // definido en profesores.js

    if (adminMode) renderizarEstudiantesAdmin();
    cerrarVisorPDF();
    cerrarEditorCurso();

    // Al entrar, se abre la primera pestaña de carrera
    carreraActualId = carreras.length ? carreras[0].id : null;
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function cerrarSesion() {
    sessionStorage.removeItem('teleacademy_sesion');
    nombreAlumnoActual = '';
    rolActual = '';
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
        const activo = seccionActual === 'seccion-cursos' && c.id === carreraActualId;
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

function guardarCarrera(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('input-nombre-carrera').value.trim();
    if (!nombre) return;

    const repetido = carreras.some(c => c.nombre.toLowerCase() === nombre.toLowerCase() && c.id !== carreraEditandoId);
    if (repetido) {
        alert('Ya existe una pestaña con ese nombre.');
        return;
    }

    if (carreraEditandoId !== null) {
        const carrera = carreras.find(c => c.id === carreraEditandoId);
        if (carrera) carrera.nombre = nombre;
    } else {
        const nueva = { id: Date.now(), nombre };
        carreras.push(nueva);
        carreraActualId = nueva.id;
    }

    guardarDatos();
    cerrarModalCarrera();
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

function renombrarCarreraActual() {
    if (carreraActualId !== null) abrirModalCarrera(carreraActualId);
}

function eliminarCarreraActual() {
    if (carreraActualId !== null) eliminarCarrera(carreraActualId);
}

function eliminarCarrera(id) {
    if (rolActual !== 'admin') return;
    const carrera = carreras.find(c => c.id === id);
    if (!carrera) return;

    const cursosDeCarrera = cursos.filter(c => c.carreraId === id);
    const aviso = cursosDeCarrera.length > 0
        ? `¿Eliminar la pestaña "${carrera.nombre}"? También se eliminarán sus ${cursosDeCarrera.length} curso(s) con sus PDFs y contenido.`
        : `¿Eliminar la pestaña "${carrera.nombre}"?`;
    if (!confirm(aviso)) return;

    if (db) {
        const almacen = db.transaction(['pdfs'], 'readwrite').objectStore('pdfs');
        cursosDeCarrera.forEach(c => almacen.delete(c.id));
    }

    cursos = cursos.filter(c => c.carreraId !== id);
    carreras = carreras.filter(c => c.id !== id);
    carreraActualId = carreras.length ? carreras[0].id : null;

    guardarDatos();
    cerrarVisorPDF();
    cerrarEditorCurso();
    cambiarSeccion('seccion-cursos');
    actualizarInterfaz();
}

// =========================================================
// GESTIÓN DE CURSOS
// =========================================================
function agregarCurso(e) {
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

    const idCurso = Date.now();
    if (db) {
        db.transaction(['pdfs'], 'readwrite').objectStore('pdfs').put({ id: idCurso, archivo: archivoPdf, nombreArchivo: archivoPdf.name });
    }

    cursos.push({ 
        id: idCurso, 
        carreraId: carreraActualId,
        nombre, 
        horario, 
        profesor, 
        tienePdf: true, 
        nombrePdf: archivoPdf.name,
        contenidoBloques: [
            { tipo: 'heading', nivel: 'h1', texto: `Bienvenido a ${nombre}` },
            { tipo: 'paragraph', texto: 'Consulta los temas de estudio y recursos multimedia disponibles.' }
        ]
    });
    guardarDatos();
    document.getElementById('form-curso').reset();
    actualizarInterfaz();
}

function eliminarCurso(id) {
    if (rolActual !== 'admin') return;
    cursos = cursos.filter(c => c.id !== id);
    guardarDatos();

    if (db) {
        db.transaction(['pdfs'], 'readwrite').objectStore('pdfs').delete(id);
    }
    cerrarVisorPDF();
    cerrarEditorCurso();
    actualizarInterfaz();
}

// =========================================================
// 🚀 EDITOR DINÁMICO DE CONTENIDO (H1, H2, H3, PÁRRAFOS, IMÁGENES, EDICIÓN Y ELIMINACIÓN)
// =========================================================
function abrirEditorCurso(idCurso) {
    const curso = cursos.find(c => c.id === idCurso);
    if (!curso) return;

    cursoActualEditandoId = idCurso;
    document.getElementById('titulo-curso-enriquecido').textContent = curso.nombre;

    const adminMode = rolActual === 'admin';
    document.getElementById('panel-controles-admin').classList.toggle('oculto', !adminMode);
    document.getElementById('etiqueta-modo-editor').textContent = adminMode ? 'MODO ADMINISTRADOR (CREAR / EDITAR)' : 'MODO ESTUDIANTE (MATERIAL DE ESTUDIO)';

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
                    <img src="${bloque.url}" alt="Imagen de estudio" class="bloque-render-image">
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

    const curso = cursos.find(c => c.id === cursoActualEditandoId);

    if (tipo === 'heading') {
        tituloModal.textContent = indice !== null ? 'Editar Encabezado' : 'Agregar Encabezado';
        labelInput.textContent = 'Texto del Encabezado:';
        campoSelectNivel.classList.remove('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (indice !== null && curso.contenidoBloques[indice]) {
            document.getElementById('select-nivel-heading').value = curso.contenidoBloques[indice].nivel || 'h3';
            document.getElementById('input-contenido-bloque').value = curso.contenidoBloques[indice].texto;
        }
    } else if (tipo === 'paragraph') {
        tituloModal.textContent = indice !== null ? 'Editar Párrafo' : 'Agregar Párrafo';
        labelInput.textContent = 'Texto del Párrafo:';
        campoSelectNivel.classList.add('oculto');
        campoTexto.classList.remove('oculto');
        campoImagen.classList.add('oculto');

        if (indice !== null && curso.contenidoBloques[indice]) {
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

function guardarBloqueContenido(e) {
    e.preventDefault();
    const curso = cursos.find(c => c.id === cursoActualEditandoId);
    if (!curso) return;

    if (!curso.contenidoBloques) curso.contenidoBloques = [];

    if (tipoBloqueActual === 'heading') {
        const nivel = document.getElementById('select-nivel-heading').value;
        const texto = document.getElementById('input-contenido-bloque').value.trim();
        if (!texto) return;

        if (indiceBloqueEditando !== null) {
            curso.contenidoBloques[indiceBloqueEditando] = { tipo: 'heading', nivel, texto };
        } else {
            curso.contenidoBloques.push({ tipo: 'heading', nivel, texto });
        }

        guardarDatos();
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

        guardarDatos();
        cerrarModalBloque();
        renderizarBloquesContenido(curso);
    } else if (tipoBloqueActual === 'image') {
        const inputArchivoImg = document.getElementById('input-imagen-bloque');
        if (inputArchivoImg.files.length === 0) return;

        const archivo = inputArchivoImg.files[0];
        const lector = new FileReader();
        lector.onload = ev => {
            curso.contenidoBloques.push({ tipo: 'image', url: ev.target.result });
            guardarDatos();
            cerrarModalBloque();
            renderizarBloquesContenido(curso);
        };
        lector.readAsDataURL(archivo);
    }
}

function editarBloque(index) {
    const curso = cursos.find(c => c.id === cursoActualEditandoId);
    if (!curso || !curso.contenidoBloques[index]) return;

    const bloque = curso.contenidoBloques[index];
    abrirModalBloque(bloque.tipo, index);
}

function eliminarBloque(index) {
    if (!confirm('¿Estás seguro de eliminar este elemento?')) return;
    const curso = cursos.find(c => c.id === cursoActualEditandoId);
    if (!curso) return;

    curso.contenidoBloques.splice(index, 1);
    guardarDatos();
    renderizarBloquesContenido(curso);
}

// =========================================================
// VISOR DE PDF GUÍA
// =========================================================
function verPdfCurso(idCurso) {
    if (!db) return alert('El sistema de archivos está cargando.');
    const curso = cursos.find(c => c.id === idCurso);
    const nombreCurso = curso ? curso.nombre : 'Curso';

    db.transaction(['pdfs'], 'readonly').objectStore('pdfs').get(idCurso).onsuccess = e => {
        const resultado = e.target.result;
        if (resultado?.archivo) {
            if (urlPdfTemporal) URL.revokeObjectURL(urlPdfTemporal);
            urlPdfTemporal = URL.createObjectURL(resultado.archivo);

            document.getElementById('titulo-pdf-actual').textContent = `${nombreCurso} — (${resultado.nombreArchivo})`;
            document.getElementById('iframe-pdf').src = urlPdfTemporal;
            
            cerrarEditorCurso();
            const visor = document.getElementById('contenedor-visor-pdf');
            visor.classList.remove('oculto');
            visor.scrollIntoView({ behavior: 'smooth' });
        } else {
            alert('No se encontró el archivo PDF adjunto.');
        }
    };
}

function cerrarVisorPDF() {
    document.getElementById('contenedor-visor-pdf').classList.add('oculto');
    document.getElementById('iframe-pdf').src = '';
    if (urlPdfTemporal) {
        URL.revokeObjectURL(urlPdfTemporal);
        urlPdfTemporal = null;
    }
}

// =========================================================
// RENDERIZADO GENERAL Y PERSISTENCIA DE DATOS
// =========================================================
function guardarDatos() {
    localStorage.setItem('teleacademy_cursos', JSON.stringify(cursos));
    localStorage.setItem('teleacademy_carreras', JSON.stringify(carreras));
}

function actualizarInterfaz() {
    guardarSesion();

    const adminMode = rolActual === 'admin';
    const carrera = carreras.find(c => c.id === carreraActualId) || null;

    renderizarPestanas();

    // Profesores (funciones definidas en profesores.js)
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

    const cursosVisibles = cursos.filter(c => c.carreraId === carreraActualId);
    const columnas = adminMode ? 5 : 4;

    if (!carrera) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">${adminMode ? 'No hay pestañas de carrera. Usa "➕ Añadir pestaña" para crear una.' : 'Aún no hay carreras disponibles.'}</td></tr>`;
    } else if (cursosVisibles.length === 0) {
        tbodyCursos.innerHTML = `<tr><td colspan="${columnas}">No hay cursos registrados en esta carrera.</td></tr>`;
    } else {
        tbodyCursos.innerHTML = '';
        cursosVisibles.forEach(c => {
            const botonPdf = c.tienePdf ? `<button type="button" class="boton-ver-pdf" onclick="verPdfCurso(${c.id})">📄 Ver Guía PDF</button>` : `<span class="sin-pdf">Sin PDF</span>`;
            const botonContenido = `<button type="button" class="boton-editar-curso" onclick="abrirEditorCurso(${c.id})">${adminMode ? '✏️ Editar Contenido' : '📖 Ver Contenido'}</button>`;
            const botonEliminar = adminMode ? `<button type="button" class="boton-eliminar" onclick="eliminarCurso(${c.id})">Eliminar</button>` : '';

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

function restaurarSesion() {
    let datos = null;
    try {
        datos = JSON.parse(sessionStorage.getItem('teleacademy_sesion'));
    } catch (e) {
        datos = null;
    }
    if (!datos || !datos.rol) return;

    ingresarComo(datos.rol, datos.nombreAlumno || '');

    if (datos.carreraId !== null && carreras.some(c => c.id === datos.carreraId)) {
        carreraActualId = datos.carreraId;
    }

    let seccion = datos.seccion || 'seccion-cursos';
    if (seccion === 'seccion-estudiantes' && datos.rol !== 'admin') seccion = 'seccion-cursos';

    cambiarSeccion(seccion);
    actualizarInterfaz();
}

restaurarSesion();