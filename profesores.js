// =========================================================
// MÓDULO DE PROFESORES
// Datos, alta, baja y renderizado de la plana docente
// =========================================================

let profesores = JSON.parse(localStorage.getItem('teleacademy_profesores')) || [
    { id: 1, nombre: 'Ing. Roberto Salazar', especialidad: 'Sistemas Digitales', descripcion: 'Especialista en hardware y microcontroladores.', foto: 'images/logo1.jpg' },
    { id: 2, nombre: 'Dra. Elena Paredes', especialidad: 'Redes 5G y Ópticas', descripcion: 'Investigadora en infraestructura FTTH.', foto: 'images/logo1.jpg' }
];

function guardarProfesores() {
    localStorage.setItem('teleacademy_profesores', JSON.stringify(profesores));
}

// Muestra u oculta el formulario y ajusta el título según el rol
function configurarVistaProfesores() {
    const adminMode = rolActual === 'admin';
    document.getElementById('formulario-profesor-box').classList.toggle('oculto', !adminMode);
    document.getElementById('titulo-seccion-profesores').textContent = adminMode ? 'Gestión de la Plana Docente' : 'Plana Docente';
}

function agregarProfesor(e) {
    e.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-profesor').value.trim();
    const especialidad = document.getElementById('especialidad-profesor').value.trim();
    const descripcion = document.getElementById('desc-profesor').value.trim();
    const archivo = document.getElementById('foto-profesor').files[0];

    if (!nombre || !especialidad || !descripcion || !archivo) return;

    const lector = new FileReader();
    lector.onload = ev => {
        profesores.push({ id: Date.now(), nombre, especialidad, descripcion, foto: ev.target.result });
        guardarProfesores();
        document.getElementById('form-profesor').reset();
        actualizarInterfaz();
    };
    lector.readAsDataURL(archivo);
}

function eliminarProfesor(id) {
    if (rolActual !== 'admin') return;
    const profesor = profesores.find(p => p.id === id);
    if (!profesor) return;
    if (!confirm(`¿Eliminar al profesor "${profesor.nombre}"?`)) return;

    profesores = profesores.filter(p => p.id !== id);
    guardarProfesores();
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
                    <img src="${p.foto}" alt="Foto" class="foto-profesor-cuadrada">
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