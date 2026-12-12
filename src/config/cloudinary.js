import { supabase, isSupabaseConfigured } from './firebase';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
const ADMIN_ID = import.meta.env.VITE_ADMIN_ID || 'adityaadmin@aditya.ac.in';
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'admin@123';

const CLOUDINARY_USAGE_EVENT = 'aditya:cloudinary-usage-changed';

function notifyCloudinaryUsageChanged(deltaBytes = 0) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(CLOUDINARY_USAGE_EVENT, { detail: { deltaBytes } })
    );
  }
}

export function onCloudinaryUsageChanged(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = (event) => handler(event?.detail?.deltaBytes || 0);
  window.addEventListener(CLOUDINARY_USAGE_EVENT, listener);
  return () => window.removeEventListener(CLOUDINARY_USAGE_EVENT, listener);
}

async function getAdminAccessToken() {
  if (!isSupabaseConfigured || !supabase) return '';
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token || '';
  } catch {
    return '';
  }
}

async function buildAdminHeaders() {
  const token = await getAdminAccessToken();
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (ADMIN_ID && ADMIN_PASSWORD) {
    headers['x-admin-id'] = ADMIN_ID;
    headers['x-admin-password'] = ADMIN_PASSWORD;
  }

  return headers;
}

export async function uploadMediaToCloud(file, resourceType = 'auto', videoTarget = 'youtube') {
  if (!file) {
    throw new Error('No file provided for upload.');
  }

  const isVideo =
    resourceType === 'video' ||
    (resourceType !== 'image' && file?.type && file.type.startsWith('video/'));

  if (!isVideo) {
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      throw new Error(
        'Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in .env and Vercel.'
      );
    }

    const uploadFile =
      file instanceof File
        ? file
        : new File([file], `upload_${Date.now()}.png`, {
            type: file.type || 'image/png',
          });

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('upload_preset', UPLOAD_PRESET);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.secure_url) {
      throw new Error(
        data?.error?.message ||
          `Cloudinary upload failed (${res.status}). Verify upload preset "${UPLOAD_PRESET}" is set to Unsigned.`
      );
    }

    const uploadedBytes = Number(data.bytes ?? uploadFile.size ?? 0);
    notifyCloudinaryUsageChanged(uploadedBytes);

    return data.secure_url;
  }

  if (videoTarget === 'supabase') {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured yet. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env'
      );
    }

    const cleanName = (file.name || 'drone_video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `videos/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}_${cleanName}`;

    const { error: uploadError } = await supabase.storage
      .from('college-media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'video/mp4',
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data } = supabase.storage.from('college-media').getPublicUrl(filePath);
    return data.publicUrl;
  }

  const token = await getAdminAccessToken();
  const initRes = await fetch('/api/youtube-upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      title: (file.name || 'Campus Video').replace(/\.[^/.]+$/, ''),
      mimeType: file.type || 'video/mp4',
      fileSize: file.size,
    }),
  });

  const initData = await initRes.json().catch(() => ({}));
  if (!initRes.ok || !initData.uploadUrl) {
    throw new Error(initData.error || 'Failed to initialize YouTube upload.');
  }

  const uploadRes = await fetch(initData.uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type || 'video/mp4',
    },
    body: file,
  });

  const videoData = await uploadRes.json().catch(() => ({}));
  if (!uploadRes.ok || !videoData.id) {
    throw new Error(videoData?.error?.message || 'YouTube video upload failed.');
  }

  return `https://youtu.be/${videoData.id}`;
}

export async function deleteMediaFromCloud(url) {
  if (!url || typeof url !== 'string') return;

  try {
    if (url.includes('res.cloudinary.com/')) {
      const headers = await buildAdminHeaders();
      const hasAuth = Boolean(headers.Authorization || headers['x-admin-id']);
      if (!hasAuth) return;

      const res = await fetch('/api/cloudinary-delete', {
        method: 'POST',
        headers,
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        console.warn('Cloudinary destroy skipped:', res.status, body?.error || '');
      } else {
        notifyCloudinaryUsageChanged(0);
      }
      return;
    }

    const marker = '/storage/v1/object/public/college-media/';
    const idx = url.indexOf(marker);
    if (idx !== -1 && isSupabaseConfigured && supabase) {
      const filePath = decodeURIComponent(url.slice(idx + marker.length));
      if (filePath) {
        await supabase.storage.from('college-media').remove([filePath]);
      }
    }
  } catch (err) {
    console.warn('Cloud storage cleanup warning:', err?.message || err);
  }
}

export function formatStorageSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes === 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exp]}`;
}

export async function fetchCloudinaryStorageUsage() {
  const headers = await buildAdminHeaders();
  const res = await fetch('/api/cloudinary-usage', {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to load Cloudinary storage.');
  }

  return {
    usedBytes: Number(data.usedBytes ?? 0),
    limitBytes: typeof data.limitBytes === 'number' ? data.limitBytes : null,
    remainingBytes:
      typeof data.remainingBytes === 'number' ? data.remainingBytes : null,
    creditsUsed: typeof data.creditsUsed === 'number' ? data.creditsUsed : null,
    creditsLimit: typeof data.creditsLimit === 'number' ? data.creditsLimit : null,
    creditsRemaining:
      typeof data.creditsRemaining === 'number' ? data.creditsRemaining : null,
    plan: data.plan || '',
  };
}