// =========================================================
// MÓDULO DE TARJETAS DE ESTUDIANTE - SUPABASE (public.estudiantes)
// Columnas usadas: codigo, carrera_id, ciclo, foto_url, vigencia
// (ver tarjetas.sql)
// =========================================================

let tarjetaEditandoId = null;
let filtroTarjetas = '';

// ---------- Utilidades ----------
function nombreCarreraPorId(id) {
    if (id === null || id === undefined || id === '') return '';
    const lista = typeof todasCarreras !== 'undefined' && todasCarreras.length ? todasCarreras : (typeof carreras !== 'undefined' ? carreras : []);
    const c = lista.find(x => Number(x.id) === Number(id));
    return c ? c.nombre : '';
}

function inicialesDe(nombre) {
    return String(nombre || '?')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(p => p[0].toUpperCase())
        .join('') || '?';
}

function formatearFecha(fechaIso) {
    if (!fechaIso) return '';
    const [a, m, d] = String(fechaIso).slice(0, 10).split('-');
    return a && m && d ? `${d}/${m}/${a}` : '';
}

function estadoVigencia(fechaIso) {
    if (!fechaIso) return { clase: 'sin-fecha', texto: 'SIN VIGENCIA' };
    const hoy = new Date().toISOString().slice(0, 10);
    return String(fechaIso).slice(0, 10) >= hoy
        ? { clase: 'vigente', texto: 'VIGENTE' }
        : { clase: 'vencida', texto: 'VENCIDA' };
}

function tarjetaCompleta(est) {
    return Boolean(est.codigo && est.carreraId && est.ciclo && est.fotoUrl && est.vigencia);
}

// ---------- Dibujo de la tarjeta (se usa en admin y en "Mi Tarjeta") ----------
function htmlTarjetaEstudiante(est) {
    const carrera = nombreCarreraPorId(est.carreraId);
    const estado = estadoVigencia(est.vigencia);
    const foto = est.fotoUrl
        ? `<img src="${esc(est.fotoUrl)}" alt="Foto de ${esc(est.nombre)}" class="te-foto">`
        : `<div class="te-foto te-iniciales">${esc(inicialesDe(est.nombre))}</div>`;
    const dato = (valor) => valor ? esc(valor) : '<span class="te-vacio">—</span>';

    return `
        <div class="tarjeta-estudiante">
            <div class="te-cabecera">
                <img src="images/logo1.jpg" alt="Logo" class="te-logo">
                <div class="te-institucion">
                    <strong>TeleAcademy</strong>
                    <span>Instituto de Telecomunicaciones</span>
                </div>
                <span class="te-tipo">ESTUDIANTE<span class="te-nivel">${est.nivel === 'preuniversitario' ? 'PREUNIVERSITARIO' : 'UNIVERSITARIO'}</span></span>
            </div>
            <div class="te-cuerpo">
                ${foto}
                <div class="te-datos">
                    <h4 class="te-nombre">${esc(est.nombre)}</h4>
                    <div class="te-grid">
                        <div class="te-campo"><span>Código</span><strong>${dato(est.codigo)}</strong></div>
                        <div class="te-campo"><span>Ciclo</span><strong>${dato(est.ciclo)}</strong></div>
                        <div class="te-campo te-campo-ancho"><span>Carrera</span><strong>${dato(carrera)}</strong></div>
                        <div class="te-campo te-campo-ancho"><span>Correo</span><strong>${dato(est.correo)}</strong></div>
                    </div>
                </div>
            </div>
            <div class="te-pie">
                <span>Válida hasta: <strong>${dato(formatearFecha(est.vigencia))}</strong></span>
                <span class="te-estado ${estado.clase}">${estado.texto}</span>
            </div>
        </div>`;
}

// ---------- ADMIN: tabla de tarjetas (solo alumnos) ----------
function filtrarTarjetas() {
    const input = document.getElementById('buscador-tarjetas');
    filtroTarjetas = input ? input.value.trim().toLowerCase() : '';
    renderizarTarjetasAdmin();
}

