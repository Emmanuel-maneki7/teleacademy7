// =========================================================
// VISOR DE PDF PARA CELULARES (PDF.js)
// Los navegadores móviles no muestran PDFs dentro de un <iframe>,
// así que en el celular cada página se dibuja como imagen (canvas).
// =========================================================
const ES_DISPOSITIVO_MOVIL =
    navigator.pdfViewerEnabled === false ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

async function renderizarPdfEnContenedor(contenedor, url) {
    if (!contenedor || !url) return;
    const token = String(Date.now() + Math.random());
    contenedor.dataset.token = token;
    contenedor.innerHTML = '<p class="pdf-movil-estado">Cargando PDF…</p>';

    if (!window.pdfjsLib) {
        contenedor.innerHTML = '<p class="pdf-movil-estado">No se pudo cargar el visor. Usa "Abrir en pestaña nueva".</p>';
        return;
    }

    try {
        const pdf = await window.pdfjsLib.getDocument(url).promise;
        if (contenedor.dataset.token !== token) return;
        contenedor.innerHTML = '';

        const ancho = Math.max(contenedor.clientWidth, 280);
        const ratio = window.devicePixelRatio || 1;

        for (let n = 1; n <= pdf.numPages; n++) {
            const pagina = await pdf.getPage(n);
            if (contenedor.dataset.token !== token) return;

            const base = pagina.getViewport({ scale: 1 });
            const viewport = pagina.getViewport({ scale: (ancho / base.width) * ratio });

            const canvas = document.createElement('canvas');
            canvas.className = 'pdf-movil-pagina';
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            contenedor.appendChild(canvas);

            await pagina.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        }
    } catch (err) {
        console.error('Error al mostrar PDF en móvil:', err);
        if (contenedor.dataset.token === token) {
            contenedor.innerHTML = '<p class="pdf-movil-estado">No se pudo mostrar el PDF aquí. Usa "Abrir en pestaña nueva".</p>';
        }
    }
}

function activarVisoresPdfMovil(raiz = document) {
    raiz.querySelectorAll('.bloque-pdf-movil[data-pdf-url]').forEach(div => {
        renderizarPdfEnContenedor(div, div.dataset.pdfUrl);
    });
}
