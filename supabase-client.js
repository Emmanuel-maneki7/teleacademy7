// =========================================================
// TELEACADEMY - CLIENTE CENTRAL DE SUPABASE
// =========================================================
const SUPABASE_URL = 'https://qsienppnheouzjecxzwb.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_yEyLXwGBSeET2-ymd905jQ_UZRbR41m';

const BUCKETS_TELEACADEMY = {
    pdfs: 'pdfs',
    imagenes: 'imagenes',
    general: 'teleacademy-archivos'
};

function getSupabaseClient() {
    if (window.__teleacademySupabaseClient) {
        return window.__teleacademySupabaseClient;
    }

    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        throw new Error('No se cargó el SDK de Supabase (@supabase/supabase-js).');
    }

    window.__teleacademySupabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            }
        }
    );

    return window.__teleacademySupabaseClient;
}

function sanitizeStorageFileName(fileName = 'archivo') {
    const parts = String(fileName).split('.');
    const ext = parts.length > 1 ? '.' + parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    const base = parts
        .join('.')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'archivo';
    return `${base}${ext}`;
}

async function uploadFileToBucket(bucketName, filePath, file) {
    const sb = getSupabaseClient();
    const { data, error } = await sb.storage
        .from(bucketName)
        .upload(filePath, file, {
            cacheControl: '3600',
            upsert: true
        });

    if (error) throw error;

    const { data: publicData } = sb.storage
        .from(bucketName)
        .getPublicUrl(data?.path || filePath);

    return {
        path: data?.path || filePath,
        publicUrl: publicData?.publicUrl || ''
    };
}

async function deleteFileFromPublicUrl(bucketName, publicUrl) {
    if (!bucketName || !publicUrl) return;
    const marker = `/object/public/${bucketName}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return;

    const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
    if (!filePath) return;

    const sb = getSupabaseClient();
    const { error } = await sb.storage
        .from(bucketName)
        .remove([filePath]);

    if (error) {
        console.warn('No se pudo eliminar archivo en Storage:', error.message);
    }
}

window.TeleAcademyCloud = {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    buckets: BUCKETS_TELEACADEMY,
    getClient: getSupabaseClient,
    sanitizeFileName: sanitizeStorageFileName,
    uploadFile: uploadFileToBucket,
    deleteFileByUrl: deleteFileFromPublicUrl
};