function renderizarTarjetasAdmin() {
    const tbody = document.getElementById('lista-tarjetas');
    if (!tbody || rolActual !== 'admin') return;

    const alumnos = alumnosDelNivelActual();
    const visibles = filtroTarjetas
        ? alumnos.filter(e =>
            [e.nombre, e.correo, e.codigo, nombreCarreraPorId(e.carreraId)]
                .some(v => String(v || '').toLowerCase().includes(filtroTarjetas)))
        : alumnos;

    if (visibles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">${filtroTarjetas ? 'Ningún alumno coincide con la búsqueda.' : 'No hay alumnos registrados.'}</td></tr>`;
        return;
    }

    tbody.innerHTML = visibles.map(est => {
        const idArg = typeof est.id === 'number' ? est.id : `'${esc(est.id)}'`;
        const mini = est.fotoUrl
            ? `<img src="${esc(est.fotoUrl)}" alt="" class="mini-foto">`
            : `<span class="mini-foto mini-iniciales">${esc(inicialesDe(est.nombre))}</span>`;
        const completa = tarjetaCompleta(est);
        const estado = estadoVigencia(est.vigencia);

        return `
            <tr>
                <td><div class="celda-alumno">${mini}<div><strong>${esc(est.nombre)}</strong><small>${esc(est.correo)}</small></div></div></td>
                <td>${est.codigo ? `<code>${esc(est.codigo)}</code>` : '<span class="sin-pdf">Sin código</span>'}</td>
                <td>${esc(nombreCarreraPorId(est.carreraId)) || '<span class="sin-pdf">Sin carrera</span>'}</td>
                <td>${esc(est.ciclo) || '—'}</td>
                <td>
                    <span class="estado-chip ${completa ? 'ok' : 'pendiente'}">${completa ? 'Completa' : 'Incompleta'}</span>
                    ${est.vigencia ? `<span class="estado-chip ${estado.clase}">${estado.texto}</span>` : ''}
                </td>
                <td>
                    <div class="grupo-botones-tabla">
                        <button type="button" class="boton-editar-curso" onclick="abrirModalTarjeta(${idArg})">✏️ Editar tarjeta</button>
                        <button type="button" class="boton-ver-pdf" onclick="verTarjeta(${idArg})">🪪 Ver</button>
                    </div>
                </td>
            </tr>`;
    }).join('');
}

// ---------- ADMIN: editar tarjeta ----------
function abrirModalTarjeta(id) {
    if (rolActual !== 'admin') return;
    const est = listaEstudiantes.find(e => mismoId(e.id, id));
    if (!est) return;

    tarjetaEditandoId = est.id;
    document.getElementById('form-tarjeta').reset();

    const selectCarrera = document.getElementById('tarjeta-carrera');
    selectCarrera.innerHTML = '<option value="">-- Selecciona una carrera --</option>' +
        carreras.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');

    document.getElementById('tarjeta-nombre').value = est.nombre || '';
    document.getElementById('tarjeta-correo').value = est.correo || '';
    document.getElementById('tarjeta-codigo').value = est.codigo || '';
    selectCarrera.value = est.carreraId ? String(est.carreraId) : '';
    document.getElementById('tarjeta-ciclo').value = est.ciclo || '';
    document.getElementById('tarjeta-vigencia').value = est.vigencia ? String(est.vigencia).slice(0, 10) : '';
    document.getElementById('tarjeta-foto').value = '';

    actualizarVistaPreviaTarjeta();
    document.getElementById('modal-tarjeta').classList.remove('oculto');
}

function cerrarModalTarjeta() {
    document.getElementById('modal-tarjeta').classList.add('oculto');
    tarjetaEditandoId = null;
}

// Vista previa en vivo mientras el admin escribe
function datosFormularioTarjeta() {
    const est = listaEstudiantes.find(e => mismoId(e.id, tarjetaEditandoId)) || {};
    const archivo = document.getElementById('tarjeta-foto').files[0];
    return {
        ...est,
        nombre: document.getElementById('tarjeta-nombre').value.trim() || est.nombre,
        correo: document.getElementById('tarjeta-correo').value.trim(),
        codigo: document.getElementById('tarjeta-codigo').value.trim(),
        carreraId: document.getElementById('tarjeta-carrera').value || null,
        ciclo: document.getElementById('tarjeta-ciclo').value,
        vigencia: document.getElementById('tarjeta-vigencia').value || null,
        fotoUrl: archivo ? URL.createObjectURL(archivo) : est.fotoUrl
    };
}

function actualizarVistaPreviaTarjeta() {
    const destino = document.getElementById('vista-previa-tarjeta');
    if (destino) destino.innerHTML = htmlTarjetaEstudiante(datosFormularioTarjeta());
}

