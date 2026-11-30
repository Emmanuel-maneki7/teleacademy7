// =========================================================
// MÓDULO DE ALUMNOS
// Cuentas de estudiantes: datos, registro, baja y tabla admin
// =========================================================

const CLAVE_ALUMNOS = 'teleacademy_cuentas_estudiantes';

let listaEstudiantes = JSON.parse(localStorage.getItem(CLAVE_ALUMNOS)) || [
    { id: 1, nombre: 'Estudiante de Prueba', usuario: 'estudiante1', password: '123' }
];

function guardarAlumnos() {
    localStorage.setItem(CLAVE_ALUMNOS, JSON.stringify(listaEstudiantes));
}

// Devuelve el alumno que coincide con usuario y contraseña (o undefined)
function buscarAlumno(usuario, password) {
    return listaEstudiantes.find(e => e.usuario === usuario && e.password === password);
}

function crearCuentaEstudiante(evento) {
    evento.preventDefault();
    if (rolActual !== 'admin') return;

    const nombre = document.getElementById('nombre-alumno').value.trim();
    const usuario = document.getElementById('nuevo-usuario-estudiante').value.trim();
    const password = document.getElementById('nuevo-password-estudiante').value.trim();

    if (!nombre || !usuario || !password) return;

    if (usuario === ADMIN_USUARIO || listaEstudiantes.some(e => e.usuario === usuario)) {
        alert('El usuario ya existe.');
        return;
    }

    listaEstudiantes.push({ id: Date.now(), nombre, usuario, password });
    guardarAlumnos();
    document.getElementById('form-crear-estudiante').reset();
    renderizarEstudiantesAdmin();
    alert(`Cuenta creada para ${nombre}.`);
}

function eliminarCuentaEstudiante(id) {
    if (rolActual !== 'admin') return;
    const alumno = listaEstudiantes.find(e => e.id === id);
    if (!alumno) return;
    if (!confirm(`¿Eliminar la cuenta de "${alumno.nombre}"?`)) return;

    listaEstudiantes = listaEstudiantes.filter(e => e.id !== id);
    guardarAlumnos();
    renderizarEstudiantesAdmin();
}

function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;

    if (listaEstudiantes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No hay alumnos registrados.</td></tr>';
        return;
    }

    tbody.innerHTML = listaEstudiantes.map(est => `
        <tr>
            <td><strong>${esc(est.nombre)}</strong></td>
            <td>${esc(est.usuario)}</td>
            <td><code>${esc(est.password)}</code></td>
            <td><button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante(${est.id})">Eliminar</button></td>
        </tr>`).join('');
}