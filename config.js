// =========================================================
// CONFIGURACIÓN DE SUPABASE Y UTILIDADES COMPARTIDAS
// =========================================================
const SUPABASE_URL = 'https://qsienppnheouzjecxzwb.supabase.co'; // verifica que coincida con Project Settings → API
const SUPABASE_KEY = 'sb_publishable_yEyLXwGBSeET2-ymd905jQ_UZRbR41m';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Evita que un texto con etiquetas se interprete como HTML
function esc(texto) {
    return String(texto ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Espera una consulta de Supabase y lanza el error si lo hay
async function resolver(consulta) {
    const { data, error } = await consulta;
    if (error) throw error;
    return data;
}

function avisarError(error) {
    console.error(error);
    alert('Ocurrió un error: ' + (error?.message || error));
}

// Rutas que NO están en Storage (imágenes del propio proyecto)
const esRutaLocal = ruta => /^(https?:|images\/|\/)/.test(ruta || '');

// Devuelve la URL pública de una imagen guardada en Storage
function urlImagen(ruta) {
    if (!ruta) return 'images/logo1.jpg';
    if (esRutaLocal(ruta)) return ruta;
    return sb.storage.from('imagenes').getPublicUrl(ruta).data.publicUrl;
}

// Sube un archivo a un bucket y devuelve su ruta
async function subirArchivo(bucket, archivo) {
    const ext = (archivo.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from(bucket).upload(ruta, archivo, { contentType: archivo.type });
    if (error) throw error;
    return ruta;
}

// Borra archivos de un bucket (ignora los que no están en Storage)
async function borrarArchivos(bucket, rutas) {
    const lista = rutas.filter(r => r && !esRutaLocal(r));
    if (lista.length) await sb.storage.from(bucket).remove(lista);
}