async function guardarTarjeta(e) {
    e.preventDefault();
    if (rolActual !== 'admin' || tarjetaEditandoId === null) return;

    const est = listaEstudiantes.find(x => mismoId(x.id, tarjetaEditandoId));
    if (!est) return;

    const nombre = document.getElementById('tarjeta-nombre').value.trim();
    const correo = document.getElementById('tarjeta-correo').value.trim().toLowerCase();
    const codigo = document.getElementById('tarjeta-codigo').value.trim().toUpperCase();
    const carreraId = document.getElementById('tarjeta-carrera').value;
    const ciclo = document.getElementById('tarjeta-ciclo').value;
    const vigencia = document.getElementById('tarjeta-vigencia').value;
    const archivo = document.getElementById('tarjeta-foto').files[0];

    if (!nombre || !correo) return;

    const otros = listaEstudiantes.filter(x => !mismoId(x.id, est.id));
    if (otros.some(x => x.correo.toLowerCase() === correo)) {
        alert('Ese correo ya pertenece a otra cuenta.');
        return;
    }
    if (codigo && otros.some(x => String(x.codigo || '').toUpperCase() === codigo)) {
        alert('Ese código de estudiante ya está asignado a otro alumno.');
        return;
    }

    const boton = document.querySelector('#form-tarjeta button[type="submit"]');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando...'; }

    try {
        let fotoUrl = est.fotoUrl || null;
        if (archivo) {
            const bucketImg = window.TeleAcademyCloud.buckets.imagenes;
            const safeName = window.TeleAcademyCloud.sanitizeFileName(archivo.name);
            const subida = await window.TeleAcademyCloud.uploadFile(
                bucketImg,
                `estudiantes/${est.id}/${Date.now()}-${safeName}`,
                archivo
            );
            if (est.fotoUrl) await window.TeleAcademyCloud.deleteFileByUrl(bucketImg, est.fotoUrl);
            fotoUrl = subida.publicUrl || null;
        }

        const sb = window.TeleAcademyCloud.getClient();
        const { error } = await sb
            .from('estudiantes')
            .update({
                nombre,
                correo,
                codigo: codigo || null,
                carrera_id: carreraId ? Number(carreraId) : null,
                ciclo: ciclo || null,
                vigencia: vigencia || null,
                foto_url: fotoUrl
            })
            .eq('id', est.id);

        if (error) throw error;

        await cargarListaEstudiantes();
        renderizarEstudiantesAdmin();
        cerrarModalTarjeta();
    } catch (err) {
        console.error('Error al guardar tarjeta en Supabase:', err);
        const msg = String(err.message || err);
        alert(/column|schema cache/i.test(msg)
            ? 'Faltan las columnas de la tarjeta en Supabase. Ejecuta primero el script tarjetas.sql en el SQL Editor.\n\nDetalle: ' + msg
            : 'No se pudo guardar la tarjeta: ' + msg);
    } finally {
        if (boton) { boton.disabled = false; boton.textContent = 'Guardar Tarjeta'; }
    }
}

// ---------- Ver / imprimir ----------
function verTarjeta(id) {
    const est = listaEstudiantes.find(e => mismoId(e.id, id));
    if (!est) return;
    document.getElementById('contenedor-ver-tarjeta').innerHTML = htmlTarjetaEstudiante(est);
    document.getElementById('modal-ver-tarjeta').classList.remove('oculto');
}

function cerrarModalVerTarjeta() {
    document.getElementById('modal-ver-tarjeta').classList.add('oculto');
}

function imprimirTarjeta(idContenedor) {
    const zona = document.getElementById(idContenedor);
    if (!zona) return;
    zona.classList.add('zona-impresion');
    window.print();
    zona.classList.remove('zona-impresion');
}

// ---------- ESTUDIANTE: "Mi Tarjeta" ----------
function renderizarMiTarjeta() {
    const contenedor = document.getElementById('contenedor-mi-tarjeta');
    const aviso = document.getElementById('aviso-mi-tarjeta');
    if (!contenedor || rolActual !== 'estudiante') return;

    const yo = listaEstudiantes.find(e => idCuentaActual !== null && mismoId(e.id, idCuentaActual))
        || listaEstudiantes.find(e => e.nombre === nombreAlumnoActual);

    if (!yo) {
        contenedor.innerHTML = '<p class="texto-vacio">No se encontraron los datos de tu cuenta.</p>';
        if (aviso) aviso.classList.add('oculto');
        return;
    }

    contenedor.innerHTML = htmlTarjetaEstudiante(yo);
    if (aviso) aviso.classList.toggle('oculto', tarjetaCompleta(yo));
}
