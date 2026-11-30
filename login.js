let listaEstudiantes = JSON.parse(localStorage.getItem('teleacademy_cuentas_estudiantes')) || [
    { id: 1, nombre: 'Estudiante de Prueba', usuario: 'estudiante1', password: '123' }
];

function procesarLogin(evento) {
    evento.preventDefault();
    const usuario = document.getElementById('usuario-login').value.trim();
    const password = document.getElementById('password-login').value.trim();
    const cajaError = document.getElementById('mensaje-error');

    if (usuario === 'admin' && password === '123456') {
        cajaError.classList.add('oculto');
        document.getElementById('form-login').reset();
        ingresarComo('admin');
        return;
    }

    const alumno = listaEstudiantes.find(e => e.usuario === usuario && e.password === password);
    if (alumno) {
        cajaError.classList.add('oculto');
        document.getElementById('form-login').reset();
        ingresarComo('estudiante', alumno.nombre);
    } else {
        cajaError.textContent = 'Usuario o contraseña incorrectos.';
        cajaError.classList.remove('oculto');
    }
}

function crearCuentaEstudiante(evento) {
    evento.preventDefault();
    const nombre = document.getElementById('nombre-alumno').value.trim();
    const usuario = document.getElementById('nuevo-usuario-estudiante').value.trim();
    const password = document.getElementById('nuevo-password-estudiante').value.trim();

    if (!nombre || !usuario || !password) return;

    if (listaEstudiantes.some(e => e.usuario === usuario)) {
        alert('El usuario ya existe.');
        return;
    }

    listaEstudiantes.push({ id: Date.now(), nombre, usuario, password });
    localStorage.setItem('teleacademy_cuentas_estudiantes', JSON.stringify(listaEstudiantes));
    document.getElementById('form-crear-estudiante').reset();
    renderizarEstudiantesAdmin();
    alert(`Cuenta creada para ${nombre}.`);
}

function eliminarCuentaEstudiante(id) {
    listaEstudiantes = listaEstudiantes.filter(e => e.id !== id);
    localStorage.setItem('teleacademy_cuentas_estudiantes', JSON.stringify(listaEstudiantes));
    renderizarEstudiantesAdmin();
}

function renderizarEstudiantesAdmin() {
    const tbody = document.getElementById('lista-estudiantes');
    if (!tbody) return;
    tbody.innerHTML = listaEstudiantes.length === 0 ? '<tr><td colspan="4">No hay alumnos registrados.</td></tr>' : '';

    listaEstudiantes.forEach(est => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${est.nombre}</strong></td>
                <td>${est.usuario}</td>
                <td><code>${est.password}</code></td>
                <td><button type="button" class="boton-eliminar" onclick="eliminarCuentaEstudiante(${est.id})">Eliminar</button></td>
            </tr>`;
    });
}